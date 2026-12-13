import io
import json
import logging
import os
import secrets
import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

from dotenv import load_dotenv
from flask import Flask, jsonify, request, send_file, send_from_directory
from flask_limiter import Limiter
from flask_login import (LoginManager, UserMixin, current_user, login_required,
                         login_user, logout_user)
from flask_sqlalchemy import SQLAlchemy
from marshmallow import ValidationError
from werkzeug.security import check_password_hash, generate_password_hash

load_dotenv()

from allergens import apply_safety_rules
from groq_ai import AnalysisError, analyze_product_risk, chat_with_groq
from ocr import OCRError, extract_text, load_image, make_thumbnail
from schemas import ProfileUpdateSchema, SignupSchema

logging.basicConfig(level=logging.INFO,
                    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

PRODUCTION = os.getenv('APP_ENV') == 'production'
BASE_DIR = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
DIST_DIR = os.path.join(BASE_DIR, 'frontend-react', 'dist')
STALE_TASK = timedelta(minutes=4)


def database_url():
    url = os.getenv('DATABASE_URL', '').strip()
    if not url:
        instance_path = os.path.join(BASE_DIR, 'instance')
        os.makedirs(instance_path, exist_ok=True)
        if PRODUCTION:
            logger.warning('DATABASE_URL is not set: using SQLite, data is lost on restart')
        return f"sqlite:///{os.path.join(instance_path, 'ecoscan.db')}"
    for prefix in ('postgres://', 'postgresql://'):
        if url.startswith(prefix):
            return 'postgresql+psycopg://' + url[len(prefix):]
    return url


def secret_key():
    key = os.getenv('FLASK_SECRET_KEY')
    if key:
        return key
    if PRODUCTION:
        raise RuntimeError('FLASK_SECRET_KEY must be set in production')
    logger.warning('FLASK_SECRET_KEY not set: using a temporary key for this run')
    return secrets.token_hex(32)


app = Flask(__name__, static_folder=None)
app.config.update(
    SECRET_KEY=secret_key(),
    SQLALCHEMY_DATABASE_URI=database_url(),
    SQLALCHEMY_ENGINE_OPTIONS={'pool_pre_ping': True},
    MAX_CONTENT_LENGTH=10 * 1024 * 1024,
    SESSION_COOKIE_SECURE=PRODUCTION,
    SESSION_COOKIE_HTTPONLY=True,
    SESSION_COOKIE_SAMESITE='Lax',
    REMEMBER_COOKIE_SECURE=PRODUCTION,
    REMEMBER_COOKIE_HTTPONLY=True,
    REMEMBER_COOKIE_SAMESITE='Lax',
    REMEMBER_COOKIE_DURATION=timedelta(days=7),
)

db = SQLAlchemy(app)
login_manager = LoginManager(app)
executor = ThreadPoolExecutor(max_workers=2)


def client_ip():
    # Render serves through Cloudflare, which sets this header itself.
    if PRODUCTION and request.headers.get('CF-Connecting-IP'):
        return request.headers['CF-Connecting-IP']
    return request.remote_addr or 'unknown'


def user_key():
    return f'user:{current_user.id}' if current_user.is_authenticated else client_ip()


# In-memory counters: fine for the single gunicorn worker this app runs with.
limiter = Limiter(client_ip, app=app, storage_uri='memory://')


def utcnow():
    return datetime.now(timezone.utc).replace(tzinfo=None)


class User(UserMixin, db.Model):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(150), unique=True, nullable=False)
    email = db.Column(db.String(150), unique=True, nullable=False)
    password = db.Column(db.String(255), nullable=False)
    health_conditions = db.Column(db.String(500), default='')
    allergies = db.Column(db.String(500), default='')
    diet_type = db.Column(db.String(100), default='general')
    ingredients_to_avoid = db.Column(db.String(500), default='')


class ScanHistory(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False, index=True)
    product_name = db.Column(db.String(200), nullable=False)
    health_score = db.Column(db.Integer)
    eco_score = db.Column(db.Integer)
    thumbnail = db.deferred(db.Column(db.LargeBinary))
    timestamp = db.Column(db.DateTime, default=utcnow)
    full_analysis = db.Column(db.Text)


class Task(db.Model):
    id = db.Column(db.String(36), primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey('user.id'), nullable=False)
    status = db.Column(db.String(20), default='PENDING')  # PENDING, PROCESSING, COMPLETED, FAILED
    result = db.Column(db.Text)
    created_at = db.Column(db.DateTime, default=utcnow)


def fail(message, status=400, **extra):
    return jsonify({'success': False, 'message': message, **extra}), status


@login_manager.unauthorized_handler
def unauthorized():
    return fail('Authentication required', 401)


@login_manager.user_loader
def load_user(user_id):
    return db.session.get(User, int(user_id))


@app.errorhandler(413)
def too_large(_):
    return fail('Image is too large (10 MB maximum).', 413)


@app.errorhandler(429)
def rate_limited(_):
    return fail('Too many requests. Please wait a while and try again.', 429)


@app.after_request
def security_headers(response):
    response.headers['X-Content-Type-Options'] = 'nosniff'
    response.headers['X-Frame-Options'] = 'DENY'
    response.headers['Referrer-Policy'] = 'same-origin'
    return response


def preferences(user):
    return {
        'health_conditions': (user.health_conditions or '').lower(),
        'allergies': (user.allergies or '').lower(),
        'diet_type': (user.diet_type or 'general').lower(),
        'ingredients_to_avoid': (user.ingredients_to_avoid or '').lower(),
    }


def scan_result(scan_id, analysis, user_prefs):
    """The shape the results page reads, for new and saved scans alike."""
    return {
        'scanId': scan_id,
        'structureData': analysis,
        'healthScore': analysis['health_score'],
        'ecoScore': analysis['eco_score'],
        'ecoScoreReasoning': analysis['eco_score_reasoning'],
        'benefits': analysis['nutritional_benefits'],
        'notes': analysis['personalized_notes'],
        'userPreferences': user_prefs,
        'detectedAllergens': analysis['detected_allergens'],
        'productImage': f'/api/images/{scan_id}',
    }


def process_scan_task(task_id, image_bytes, user_prefs, user_id):
    """Background worker: OCR, AI analysis, safety rules, save."""
    with app.app_context():
        task = db.session.get(Task, task_id)
        if not task:
            return
        task.status = 'PROCESSING'
        db.session.commit()

        try:
            image = load_image(image_bytes)
            # Raises if the label can't be read, so the AI never guesses a product.
            ocr_text = extract_text(image)
            analysis = analyze_product_risk(ocr_text, user_prefs)
            apply_safety_rules(analysis, ocr_text, user_prefs)

            scan = ScanHistory(
                user_id=user_id,
                product_name=analysis['product_name'],
                health_score=analysis['health_score'],
                eco_score=analysis['eco_score'],
                thumbnail=make_thumbnail(image),
                full_analysis=json.dumps(analysis),
            )
            db.session.add(scan)
            db.session.flush()

            task.result = json.dumps(scan_result(scan.id, analysis, user_prefs))
            task.status = 'COMPLETED'
            db.session.commit()
        except Exception as error:
            expected = isinstance(error, (OCRError, AnalysisError))
            if not expected:
                logger.exception('Task %s failed', task_id)
            db.session.rollback()
            task.status = 'FAILED'
            task.result = str(error) if expected else 'Scan failed. Please try again.'
            db.session.commit()


@app.route('/healthz')
@limiter.exempt
def healthz():
    return jsonify({'status': 'ok'})


@app.route('/api/login', methods=['POST'])
@limiter.limit('10 per minute; 60 per hour')
def api_login():
    data = request.get_json(silent=True) or {}
    username, password = data.get('username'), data.get('password')
    if not isinstance(username, str) or not isinstance(password, str):
        return fail('Invalid credentials', 401)
    user = User.query.filter_by(username=username).first()
    if user and check_password_hash(user.password, password):
        login_user(user, remember=True)
        return jsonify({'success': True, 'message': 'Logged in successfully'})
    logger.warning('Failed login attempt')
    return fail('Invalid credentials', 401)


@app.route('/api/signup', methods=['POST'])
@limiter.limit('10 per hour')
def api_signup():
    try:
        data = SignupSchema().load(request.get_json(silent=True) or {})
    except ValidationError as err:
        return fail('Validation error', errors=err.messages)

    if User.query.filter_by(username=data['username']).first():
        return fail('Username already exists')
    if User.query.filter_by(email=data['email']).first():
        return fail('Email already exists')

    user = User(username=data['username'], email=data['email'],
                password=generate_password_hash(data['password']))
    db.session.add(user)
    db.session.commit()
    login_user(user, remember=True)
    return jsonify({'success': True, 'message': 'Account created successfully'})


@app.route('/api/logout', methods=['POST'])
@login_required
def api_logout():
    logout_user()
    return jsonify({'success': True, 'message': 'Logged out'})


@app.route('/api/profile', methods=['GET', 'POST'])
@login_required
def api_profile():
    if request.method == 'GET':
        return jsonify({
            'username': current_user.username,
            'healthConditions': current_user.health_conditions,
            'allergies': current_user.allergies,
            'dietType': current_user.diet_type,
            'ingredientsToAvoid': current_user.ingredients_to_avoid,
        })
    try:
        data = ProfileUpdateSchema().load(request.get_json(silent=True) or {})
    except ValidationError as err:
        return fail('Validation error', errors=err.messages)

    current_user.health_conditions = data['healthConditions']
    current_user.allergies = data['allergies']
    current_user.diet_type = data['dietType']
    current_user.ingredients_to_avoid = data['ingredientsToAvoid']
    db.session.commit()
    return jsonify({'success': True, 'message': 'Profile updated'})


@app.route('/api/scan', methods=['POST'])
@login_required
@limiter.limit('10 per hour; 30 per day', key_func=user_key)
@limiter.shared_limit('300 per day', scope='all-scans', key_func=lambda: 'global')
def api_scan():
    file = request.files.get('product_image')
    if not file or not file.filename:
        return fail('No image provided')
    image_bytes = file.read()
    try:
        load_image(image_bytes)
    except OCRError as error:
        return fail(str(error))

    task = Task(id=str(uuid.uuid4()), user_id=current_user.id)
    db.session.add(task)
    db.session.commit()

    user_prefs = preferences(current_user)
    executor.submit(process_scan_task, task.id, image_bytes, user_prefs, current_user.id)
    return jsonify({'success': True, 'message': 'Scan processing started', 'task_id': task.id}), 202


@app.route('/api/tasks/<task_id>')
@login_required
@limiter.exempt
def api_get_task(task_id):
    task = Task.query.filter_by(id=task_id, user_id=current_user.id).first()
    if not task:
        return fail('Task not found', 404)

    # A restart loses the in-memory job, so don't leave it pending forever.
    if task.status in ('PENDING', 'PROCESSING') and utcnow() - task.created_at > STALE_TASK:
        task.status, task.result = 'FAILED', 'The scan was interrupted. Please try again.'
        db.session.commit()

    response = {'id': task.id, 'status': task.status, 'created_at': task.created_at.isoformat() + 'Z'}
    if task.status == 'COMPLETED':
        response['result'] = json.loads(task.result)
    elif task.status == 'FAILED':
        response['error'] = task.result
    return jsonify({'success': True, 'data': response})


@app.route('/api/history')
@login_required
def api_history():
    items = (ScanHistory.query.filter_by(user_id=current_user.id)
             .order_by(ScanHistory.timestamp.desc()).limit(100).all())
    return jsonify({'success': True, 'data': [{
        'id': item.id,
        'productName': item.product_name,
        'healthScore': item.health_score,
        'ecoScore': item.eco_score,
        'image': f'/api/images/{item.id}',
        'timestamp': item.timestamp.isoformat() + 'Z',
    } for item in items]})


@app.route('/api/history/<int:scan_id>')
@login_required
def api_history_item(scan_id):
    scan = own_scan(scan_id)
    if not scan:
        return fail('Scan not found', 404)
    analysis = json.loads(scan.full_analysis)
    prefs = preferences(current_user)
    # Check again against today's profile: an allergy added since the scan must still show.
    apply_safety_rules(analysis, '', prefs)
    for key in ('personalized_notes', 'detected_allergens'):
        analysis[key] = list(dict.fromkeys(analysis[key]))
    return jsonify({'success': True, 'data': scan_result(scan.id, analysis, prefs)})


@app.route('/api/history/clear', methods=['POST'])
@login_required
def api_history_clear():
    ScanHistory.query.filter_by(user_id=current_user.id).delete()
    Task.query.filter_by(user_id=current_user.id).delete()
    db.session.commit()
    return jsonify({'success': True, 'message': 'History cleared successfully'})


def own_scan(scan_id):
    return ScanHistory.query.filter_by(id=scan_id, user_id=current_user.id).first()


@app.route('/api/images/<int:scan_id>')
@login_required
def api_image(scan_id):
    scan = own_scan(scan_id)
    if not scan or not scan.thumbnail:
        return fail('Not found', 404)
    response = send_file(io.BytesIO(scan.thumbnail), mimetype='image/jpeg')
    response.headers['Cache-Control'] = 'private, no-cache'
    return response


@app.route('/api/chat', methods=['POST'])
@login_required
@limiter.limit('15 per minute; 150 per day', key_func=user_key)
def api_chat():
    data = request.get_json(silent=True) or {}
    query, scan_id = data.get('query'), data.get('scan_id')
    if not isinstance(query, str) or not isinstance(scan_id, int):
        return fail('A question and a scan are required')
    # The context comes from our own database, never from the browser.
    scan = own_scan(scan_id)
    if not scan:
        return fail('Scan not found', 404)
    return jsonify({'response': chat_with_groq(query[:500], scan.full_analysis)})


@app.route('/', defaults={'path': ''})
@app.route('/<path:path>')
@limiter.exempt
def frontend(path):
    if path.startswith('api/'):
        return fail('Not found', 404)
    if not os.path.isdir(DIST_DIR):
        return jsonify({'message': 'EcoScan AI API is running. Start the React dev server for the UI.'})
    if path and os.path.isfile(os.path.join(DIST_DIR, path)):
        return send_from_directory(DIST_DIR, path)
    return send_from_directory(DIST_DIR, 'index.html')


with app.app_context():
    db.create_all()

if __name__ == '__main__':
    app.run(debug=os.getenv('FLASK_DEBUG') == '1', host='127.0.0.1', port=5000)
