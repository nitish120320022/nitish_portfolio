# Nitish Nama — Portfolio

A responsive, dark futuristic portfolio for GitHub Pages, with a separate FastAPI backend for the AI assistant.

## What changed

- Rebuilt the page with a consistent visual system, cleaner hierarchy, accessible navigation, and mobile-first layouts.
- Consolidated the previous CSS files into `css/styles.css` and removed the old GSAP dependency and duplicated animation scripts.
- Replaced the hover-dependent experience panel with native `<details>` accordions that work with mouse, keyboard, and touch.
- Kept the supplied profile, experience, project, education, certification, publication, award, and organization information.
- Added a floating, responsive chatbot with quick prompts, a typing indicator, message history for the current session, and error handling.
- Added a FastAPI backend so the AI provider key is kept server-side.

## Project structure

```text
nitish-portfolio/
├── index.html
├── README.md
├── .gitignore
├── assets/
│   └── images/
│       ├── favicon.svg
│       └── profile-placeholder.svg
├── css/
│   └── styles.css
├── js/
│   ├── config.js
│   ├── main.js
│   └── chatbot.js
└── backend/
    ├── .env.example
    ├── Dockerfile
    ├── requirements.txt
    └── app/
        ├── __init__.py
        ├── main.py
        └── prompts.py
```

## Before publishing

The uploaded source files did not include the original `profile.jpeg`, `logo.png`, or résumé PDF. The package therefore includes a neutral profile placeholder and a generated favicon instead of pretending those missing files were supplied.

1. Replace `assets/images/profile-placeholder.svg` with your own profile image. You can either keep the filename or update the image path in `index.html`.
2. Add your résumé as `assets/Nitish_Resume.pdf`, or update/remove the résumé link in `index.html`.
3. Review the profile, dates, project metrics, contact details, and public links before publishing.

## Run the portfolio locally

From the project root, start a static server:

```bash
python -m http.server 5500
```

Open <http://127.0.0.1:5500>.

## Run the AI chatbot locally

The portfolio UI is static, but the AI assistant requires the backend. The API key must never be put in `js/config.js`, HTML, or any other browser-delivered file.

In a second terminal:

```bash
cd backend
python -m venv .venv

# macOS / Linux
source .venv/bin/activate

# Windows PowerShell
# .venv\Scripts\Activate.ps1

pip install -r requirements.txt
cp .env.example .env
```

Open `backend/.env` and set `OPENAI_API_KEY` to your server-side API key. The default model is `gpt-6-luna`; change `OPENAI_MODEL` to another model enabled for your API project when needed.

Start the backend:

```bash
uvicorn app.main:app --reload --port 8000
```

Run the backend smoke tests with `pip install -r requirements-dev.txt` followed by `pytest`.

Useful local checks:

- API health: <http://127.0.0.1:8000/health>
- API schema: <http://127.0.0.1:8000/docs>
- Portfolio: <http://127.0.0.1:5500>

The frontend is configured for local development in `js/config.js`:

```js
window.PORTFOLIO_CONFIG = Object.freeze({
  chatApiUrl: "http://127.0.0.1:8000/api/chat"
});
```

## Deploy to GitHub Pages + deploy the chatbot backend separately

GitHub Pages serves static files; it does not run the Python API. Deploy the `backend` folder to a Python/Docker-capable host (for example, a service that supports FastAPI or Docker), then:

1. Set these environment variables in the backend hosting dashboard:
   - `OPENAI_API_KEY` — your private API key.
   - `OPENAI_MODEL` — a model enabled for your API project (default: `gpt-6-luna`).
   - `CORS_ORIGINS` — comma-separated allowed website origins. For this site, include `https://nitish120320022.github.io` and any local development origin you use.
2. Deploy the backend and confirm its `/health` endpoint returns `"status": "ok"` and `"ai_configured": true`.
3. Update `js/config.js` in the portfolio repository to use your deployed backend URL:

   ```js
   window.PORTFOLIO_CONFIG = Object.freeze({
     chatApiUrl: "https://YOUR-BACKEND-HOST/api/chat"
   });
   ```

4. Push the static portfolio files to the repository configured for GitHub Pages.

The browser makes requests to the backend; the backend calls the OpenAI Responses API. The project uses the Responses API for new integrations rather than the retired Assistants API.

## Security and operating notes

- **Never commit `backend/.env` or put an API key in frontend code.** `.gitignore` excludes environment files and Python virtual environments.
- The API validates roles and message lengths, limits conversation size, applies a basic in-memory per-IP request guardrail, and restricts browser origins through CORS.
- The in-memory limit is per backend process. For a public production deployment with multiple workers, add rate limiting at the hosting gateway or use a shared store such as Redis. Also configure provider-side spending limits and monitoring.
- CORS is not authentication. Anyone can call a public chatbot API outside the browser; rate limiting and provider-side controls remain important.
- The chatbot can answer general questions using the configured language model. For Nitish-specific facts it receives a compact portfolio knowledge profile and is instructed not to invent missing facts. It does not automatically browse the web or retrieve private files.
- `store: false` is sent with Responses API requests. Review the provider's current data controls and terms for your own deployment requirements.

## Customization

- Visual tokens, layout, components, responsive behavior, and reduced-motion behavior are all in `css/styles.css`.
- Static content is in `index.html`.
- Navigation and reveal effects are in `js/main.js`.
- Chat UI and API requests are in `js/chatbot.js`.
- The public API endpoint is configured in `js/config.js`; secrets belong only in backend environment variables.
- The assistant's portfolio-specific context is in `backend/app/prompts.py`.
