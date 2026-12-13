import io
import json
import os
import sys
import time

import pytest
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..', 'backend', 'flask_app'))
os.environ['DATABASE_URL'] = 'sqlite:///test.db'
os.environ.pop('GROQ_API_KEY', None)

import app as server  # noqa: E402
import groq_ai  # noqa: E402
from allergens import find_matches  # noqa: E402

FAKE = {'product_name': 'Choco Bar', 'health_score': 90, 'eco_score': 60, 'verdict': 'safe',
        'ingredients': [{'name': 'Sugar'}]}


@pytest.fixture(autouse=True)
def fresh_db(monkeypatch):
    monkeypatch.delenv('GROQ_API_KEY', raising=False)
    server.limiter.reset()
    groq_ai._client = None
    with server.app.app_context():
        server.db.drop_all()
        server.db.create_all()


def signup(name='alice'):
    client = server.app.test_client()
    r = client.post('/api/signup', json={'username': name, 'email': f'{name}@example.com', 'password': 'test-pass-123'})
    assert r.status_code == 200, r.json
    return client


def picture(text=''):
    image = Image.new('RGB', (1400, 400), 'white')
    if text:
        ImageDraw.Draw(image).text((40, 150), text, fill='black', font=ImageFont.load_default(48))
    buffer = io.BytesIO()
    image.save(buffer, 'JPEG')
    buffer.seek(0)
    return buffer


def scan(client, image):
    r = client.post('/api/scan', data={'product_image': (image, 'scan.jpg')})
    assert r.status_code == 202, r.json
    for _ in range(200):
        data = client.get(f"/api/tasks/{r.json['task_id']}").json['data']
        if data['status'] in ('COMPLETED', 'FAILED'):
            return data
        time.sleep(0.1)
    raise AssertionError('scan did not finish')


@pytest.mark.parametrize('allergy,text,expected', [
    ('dairy', 'sugar, whey powder', True),
    ('nuts', 'roasted groundnuts', True),
    ('gluten', 'refined wheat flour (maida)', True),
    ('milk', 'cocoa butter, sugar', False),
    ('gluten', 'certified gluten-free oats', False),
    ('egg', 'eggplant puree', False),
    ('peanut', 'peanut butter', True),
])
def test_allergen_matching(allergy, text, expected):
    assert bool(find_matches(allergy, text)) is expected


def test_unreadable_label_never_reaches_ai(monkeypatch):
    monkeypatch.setattr(server, 'analyze_product_risk', lambda *a: pytest.fail('AI was called'))
    data = scan(signup(), picture())
    assert data['status'] == 'FAILED' and 'Could not read' in data['error']


def test_scan_overrides_ai_on_allergen_and_keeps_images_private(monkeypatch):
    monkeypatch.setattr(server, 'analyze_product_risk', lambda *a: groq_ai.normalize(FAKE))
    alice = signup()
    alice.post('/api/profile', json={'allergies': 'dairy'})
    data = scan(alice, picture('INGREDIENTS: SUGAR, MILK SOLIDS, COCOA'))
    assert data['status'] == 'COMPLETED', data
    result = data['result']
    assert result['healthScore'] <= 30 and result['structureData']['verdict'] == 'avoid'

    url = result['productImage']
    assert alice.get(url).status_code == 200
    assert signup('mallory').get(url).status_code == 404
    assert server.app.test_client().get(url).status_code == 401


def test_chat_is_limited_to_own_scans():
    with server.app.app_context():
        server.db.session.add(server.ScanHistory(user_id=999, product_name='x', full_analysis=json.dumps(FAKE)))
        server.db.session.commit()
    assert signup().post('/api/chat', json={'query': 'hi', 'scan_id': 1}).status_code == 404


def test_missing_ai_key_is_a_clean_failure():
    data = scan(signup(), picture('INGREDIENTS: SUGAR, SALT, OIL, SPICES'))
    assert data['status'] == 'FAILED' and 'not configured' in data['error']


def test_login_is_rate_limited():
    client = server.app.test_client()
    codes = [client.post('/api/login', json={'username': 'a', 'password': 'b'}).status_code for _ in range(12)]
    assert 429 in codes


def test_bad_upload_rejected():
    r = signup().post('/api/scan', data={'product_image': (io.BytesIO(b'not an image'), 'x.jpg')})
    assert r.status_code == 400


def test_incomplete_ai_reply_is_retried_once(monkeypatch):
    import groq_ai
    replies = [{'health_score': None}, {'health_score': 50}]
    calls = []

    def fake(messages):
        calls.append(1)
        data = replies.pop(0)
        return groq_ai.normalize({'eco_score': 50, **data})

    monkeypatch.setattr(groq_ai, '_request_analysis', fake)
    assert groq_ai.analyze_product_risk('Ingredients: wheat flour', {})['health_score'] == 50
    assert len(calls) == 2


def test_saved_scan_reopens_with_the_current_profile():
    with server.app.app_context():
        client = server.app.test_client()
    client.post('/api/signup', json={'username': 'reopen', 'email': 'r@example.com', 'password': 'password123'})
    with server.app.app_context():
        user = server.User.query.filter_by(username='reopen').one()
        analysis = groq_ai.normalize(FAKE)
        scan = server.ScanHistory(user_id=user.id, product_name='Choco Bar', full_analysis=json.dumps(analysis))
        server.db.session.add(scan)
        server.db.session.commit()
        scan_id = scan.id
    client.post('/api/profile', json={'allergies': 'sugar'})
    data = client.get(f'/api/history/{scan_id}').get_json()['data']
    assert data['healthScore'] == 30
    assert data['structureData']['verdict'] == 'avoid'

    other = server.app.test_client()
    other.post('/api/signup', json={'username': 'other', 'email': 'o@example.com', 'password': 'password123'})
    assert other.get(f'/api/history/{scan_id}').status_code == 404
