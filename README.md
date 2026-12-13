# EcoScan AI 🍃

**Live app: https://ecoscanai-app.vercel.app** (the free server can take about a minute to wake up)

EcoScan AI is an intelligent food analysis application designed to help users make healthier and more eco-conscious choices. By scanning product labels, the app analyzes ingredients, nutritional values, and environmental impact to provide personalized insights.

## 🚀 Features

- **📸 AI-Powered Scanning**: Instantly analyze food labels using OCR (Tesseract) and AI (Groq `openai/gpt-oss-120b`).
- **🥗 Personalized Health Scores**: Scores based on user health conditions, allergies, and diet types (Vegan, Keto, etc.).
- **🌍 Eco Score**: Evaluates the environmental impact of products based on ingredients and packaging.
- **💬 AI Chatbot Assistant**: Ask questions about products, ingredients, or health effects in real-time.
- **📜 Scan History**: Keep track of all your past scans and re-visit analysis details.
- **🏭 Manufacturer & Compliance**: Extracts manufacturer details, FSSAI licenses, and expiry dates.
- **🔒 Secure Authentication**: User accounts to save preferences and history.

## 🛠 Tech Stack

- **Backend**: Flask, SQLAlchemy (SQLite locally, Postgres in production), Tesseract OCR, Groq (`openai/gpt-oss-120b`)
- **Frontend**: React, Vite, Framer Motion, Lucide, Axios
- **Deployment**: one Docker container that serves the API and the built React app

## ⚙️ Local setup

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

## 🚀 Deploy on Render

1. In Render choose **New → Blueprint** and pick this repository (`render.yaml` does the rest).
2. Set `GROQ_API_KEY`, and `DATABASE_URL` to a Postgres connection string such as one from [Neon](https://neon.tech).
   Without `DATABASE_URL` the app runs on SQLite and loses all data on every restart.
3. The free plan sleeps when idle. To reduce cold starts, point an uptime monitor at `/healthz`.

## 📖 Usage

1. Sign up and set your allergies, diet and health conditions in **Profile**.
2. **Scan** a photo of the ingredients label.
3. Review the health and eco scores and warnings, and ask the chatbot follow-up questions.

> Results come from OCR and AI and can be wrong. Always check the physical label, especially for allergies.

---
*Built for a healthier you and a greener planet.* 🌍
