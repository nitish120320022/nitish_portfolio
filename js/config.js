
/*
 * Portfolio API configuration
 * Local development: localhost FastAPI
 * Production: Render FastAPI
 */

const isLocalDevelopment = [
    "localhost",
    "127.0.0.1",
    "0.0.0.0"
].includes(window.location.hostname);

window.PORTFOLIO_CONFIG = Object.freeze({
    chatApiUrl: isLocalDevelopment
        ? "http://127.0.0.1:8000/api/chat"
        : "https://nitish-portfolio-api.onrender.com/api/chat"
});
