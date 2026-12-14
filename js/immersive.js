/*
 * Immersive portfolio interactions
 * Vanilla JavaScript only — no paid services or animation dependencies.
 * Keeps the existing navigation, reveal observer, and chatbot untouched.
 */
(() => {
  "use strict";

  const doc = document;
  const root = doc.documentElement;
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const coarsePointer = window.matchMedia("(pointer: coarse)");
  const isSmallScreen = window.matchMedia("(max-width: 700px)");

  // Top-of-page reading progress indicator.
  const progress = doc.createElement("div");
  progress.className = "immersive-progress";
  progress.setAttribute("aria-hidden", "true");
  doc.body.appendChild(progress);

  let scrollTicking = false;
  const updateScrollProgress = () => {
    const scrollable = root.scrollHeight - window.innerHeight;
    const amount = scrollable > 0 ? (window.scrollY / scrollable) * 100 : 0;
    progress.style.transform = `scaleX(${Math.min(100, Math.max(0, amount)) / 100})`;
    scrollTicking = false;
  };
  window.addEventListener("scroll", () => {
    if (!scrollTicking) {
      window.requestAnimationFrame(updateScrollProgress);
      scrollTicking = true;
    }
  }, { passive: true });
  updateScrollProgress();

  // Add stagger timing to existing reveal elements without changing their markup.
  const staggerGroups = [
    ".skills-grid .skill-card",
    ".projects-grid .project-card",
    ".experience-list .experience-item",
    ".highlights-grid .feature-card"
  ];
  staggerGroups.forEach((selector) => {
    doc.querySelectorAll(selector).forEach((item, index) => {
      item.style.setProperty("--reveal-delay", `${Math.min(index % 5, 4) * 85}ms`);
      item.classList.add("motion-card");
    });
  });

  // Scroll-aware active navigation state.
  const navLinks = [...doc.querySelectorAll('.primary-nav a[href^="#"]')];
  const observedSections = navLinks
    .map((link) => doc.querySelector(link.getAttribute("href")))
    .filter(Boolean);

  if ("IntersectionObserver" in window && observedSections.length) {
    const sectionObserver = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navLinks.forEach((link) => {
          if (link.getAttribute("href") === `#${entry.target.id}`) {
            link.setAttribute("aria-current", "location");
          } else {
            link.removeAttribute("aria-current");
          }
        });
      });
    }, { rootMargin: "-28% 0px -58% 0px", threshold: 0 });
    observedSections.forEach((section) => sectionObserver.observe(section));
  }

  // Mouse-following ambient light and gentle hero parallax are desktop-only.
  const hero = doc.querySelector(".hero-section");
  const heroVisual = doc.querySelector(".hero-visual");
  const profileFrame = doc.querySelector(".profile-frame");
  if (!reduceMotion.matches && !coarsePointer.matches && !isSmallScreen.matches) {
    let pointerFrame = 0;
    let pointerX = 0;
    let pointerY = 0;

    if (hero) {
      hero.addEventListener("pointermove", (event) => {
        const bounds = hero.getBoundingClientRect();
        pointerX = event.clientX - bounds.left;
        pointerY = event.clientY - bounds.top;
        if (pointerFrame) return;
        pointerFrame = window.requestAnimationFrame(() => {
          hero.style.setProperty("--pointer-x", `${pointerX}px`);
          hero.style.setProperty("--pointer-y", `${pointerY}px`);
          pointerFrame = 0;
        });
      }, { passive: true });
    }

    if (heroVisual && profileFrame) {
      heroVisual.addEventListener("pointermove", (event) => {
        const bounds = heroVisual.getBoundingClientRect();
        const x = (event.clientX - bounds.left) / bounds.width - 0.5;
        const y = (event.clientY - bounds.top) / bounds.height - 0.5;
        profileFrame.style.setProperty("--parallax-x", `${(x * 9).toFixed(2)}px`);
        profileFrame.style.setProperty("--parallax-y", `${(y * 9).toFixed(2)}px`);
      }, { passive: true });
      heroVisual.addEventListener("pointerleave", () => {
        profileFrame.style.setProperty("--parallax-x", "0px");
        profileFrame.style.setProperty("--parallax-y", "0px");
      });
    }

    // Lightweight pointer tilt for project and skill cards. No listeners on mobile.
    doc.querySelectorAll(".project-card, .skill-card, .feature-card").forEach((card) => {
      card.addEventListener("pointermove", (event) => {
        const bounds = card.getBoundingClientRect();
        const x = (event.clientX - bounds.left) / bounds.width;
        const y = (event.clientY - bounds.top) / bounds.height;
        const rotateY = (x - 0.5) * 7;
        const rotateX = (0.5 - y) * 6;
        card.style.setProperty("--tilt-x", `${rotateX.toFixed(2)}deg`);
        card.style.setProperty("--tilt-y", `${rotateY.toFixed(2)}deg`);
        card.classList.add("is-tilting");
      }, { passive: true });
      card.addEventListener("pointerleave", () => {
        card.classList.remove("is-tilting");
        card.style.removeProperty("--tilt-x");
        card.style.removeProperty("--tilt-y");
      });
    });
  }

  // Animated particle field. Canvas is decorative and automatically reduced
  // on small screens; it pauses when the tab is hidden or reduced motion is set.
  if (reduceMotion.matches) return;

  const canvas = doc.createElement("canvas");
  canvas.className = "immersive-particles";
  canvas.setAttribute("aria-hidden", "true");
  canvas.setAttribute("role", "presentation");
  doc.body.prepend(canvas);

  const context = canvas.getContext("2d", { alpha: true });
  if (!context) {
    canvas.remove();
    return;
  }

  let width = 0;
  let height = 0;
  let particles = [];
  let animationId = 0;
  let lastFrame = 0;
  const frameInterval = 1000 / 30;

  const createParticles = () => {
    const density = isSmallScreen.matches ? 0.000018 : 0.000035;
    const count = Math.min(isSmallScreen.matches ? 24 : 58, Math.max(12, Math.round(width * height * density)));
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      radius: Math.random() * 1.5 + 0.45,
      vx: (Math.random() - 0.5) * 0.22,
      vy: (Math.random() - 0.5) * 0.22,
      alpha: Math.random() * 0.42 + 0.12
    }));
  };

  const resizeCanvas = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    createParticles();
  };

  const draw = (timestamp) => {
    animationId = 0;
    if (document.hidden) return;
    if (timestamp - lastFrame < frameInterval) {
      animationId = window.requestAnimationFrame(draw);
      return;
    }
    lastFrame = timestamp;
    context.clearRect(0, 0, width, height);

    particles.forEach((particle, index) => {
      particle.x += particle.vx;
      particle.y += particle.vy;
      if (particle.x < -5) particle.x = width + 5;
      if (particle.x > width + 5) particle.x = -5;
      if (particle.y < -5) particle.y = height + 5;
      if (particle.y > height + 5) particle.y = -5;

      context.beginPath();
      context.arc(particle.x, particle.y, particle.radius, 0, Math.PI * 2);
      context.fillStyle = `rgba(102, 228, 223, ${particle.alpha})`;
      context.fill();

      // Connect only nearby particles to keep the canvas inexpensive.
      for (let next = index + 1; next < particles.length; next += 1) {
        const other = particles[next];
        const dx = particle.x - other.x;
        const dy = particle.y - other.y;
        const distance = Math.hypot(dx, dy);
        if (distance < 105) {
          context.beginPath();
          context.moveTo(particle.x, particle.y);
          context.lineTo(other.x, other.y);
          context.strokeStyle = `rgba(102, 228, 223, ${(1 - distance / 105) * 0.09})`;
          context.lineWidth = 0.65;
          context.stroke();
        }
      }
    });

    animationId = window.requestAnimationFrame(draw);
  };

  const startAnimation = () => {
    if (!animationId && !document.hidden && !reduceMotion.matches) {
      animationId = window.requestAnimationFrame(draw);
    }
  };
  const stopAnimation = () => {
    if (animationId) window.cancelAnimationFrame(animationId);
    animationId = 0;
  };

  resizeCanvas();
  startAnimation();
  window.addEventListener("resize", resizeCanvas, { passive: true });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stopAnimation();
    else startAnimation();
  });
  reduceMotion.addEventListener?.("change", (event) => {
    if (event.matches) {
      stopAnimation();
      canvas.remove();
    }
  });
})();
