# PaperParser

**PaperParser** transforms academic research papers into **podcasts** and **PowerPoint presentations**.
By combining AI summarization and automated content generation, it makes scholarly content easier to consume and share.

---

## Features

- **Podcast Generation** – Listen to research papers as two-host audio discussions (Gemini WAV or Edge TTS MP3)
- **Presentation Creation** – Auto-generate PowerPoint slide decks with extracted figures and captions
- **PDF Parsing** – Extract text and figures from uploaded research papers
- **Cloud Integration** – Storage and authentication with Supabase

---

## Technologies Used

### Backend
- **Node.js + Express.js** – Core API server
- **Gemini API** – Summarization, dialogue scripting, and multi-speaker TTS
- **PyMuPDF & python-pptx** – PDF parsing, figure extraction, and slide generation
- **Supabase** – Database, storage, and authentication layer
- **Docker** – Containerized backend for deployment

### Frontend
- **Next.js (React + TypeScript)** – Frontend framework
- **Tailwind CSS** – Utility-first styling for responsive UI

---

## Installation

### 1. Clone the Repository
```bash
git clone https://github.com/P1Manav/PaperParser.git
cd PaperParser
```

---

### 2. Backend Setup (Dockerized)

Navigate to backend:
```bash
cd backend
```

Create a `.env` file:
```env
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
GOOGLE_API_KEY=
PORT=5000
NODE_ENV=production
```

Build Docker image:
```bash
docker build -t paperparser_image .
```

Run the container:
```bash
docker run --env-file .env -p 5000:5000 --name paperparser_container paperparser_image
```

Backend runs at: [http://localhost:5000](http://localhost:5000)

---

### 3. Frontend Setup

Navigate to frontend:
```bash
cd ../frontend
```

Create a `.env.local` file:
```env
NEXT_PUBLIC_SUPABASE_URL=
NEXT_PUBLIC_SUPABASE_ANON_KEY=
NEXT_PUBLIC_API_URL=http://localhost:5000
```

Install dependencies:
```bash
yarn install
```

Run development server:
```bash
yarn dev
```

Frontend runs at: [http://localhost:3000](http://localhost:3000)

---

## Usage

1. Upload a PDF in the frontend
2. Choose output: Podcast or Presentation
3. Download the generated audio or slide deck

---

## Contributing

Contributions are welcome.
- Open an **issue** for bugs or feature requests
- Submit a **PR** to help improve PaperParser
