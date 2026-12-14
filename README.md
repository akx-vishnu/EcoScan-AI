# EcoScan AI 🍃

Photograph a food label and get a health score, an eco score and allergy warnings matched to your profile.

**Live app: https://ecoscanai-app.vercel.app** (the free server can take about a minute to wake up)

## Preview

| Home | Results |
| --- | --- |
| ![Home page](docs/screenshots/home.png) | ![Scan results with health and eco scores](docs/screenshots/results.png) |
| **History** | **Loading screen** |
| ![Scan history](docs/screenshots/history.png) | ![Loading screen shown while the server wakes](docs/screenshots/loading.png) |

<sub>Screenshots use made-up sample products.</sub>

## Features

- **Label scanning**: use the camera or upload a photo, then crop it. Tesseract reads the text and `openai/gpt-oss-120b` on Groq analyses it.
- **Personalised results**: a 0–100 health score and a safe / warning / avoid verdict based on your health conditions, allergies, diet (general, vegetarian, vegan, keto) and ingredients to avoid.
- **Allergen safety net**: keyword checks run alongside the AI. A match can only make a result stricter.
- **Eco score**: a 0–100 estimate from ingredients and packaging hints, with palm oil detection.
- **Label details**: nutrition facts, manufacturer, FSSAI or licence numbers, dates, MRP and net quantity, when the label shows them.
- **Chat**: ask follow-up questions about a scanned product.
- **History**: reopen past scans. They are checked again against your current profile.

## How it works

```mermaid
flowchart LR
    A[Label photo] --> B[Tesseract OCR]
    B --> C[Groq AI analysis]
    C --> D[Allergen and avoid-list checks]
    D --> E[Scores, verdict and history]
```

If the text can't be read, the scan fails. The AI is never asked to guess a product.

## Privacy and limits

- Passwords are stored hashed. Scans and their thumbnails are visible only to the account that made them.
- The text read from a label and your diet preferences are sent to Groq for analysis.
- Scans are limited to 10 an hour and 30 a day per user, and 300 a day across the app.

> Results come from OCR and AI and can be wrong. Always check the physical label, especially for allergies. This is not medical advice.

## Tech stack

| Part | Built with |
| --- | --- |
| Frontend | React 18, Vite, React Router, Framer Motion, Axios |
| Backend | Flask, SQLAlchemy, Flask-Login, Flask-Limiter, Gunicorn |
| Database | SQLite locally, Postgres in production |
| AI and OCR | Groq (`openai/gpt-oss-120b`), Tesseract |
| Hosting | One Docker container on Render; a loading page on Vercel |

## Project layout

```
backend/flask_app/   API, OCR, AI calls and allergen rules
frontend-react/      React app
launcher/            Vercel page shown while the server wakes up
tests/               API and safety-rule tests
Dockerfile           Builds the frontend and serves it with the API
render.yaml          Render blueprint
```

## Run locally

You need Python 3.10+, Node.js 18+ and [Tesseract OCR](https://github.com/UB-Mannheim/tesseract/wiki).

```bash
python -m venv venv
venv\Scripts\activate          # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
```

Create `backend/flask_app/.env`:

```env
GROQ_API_KEY=your_groq_key
FLASK_SECRET_KEY=a_long_random_string
# Only if Tesseract is not on PATH or in the default Windows location
# TESSERACT_CMD=C:\path\to\tesseract.exe
```

Run the API and the frontend in two terminals:

```bash
python backend/flask_app/app.py                      # http://localhost:5000
cd frontend-react && npm install && npm run dev      # http://localhost:5173
```

Tests: `pip install pytest && pytest tests`

## Deploy on Render

1. In Render choose **New → Blueprint** and pick this repository (`render.yaml` does the rest).
2. Set `GROQ_API_KEY`, and `DATABASE_URL` to a Postgres connection string such as one from [Neon](https://neon.tech).
   Without `DATABASE_URL` the app runs on SQLite and loses all data on every restart.
3. The free plan sleeps when idle. To reduce cold starts, point an uptime monitor at `/healthz`.

## License

[MIT](LICENSE). Built by [Akshaj V Nair](https://akshajvnair.vercel.app).

[![GitHub: akx-vishnu](https://img.shields.io/badge/GitHub-akx--vishnu-181717?logo=github)](https://github.com/akx-vishnu)
