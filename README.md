# Harry bot

Harry bot is a full-stack AI chatbot web app with a modern ChatGPT-style interface and an Express backend powered by Google AI Studio (Gemini API).

## Features

- Real assistant behavior with follow-up context memory
- Modern responsive chat UI with smooth animations
- Dark/light mode toggle
- Typing animation effect for AI responses
- Chat history saved in browser local storage
- Clear chat button
- Voice input (speech recognition)
- Voice response (text-to-speech)
- Fast replies with Gemini models (default: `gemini-2.0-flash`)
- File upload support (text/code files + image understanding)
- Premium utility modes:
  - Code Generator
  - Translator
  - Daily Planner
  - Calculator

## Project Structure

- `frontend/` - React + Vite app
- `backend/` - Node.js + Express API
- `package.json` - root scripts to run both apps

## Setup

1. Install Node.js 18+.
2. From project root, install dependencies:

```bash
npm install
npm run install:all
```

3. Configure Google AI Studio key:
   - Copy `backend/.env.example` to `backend/.env`
   - Add your key:

```env
GOOGLE_AI_STUDIO_API_KEY=your_google_ai_studio_api_key_here
GEMINI_MODEL=gemini-2.0-flash
PORT=5050
```

## Run (Development)

From project root:

```bash
npm run dev
```

- Frontend: `http://localhost:5173`
- Backend: `http://localhost:5050`

## Production Run

Build frontend:

```bash
npm run build
```

Start backend:

```bash
npm run start
```

## API Endpoint

- `POST /api/chat`
  - FormData fields:
    - `message` (string, required)
    - `history` (JSON string array, optional)
    - `mode` (`assistant | code | translate | planner | calculator`)
    - `file` (optional upload)

## Notes

- Speech input is supported in browsers with `SpeechRecognition` / `webkitSpeechRecognition`.
- Voice output uses browser `speechSynthesis`.
- Text file uploads are truncated for safety and speed.
- Image uploads are sent as data URL for vision understanding.
