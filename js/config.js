/*
 * Public frontend configuration only.
 * Never place API keys, provider secrets, or private credentials in this file.
 * For local development, the FastAPI service runs at 127.0.0.1:8000.
 * For production, replace chatApiUrl with your deployed backend URL.
 */
window.PORTFOLIO_CONFIG = Object.freeze({
  chatApiUrl: "https://nitish-portfolio-api.onrender.com/api/chat"
});
