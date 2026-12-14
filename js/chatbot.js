(() => {
  "use strict";

  const launcher = document.getElementById("chat-launcher");
  const panel = document.getElementById("chat-panel");
  const closeButton = document.getElementById("chat-close");
  const chatbotRoot = document.getElementById("chatbot");
  const form = document.getElementById("chat-form");
  const input = document.getElementById("chat-input");
  const sendButton = document.getElementById("chat-send");
  const micButton = document.getElementById("chat-mic");

  let recognition = null;
  let isListening = false;
  let speechBaseText = "";
  const messagesEl = document.getElementById("chat-messages");
  const intro = document.getElementById("chat-intro");

  if (!launcher || !panel || !form || !input || !messagesEl || !sendButton || !chatbotRoot) return;

  const apiUrl = window.PORTFOLIO_CONFIG?.chatApiUrl?.trim() || "";
  const history = [];
  let isSending = false;

  const setOpen = (open) => {
    panel.classList.toggle("is-open", open);
    panel.setAttribute("aria-hidden", String(!open));
    launcher.setAttribute("aria-expanded", String(open));
    launcher.setAttribute("aria-label", open ? "Close AI assistant" : "Open AI assistant");
    if (open) window.setTimeout(() => input.focus(), 120);
  };

  // =====================================
  // SAFE MARKDOWN RENDERER
  // =====================================

  
  const renderAssistantMarkdown = (element, content) => {

      let markdown = String(content ?? "")
          .replace(/\r\n?/g, "\n")
          .replace(/[ \t]+\n/g, "\n")
          .trim();

      // Remove empty lines between consecutive list items.
      markdown = markdown.replace(
          /(\n[ \t]*(?:[-*+]|\d+[.)])\s+[^\n]+)\n{2,}(?=[ \t]*(?:[-*+]|\d+[.)])\s+)/g,
          "$1\n"
      );

      if (
          !window.marked ||
          !window.DOMPurify
      ) {
          element.textContent = markdown;
          return;
      }

      const parsedHTML = window.marked.parse(markdown, {
          gfm: true,
          breaks: false,
          pedantic: false
      });

      const safeHTML = window.DOMPurify.sanitize(parsedHTML, {
          USE_PROFILES: {
              html: true
          }
      });

      element.innerHTML = safeHTML;

      element.querySelectorAll("a").forEach(link => {
          link.setAttribute("target", "_blank");
          link.setAttribute("rel", "noopener noreferrer");
      });

      element.classList.add("markdown-body");
  };

  // =====================================
  // APPEND CHAT MESSAGE
  // =====================================

  const appendMessage = (text, role = "assistant", extraClass = "") => {

      const message = document.createElement("div");

      message.className =
          `chat-message ${role}${extraClass ? ` ${extraClass}` : ""}`;

      const isError = extraClass.split(/\s+/).includes("error");

      // Render Markdown only for normal AI responses
      if (role === "assistant" && !isError) {
          renderAssistantMarkdown(message, text);
      } else {
          // User messages and errors remain plain text
          message.textContent = text;
      }

      messagesEl.appendChild(message);

      messagesEl.scrollTop = messagesEl.scrollHeight;

      return message;
  };

  const showTyping = () => {
    const typing = document.createElement("div");
    typing.className = "chat-message assistant";
    typing.setAttribute("aria-label", "Assistant is responding");
    typing.innerHTML = '<span class="chat-typing" aria-hidden="true"><span></span><span></span><span></span></span>';
    messagesEl.appendChild(typing);
    messagesEl.scrollTop = messagesEl.scrollHeight;
    return typing;
  };

  const resizeInput = () => {
    input.style.height = "auto";
    input.style.height = `${Math.min(input.scrollHeight, 100)}px`;
  };

  // =====================================
  // SPEECH TO TEXT
  // =====================================

  const SpeechRecognition =
      window.SpeechRecognition ||
      window.webkitSpeechRecognition;

  if (SpeechRecognition && micButton) {

      recognition = new SpeechRecognition();

      recognition.lang = "en-IN";
      recognition.continuous = false;
      recognition.interimResults = true;

      recognition.onstart = () => {

          isListening = true;

          micButton.classList.add("is-listening");

          micButton.setAttribute(
              "aria-label",
              "Stop voice input"
          );

          micButton.title = "Listening... Click to stop";

      };

      recognition.onresult = (event) => {

          let finalTranscript = "";
          let interimTranscript = "";

          for (let i = 0; i < event.results.length; i++) {

              const transcript =
                  event.results[i][0].transcript;

              if (event.results[i].isFinal) {
                  finalTranscript += transcript;
              } else {
                  interimTranscript += transcript;
              }

          }

          const separator = speechBaseText ? " " : "";

          input.value =
              speechBaseText +
              separator +
              finalTranscript +
              interimTranscript;

          resizeInput();

      };

      recognition.onerror = (event) => {

          console.error(
              "Speech recognition error:",
              event.error
          );

          if (event.error === "not-allowed") {
              micButton.title =
                  "Microphone permission denied. Allow microphone access.";
          } else if (event.error === "no-speech") {
              micButton.title =
                  "No speech detected. Try again.";
          } else {
              micButton.title =
                  "Voice input failed. Please try again.";
          }

      };

      recognition.onend = () => {

          isListening = false;

          micButton.classList.remove("is-listening");

          micButton.setAttribute(
              "aria-label",
              "Start voice input"
          );

          micButton.title = "Speak your message";

          resizeInput();

          input.focus();

      };

      micButton.addEventListener("click", () => {

          if (!recognition) return;

          if (isListening) {

              recognition.stop();

              return;

          }

          speechBaseText = input.value.trim();

          try {

              recognition.start();

          } catch (error) {

              console.error(
                  "Could not start microphone:",
                  error
              );

          }

      });

  } else if (micButton) {

      micButton.disabled = true;

      micButton.title =
          "Speech recognition is not supported in this browser.";

  }

  const sendMessage = async (rawText) => {
    const text = rawText.trim();
    if (!text || isSending) return;

    intro.hidden = true;
    appendMessage(text, "user");
    history.push({ role: "user", content: text });
    input.value = "";
    resizeInput();

    if (!apiUrl) {
      appendMessage("The assistant is not configured yet. Add your deployed API URL in js/config.js.", "assistant", "error");
      return;
    }

    isSending = true;
    sendButton.disabled = true;
    input.disabled = true;
    const typing = showTyping();

    try {
      const response = await fetch(apiUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: history.slice(-12) }),
        signal: AbortSignal.timeout(120000)
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        const message = typeof payload.detail === "string" ? payload.detail : "The assistant could not answer right now. Please try again.";
        throw new Error(message);
      }

      const answer = typeof payload.reply === "string" ? payload.reply.trim() : "I couldn't generate a response. Please try again.";
      typing.remove();
      appendMessage(answer || "I couldn't generate a response. Please try again.", "assistant");
      history.push({ role: "assistant", content: answer });
    } catch (error) {
      typing.remove();
      const isNetworkError = error instanceof TypeError || error.name === "TimeoutError";
      appendMessage(
        isNetworkError
          ? "I can't reach the AI service at the moment. Please check the backend URL and deployment, then try again."
          : (error.message || "Something went wrong. Please try again."),
        "assistant",
        "error"
      );
    } finally {
      isSending = false;
      sendButton.disabled = false;
      input.disabled = false;
      input.focus();
    }
  };

  launcher.addEventListener("click", () => setOpen(!panel.classList.contains("is-open")));
  closeButton?.addEventListener("click", () => setOpen(false));

  // Close chatbot when clicking anywhere outside it
document.addEventListener("pointerdown", (event) => {

    const isChatOpen = panel.classList.contains("is-open");

    const clickedInsideChatbot = chatbotRoot.contains(event.target);

    if (isChatOpen && !clickedInsideChatbot) {
        setOpen(false);
    }

});

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    sendMessage(input.value);
  });

  input.addEventListener("input", resizeInput);
  input.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      form.requestSubmit();
    }
  });

  document.querySelectorAll("[data-prompt]").forEach((button) => {
    button.addEventListener("click", () => {
      input.value = button.dataset.prompt || "";
      resizeInput();
      form.requestSubmit();
    });
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && panel.classList.contains("is-open")) {
      setOpen(false);
      launcher.focus();
    }
  });
})();
