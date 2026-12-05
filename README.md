# hi Resume — Full-Stack AI Resume Maker

A full-stack AI Resume Builder, ATS Reviewer, Job Description Matcher, Cover Letter Studio, and Puppeteer PDF Exporter powered by **MongoDB (Atlas / Local), Express, React 19, Vite, Tailwind CSS, JWT, Puppeteer, Groq Cloud AI (`qwen/qwen3.8-27b`), and local Ollama (`qwen2.5:7b`)**.

## Live Demo

- **Live Website:** https://hi-resume-kappa.vercel.app
- **Backend API Health:** https://hiresume-xakm.onrender.com/api/health

> [!NOTE]
> The backend is hosted on Render's free tier, so the very first request after inactivity may take ~30–50 seconds to wake up.

---

## Key Features

- **Dual AI Engine (Groq Cloud + Local Ollama):**
  - Runs online in production via **Groq API (`qwen/qwen3.8-27b`)** and locally via **Ollama (`qwen2.5:7b`)**.
  - **AI Draft + GitHub Profile Import:** Generates full structured resumes from background notes and optionally fetches public GitHub repositories/bio (`githubService.js`).
  - **ATS Objective / Summary Generator:** Creates tailored career summaries and alternative variations.
  - **STAR Bullet Enhancer:** Rewrites rough notes into action-verb, metric-oriented achievement bullets.
  - **Categorized Skill Recommender:** Suggests role-aligned skills and merges them into your resume.
- **5 Print-Ready Resume Templates:**
  - `ATS-Friendly Executive` *(preserves the Kuvalesh C D format: uppercase header, `OBJECTIVE` + horizontal rule, clickable project/GitHub/Demo links, 2-column bordered `TECHNICAL SKILLS` table, and `PUBLICATIONS & ACHIEVEMENTS`)*
  - `Modern Two-Column`
  - `Classic Executive`
  - `Minimalist Tech`
  - `Bold Accent`
- **4-Dimension AI Resume Scoring:** Evaluates **Relevance**, **Readability**, **Structure**, and **Completeness** (`0–100`) with concrete strengths and prioritized improvements.
- **Job Description Matcher:** Hybrid keyword scan + Qwen semantic analysis showing match score, matched/missing keywords, 1-click skill additions, and a tailored summary.
- **Cover Letter Studio:** Generates customized cover letters using your resume + job description, saves to MongoDB, and exports formatted A4 PDFs.
- **Headless Chrome PDF Export:** Pixel-accurate A4 PDF generation via Puppeteer for both resumes and cover letters.
- **JWT Authentication & MongoDB Persistence:** Full user accounts (`bcryptjs` + `jsonwebtoken`) and CRUD for resumes and cover letters.

---

## Tech Stack

| Layer | Technology |.  
| :--- | :--- |
| Frontend | React 19, Vite 8, Tailwind CSS v4, React Router, Lucide Icons, Axios |
| Backend | Node.js, Express 5, Mongoose, JWT, bcryptjs |
| Database | MongoDB (MongoDB Atlas in production / local MongoDB in dev) |
| Cloud AI | Groq REST API (`/openai/v1/chat/completions`) — `qwen/qwen3.8-27b` |
| Local AI | Ollama REST API (`/api/chat`, `/api/tags`) — `qwen2.5:7b` |
| Deployment | Vercel (Frontend) + Render Docker (Backend) |
| PDF Export | Puppeteer (Headless Chrome A4 rendering) |

---

## Project Structure

```text
hi-Resume/
├── client/                  # React + Vite + Tailwind CSS frontend
│   ├── index.html
│   ├── vite.config.js
│   └── src/
│       ├── components/      # AppShell, accessible native <dialog> modals
│       ├── context/         # AuthContext & Ollama status
│       ├── pages/           # Auth, Dashboard, Builder, Matcher, CoverLetters, Settings
│       ├── services/        # Axios API & PDF download helpers
│       ├── templates/       # 5 live A4 resume templates
│       └── utils/           # Empty, Sample, and Kuvalesh ATS presets
├── server/                  # Express + MongoDB + Ollama + Puppeteer API
│   ├── .env.example
│   └── src/
│       ├── config/          # MongoDB connection
│       ├── controllers/     # Auth, Resumes, CoverLetters, AI
│       ├── middleware/      # JWT protect & error handler
│       ├── models/          # User, Resume, CoverLetter schemas
│       ├── routes/          # REST endpoints
│       ├── services/        # Ollama, GitHub, ATS, HTML templates, Puppeteer PDF
│       └── utils/           # JSON parser & score helpers
└── README.md
```

---

## Quick Start

### 1. Prerequisites
- **Node.js** (v20+)
- **MongoDB** running locally (`mongodb://127.0.0.1:27017`)
- **Ollama** running locally with Qwen 2.5 7B (`ollama pull qwen2.5:7b`)

### 2. Configure & Run Backend (`http://localhost:5001`)
```bash
cd server
cp .env.example .env
npm install
npx puppeteer browsers install chrome
npm run dev
```

### 3. Run Frontend (`http://localhost:5173`)
```bash
cd client
npm install
npm run dev
```

---

## Production Deployment (Vercel + Render/Railway + MongoDB Atlas + Groq)

This project supports both **Groq AI** (cloud production) and **Ollama** (local development) via `AI_PROVIDER=auto|groq|ollama`.

### 1. Database & AI Keys
- Create a free **MongoDB Atlas** cluster and copy your connection string (`MONGO_URI`).
- Create a **Groq API** key in GroqCloud Console (`GROQ_API_KEY`).

### 2. Deploy Backend (`server/` via Docker on Render or Railway)
A production `server/Dockerfile` (with Chromium for Puppeteer PDF export) and root `render.yaml` are included.
- **Render:** Create a Blueprint / Web Service from your repo (`render.yaml`), or deploy `server/` using Docker.
- **Environment variables on backend:**
  - `NODE_ENV=production`
  - `PORT=5001`
  - `MONGO_URI=<your MongoDB Atlas connection string>`
  - `JWT_SECRET=<strong random secret>`
  - `AI_PROVIDER=groq`
  - `GROQ_API_KEY=<your Groq API key>`
  - `GROQ_MODEL=qwen/qwen3.8-27b`
  - `CLIENT_URL=https://your-app.vercel.app` (supports comma-separated origins and wildcards like `https://*.vercel.app`)

### 3. Deploy Frontend (`client/` on Vercel)
`client/vercel.json` is configured for SPA routing.
- Set **Root Directory** to `client`.
- Framework Preset: **Vite** (`npm run build`, output `dist`).
- Set environment variable:
  - `VITE_API_URL=https://<your-backend-domain>/api`

---

## API Endpoints.

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | API health greeting |
| `GET` | `/api/health` | MongoDB + active AI provider (`groq` / `ollama`) status diagnostics |
| `POST` | `/api/auth/register` | Create user account (JWT) |
| `POST` | `/api/auth/login` | Sign in (JWT) |
| `GET` | `/api/auth/me` | Current user profile & model preference |
| `PATCH` | `/api/auth/preferences` | Update preferred AI model & role |
| `GET/POST` | `/api/resumes` | List or create resumes |
| `GET/PUT/DELETE` | `/api/resumes/:id` | Read, update, or delete resume |
| `POST` | `/api/resumes/:id/duplicate` | Duplicate resume |
| `GET/POST` | `/api/resumes/:id/pdf` \| `/api/resumes/export-pdf` | Export A4 PDF via Puppeteer |
| `GET/POST` | `/api/cover-letters` | List or save cover letters |
| `GET/POST` | `/api/cover-letters/:id/pdf` \| `/api/cover-letters/export-pdf` | Export cover letter PDF |
| `GET` | `/api/ai/status` | Inspect active AI provider (`groq` or `ollama`) & available models |
| `POST` | `/api/ai/draft` | Generate full resume draft (+ optional GitHub import) |
| `POST` | `/api/ai/summary` | Generate ATS objective/summary |
| `POST` | `/api/ai/bullets` | Enhance experience bullets |
| `POST` | `/api/ai/skills` | Suggest categorized ATS skills |
| `POST` | `/api/ai/score` | 4-axis ATS score evaluation |
| `POST` | `/api/ai/job-match` | Job description keyword & semantic match |
| `POST` | `/api/ai/cover-letter` | Generate customized cover letter |
