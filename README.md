# hi Resume — Full-Stack AI Resume Maker

A full-stack AI Resume Builder, ATS Reviewer, Job Description Matcher, Cover Letter Studio, and Puppeteer PDF Exporter powered by **MongoDB (Atlas / Local), Express 5, React 19, Vite 8, Tailwind CSS v4, JWT, Puppeteer, Groq Cloud AI (`qwen/qwen3.8-27b`), and local Ollama (`qwen2.5:7b`)**.

## Live Demo.

- **Live Website:** https://hi-resume-kappa.vercel.app
- **Backend API Health:** https://hiresume-xakm.onrender.com/api/health

> [!NOTE]
> The backend runs on Render's free tier, so the first request after inactivity may take ~30–50 seconds to wake up.

---

## Features

### 1. Dual AI Engine (Groq Cloud + Local Ollama)
- **Production Cloud AI (`Groq`):** Uses `qwen/qwen3.8-27b` via Groq's REST API with automatic cross-model `429` rate-limit fallback (`qwen/qwen3.8-27b` → `openai/gpt-oss-20b` → `openai/gpt-oss-120b`).
- **Local Privacy AI (`Ollama`):** Runs offline on your machine with `qwen2.5:7b` when `GROQ_API_KEY` is not set (`AI_PROVIDER=auto`).
- **AI Draft + GitHub Profile Import:** Generates a complete structured resume from background notes and optionally imports public GitHub repositories/bio.
- **AI 2 Bullets from GitHub Repo:** Paste any public GitHub repository URL into a Project card to automatically read its README, languages, and homepage and generate 2 tailored ATS bullet points (plus auto-fill missing name, tech stack, and live demo link).
- **ATS Objective / Summary Generator:** Creates career summaries by tone (`Impactful`, `Technical`, `Entry-Level`, `Leadership`) with alternative variations.
- **STAR Bullet Enhancer:** Rewrites rough experience notes into action-verb, impact-focused bullets.
- **Categorized Skill Recommender:** Suggests missing ATS skills by category and merges them cleanly.

### 2. Flexible Resume Builder & Live A4 Preview
- **5 Print-Ready Templates:**
  - `ATS-Friendly Executive` *(2-column or bulleted skills, clickable GitHub/Live Demo links, horizontal section rules)*
  - `Modern Two-Column` *(accent sidebar + main column)*
  - `Classic Executive` *(traditional serif layout)*
  - `Minimalist Tech` *(clean sans-serif with skill pills)*
  - `Bold Accent` *(high-contrast header banner)*
- **Adjustable Resume Font Size (`80% – 125%`):**
  - Quick `A-` / `%` / `A+` stepper in the Live A4 Preview header and a range slider + presets (`Compact`, `Standard`, `Comfortable`, `Large`) under **Templates & Score**, saved per resume and applied identically to exported PDFs.
- **Customizable Section Order:**
  - Reorder resume sections (`Summary / Objective`, `Education`, `Skills`, `Work Experience`, `Projects`, `Achievements`, `Certifications`, `Languages`) in any order using **Move Up / Move Down** controls or quick presets (**Student / Fresher**, **Experienced**, **Reset Default**), reflected in both the live preview and exported PDFs.
- **7 Accent Color Themes, Zoom (`75% / 85% / 100%`), & Dark/Light Mode:**
  - App UI adapts to System / Light / Dark themes while keeping A4 resume paper previews bright white for accurate print contrast.

### 3. Career & Review Tools
- **4-Dimension AI Resume Scoring:** Scores **Relevance**, **Readability**, **Structure**, and **Completeness** (`0–100`) with concrete strengths and prioritized improvements.
- **Job Description Matcher (JD Matcher):** Hybrid deterministic keyword scan + AI semantic match showing alignment percentage, matched keywords, missing keywords (1-click add to resume), tailoring recommendations, and a role-specific summary.
- **Cover Letter Studio:** Generates tailored cover letters from a saved resume + job description, saves to MongoDB, and exports A4 PDFs.
- **Headless Chrome PDF Export:** Pixel-accurate A4 PDF generation via Puppeteer for both resumes and cover letters.
- **Security & Accounts:** JWT authentication (`bcryptjs` + `jsonwebtoken`), MongoDB persistence (`User`, `Resume`, `CoverLetter`), `helmet` security headers, CORS allow-listing, and `express-rate-limit` protection.

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| Frontend | React 19, Vite 8, Tailwind CSS v4, React Router 7, Lucide Icons, Axios |
| Backend | Node.js, Express 5, Mongoose, JWT, bcryptjs, Helmet, express-rate-limit |
| Database | MongoDB (MongoDB Atlas in production / local MongoDB in development) |
| Cloud AI | Groq REST API (`/openai/v1/chat/completions`) — `qwen/qwen3.8-27b` |
| Local AI | Ollama REST API (`/api/chat`, `/api/tags`) — `qwen2.5:7b` |
| PDF Export | Puppeteer (Headless Chrome / Chromium A4 rendering) |
| Deployment | Vercel (Frontend) + Render Docker (Backend) |

---

## Project Structure

```text
hi-Resume/
├── Dockerfile               # Root Docker image for Render (Node 22 + Chromium)
├── .dockerignore
├── render.yaml              # Render Blueprint config for backend Web Service
├── README.md
├── client/                  # React + Vite + Tailwind CSS frontend
│   ├── .env.example         # VITE_API_URL template for production builds
│   ├── vercel.json          # Vercel SPA fallback rewrite config
│   ├── index.html
│   ├── vite.config.js
│   └── src/
│       ├── components/      # AppShell, accessible native <dialog> modals
│       ├── context/         # AuthContext & AI provider status
│       ├── pages/           # Auth, Dashboard, Builder, Matcher, CoverLetters, Settings
│       ├── services/        # Axios API & PDF download helpers
│       ├── templates/       # 5 live A4 resume templates (fontSize + sectionOrder aware)
│       └── utils/           # Templates, presets, font-size & section-order helpers
└── server/                  # Express + MongoDB + Groq/Ollama + Puppeteer API
    ├── .env.example
    ├── Dockerfile
    └── src/
        ├── config/          # MongoDB connection
        ├── controllers/     # Auth, Resumes, CoverLetters, AI
        ├── middleware/      # JWT protect, rate limiters, error handler
        ├── models/          # User, Resume, CoverLetter schemas
        ├── routes/          # REST endpoints
        ├── services/        # aiService, groqService, ollamaService, githubService, atsService, templateHtmlService, pdfService
        └── utils/           # JSON parser & score helpers
```

---

## How to Run Locally

### 1. Prerequisites
- **Node.js** (v20+)
- **MongoDB** running locally (`mongodb://127.0.0.1:27017`) or a **MongoDB Atlas** connection string
- **AI Option A (Local Ollama — free, no API key):** Install Ollama and pull a model:
  ```bash
  ollama pull qwen2.5:7b
  ```
- **AI Option B (Cloud Groq locally):** Get an API key from [console.groq.com](https://console.groq.com/)

### 2. Configure & Start Backend (`http://localhost:5001`)
```bash
cd server
cp .env.example .env
npm install
npx puppeteer browsers install chrome
npm run dev
```
Inside `server/.env`:
- Leave `GROQ_API_KEY=` blank to use **local Ollama (`qwen2.5:7b`)**.
- Or set `GROQ_API_KEY=gsk_...` (with `AI_PROVIDER=auto` or `groq`) to use **Groq** locally.

### 3. Start Frontend (`http://localhost:5173`)
Open a second terminal:
```bash
cd client
npm install
npm run dev
```
Open **http://localhost:5173/** in your browser.

---

## Production Deployment (Vercel + Render + MongoDB Atlas + Groq)

1. **Database & API Keys:**
   - Create a free **MongoDB Atlas** M0 cluster, create a database user, allow `0.0.0.0/0` in Network Access, and copy `MONGO_URI`.
   - Create a **Groq API Key** (`GROQ_API_KEY`) in [console.groq.com](https://console.groq.com/).
2. **Backend on Render (`Docker`):**
   - Create a Web Service from this repo using the root `Dockerfile` (or `render.yaml` Blueprint) with **Health Check Path** `/api/health`.
   - Set Environment Variables:
     - `NODE_ENV=production`
     - `PORT=5001`
     - `AI_PROVIDER=groq`
     - `GROQ_MODEL=qwen/qwen3.8-27b`
     - `GROQ_API_KEY=<your Groq API key>`
     - `MONGO_URI=<your MongoDB Atlas URI>`
     - `JWT_SECRET=<strong random secret>`
     - `JWT_EXPIRES_IN=7d`
     - `CLIENT_URL=<your Vercel frontend URL, e.g. https://hi-resume-kappa.vercel.app,https://*.vercel.app>`
3. **Frontend on Vercel (`Vite`):**
   - Import the repo on Vercel, set **Root Directory** to `client`, and add `VITE_API_URL=https://<your-render-url>/api`.

---

## API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/` | API health greeting |
| `GET` | `/api/health` | MongoDB + active AI provider (`groq` / `ollama`) diagnostics |
| `POST` | `/api/auth/register` | Create user account (JWT) |
| `POST` | `/api/auth/login` | Sign in (JWT) |
| `GET` | `/api/auth/me` | Current user profile & model preference |
| `PATCH` | `/api/auth/preferences` | Update preferred AI model & role |
| `GET/POST` | `/api/resumes` | List or create resumes |
| `GET/PUT/DELETE` | `/api/resumes/:id` | Read, update, or delete resume (including `fontSize` & `sectionOrder`) |
| `POST` | `/api/resumes/:id/duplicate` | Duplicate resume |
| `GET/POST` | `/api/resumes/:id/pdf` \| `/api/resumes/export-pdf` | Export A4 PDF via Puppeteer |
| `GET/POST` | `/api/cover-letters` | List or save cover letters |
| `GET/POST` | `/api/cover-letters/:id/pdf` \| `/api/cover-letters/export-pdf` | Export cover letter PDF |
| `GET` | `/api/ai/status` | Inspect active AI provider (`groq` or `ollama`) & available models |
| `POST` | `/api/ai/draft` | Generate full resume draft (+ optional GitHub profile import) |
| `POST` | `/api/ai/summary` | Generate ATS objective/summary |
| `POST` | `/api/ai/bullets` | Enhance experience bullets |
| `POST` | `/api/ai/project-bullets` | Generate 2 ATS bullets from a public GitHub repository URL |
| `POST` | `/api/ai/skills` | Suggest categorized ATS skills |
| `POST` | `/api/ai/score` | 4-axis ATS score evaluation |
| `POST` | `/api/ai/job-match` | Job description keyword & semantic match |
| `POST` | `/api/ai/cover-letter` | Generate customized cover letter |
