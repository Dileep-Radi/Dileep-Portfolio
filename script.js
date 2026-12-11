// ===== Theme toggle (remembered between visits) =====
const root = document.documentElement;
const themeBtn = document.getElementById("theme-toggle");

function applyThemeIcon() {
  const isLight = root.classList.contains("light");
  themeBtn.innerHTML = isLight
    ? '<i class="fa-solid fa-moon" aria-hidden="true"></i>'
    : '<i class="fa-solid fa-sun" aria-hidden="true"></i>';
  themeBtn.setAttribute("aria-label", isLight ? "Switch to dark theme" : "Switch to light theme");
}

themeBtn.addEventListener("click", () => {
  root.classList.toggle("light");
  const isLight = root.classList.contains("light");
  try { localStorage.setItem("theme", isLight ? "light" : "dark"); } catch (e) {}
  applyThemeIcon();
  createParticles();
});
applyThemeIcon();

// ===== Mobile menu =====
const menuBtn = document.getElementById("menu-btn");
const navLinks = document.getElementById("navLinks");

function setMenu(open) {
  navLinks.classList.toggle("open", open);
  menuBtn.setAttribute("aria-expanded", String(open));
  menuBtn.setAttribute("aria-label", open ? "Close menu" : "Open menu");
  menuBtn.innerHTML = open
    ? '<i class="fa-solid fa-xmark" aria-hidden="true"></i>'
    : '<i class="fa-solid fa-bars" aria-hidden="true"></i>';
}

menuBtn.addEventListener("click", () => setMenu(!navLinks.classList.contains("open")));
navLinks.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => setMenu(false)));
document.addEventListener("keydown", (e) => { if (e.key === "Escape") setMenu(false); });
document.addEventListener("click", (e) => {
  if (!navLinks.contains(e.target) && !menuBtn.contains(e.target)) setMenu(false);
});

// ===== Highlight the nav link for the section in view =====
const sections = document.querySelectorAll("main section[id]");
const linkFor = (id) => navLinks.querySelector(`a[href="#${id}"]`);

if ("IntersectionObserver" in window) {
  const navObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        const link = linkFor(entry.target.id);
        if (link && entry.isIntersecting) {
          navLinks.querySelectorAll("a").forEach((a) => a.classList.remove("active"));
          link.classList.add("active");
        }
      });
    },
    { rootMargin: "-45% 0px -50% 0px" }
  );
  sections.forEach((s) => navObserver.observe(s));

  // ===== Reveal cards and sections on scroll =====
  const revealEls = document.querySelectorAll(".section-title, .about-body, .card, .contact-form");
  const revealObserver = new IntersectionObserver(
    (entries, obs) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add("visible");
          obs.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );
  revealEls.forEach((el) => {
    el.classList.add("reveal");
    revealObserver.observe(el);
  });
}

// ===== Footer year =====
document.getElementById("year").textContent = new Date().getFullYear();

// ===== Contact form → Google Sheets (Apps Script web app) =====
// If you redeploy the Apps Script as a NEW deployment, paste the new /exec URL here.
const scriptURL =
  "https://script.google.com/macros/s/AKfycbzVhQAKXdaXPm4zGU5-C9kdQfR-ZD05y2autZJ6zoghM0u-SRqSFp9ie1zKnaCI8GNVSg/exec";
const FALLBACK_EMAIL = "radidileep3@gmail.com";

const form = document.getElementById("contactForm");
const statusEl = document.getElementById("formStatus");
const submitBtn = document.getElementById("submitBtn");
const submitLabel = submitBtn.querySelector("span");

function setStatus(message, type, withEmailLink = false) {
  statusEl.textContent = message;
  statusEl.className = "form-status" + (type ? " " + type : "");
  if (withEmailLink) {
    const link = document.createElement("a");
    link.href = `mailto:${FALLBACK_EMAIL}`;
    link.textContent = FALLBACK_EMAIL;
    statusEl.append(" ", link, ".");
  }
}

function validate() {
  let firstInvalid = null;
  ["name", "email", "message"].forEach((id) => {
    const field = document.getElementById(id);
    field.value = field.value.trim();
    const ok = field.checkValidity();
    field.setAttribute("aria-invalid", String(!ok));
    if (!ok && !firstInvalid) firstInvalid = field;
  });
  if (firstInvalid) {
    firstInvalid.focus();
    setStatus(
      firstInvalid.id === "email" ? "Please enter a valid email address." : "Please fill in all fields.",
      "error"
    );
    return false;
  }
  return true;
}

form.addEventListener("submit", async (e) => {
  e.preventDefault();
  if (!validate()) return;

  // Bots usually fill the hidden field; pretend success and drop it.
  if (form.website.value) {
    form.reset();
    setStatus("Thanks! Your message has been sent.", "success");
    return;
  }

  submitBtn.disabled = true;
  submitLabel.textContent = "Sending…";
  setStatus("", "");

  try {
    // Sent as FormData, the format your Apps Script reads through e.parameter
    const res = await fetch(scriptURL, { method: "POST", body: new FormData(form) });
    const text = await res.text();
    let data = null;
    try { data = JSON.parse(text); } catch (err) { /* reply wasn't JSON */ }

    // Only fail if the request failed or your script itself reports an error
    if (!res.ok || (data && data.result === "error")) {
      console.error("Google Sheets reply:", res.status, text.slice(0, 500));
      throw new Error((data && JSON.stringify(data.error)) || `Status ${res.status}`);
    }

    form.reset();
    form.querySelectorAll("[aria-invalid]").forEach((f) => f.removeAttribute("aria-invalid"));
    setStatus("Thanks! Your message has been sent. I'll reply soon.", "success");
  } catch (err) {
    console.error("Contact form error:", err);
    setStatus("Sorry, the message couldn't be sent. Please email me at", "error", true);
  } finally {
    submitBtn.disabled = false;
    submitLabel.textContent = "Send Message";
  }
});

// ===== Background animation =====
// Dark theme: twinkling stars with occasional shooting stars.
// Light theme: layered ocean waves rolling along the bottom of the screen.
const canvas = document.getElementById("bg-animation");
const ctx = canvas.getContext("2d");
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const DARK_BG = "#080c1c";
const LIGHT_BG = "#f5f8ff";
const STAR_TINTS = [[96, 165, 250], [129, 140, 248], [56, 189, 248]]; // blue, indigo, sky blue
const WAVE_COLORS = [[14, 165, 233], [37, 99, 235], [79, 70, 229]];   // back to front

let width = 0;
let height = 0;
let stars = [];
let shootingStars = [];

const rand = (min, max) => min + Math.random() * (max - min);
const isLight = () => root.classList.contains("light");

function resizeCanvas() {
  const dpr = window.devicePixelRatio || 1;
  width = window.innerWidth;
  height = window.innerHeight;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

// Kept under this name because the theme toggle calls it
function createParticles() {
  stars = [];
  shootingStars = [];
  if (!isLight()) {
    // Fewer stars on small screens keeps phones smooth
    const count = Math.min(160, Math.round((width * height) / 9000));
    for (let i = 0; i < count; i++) {
      const tinted = Math.random() < 0.3;
      stars.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: rand(0.3, 1.5),
        alpha: Math.random(),
        twinkle: rand(0.005, 0.02),
        drift: rand(-0.05, 0.05),
        color: tinted ? STAR_TINTS[i % STAR_TINTS.length] : [226, 232, 240],
      });
    }
  }
  if (reduceMotion) drawFrame(0, false);
}

function drawStars(move) {
  ctx.fillStyle = DARK_BG;
  ctx.fillRect(0, 0, width, height);

  // Faint blue glow in the top-right corner
  const glow = ctx.createRadialGradient(width * 0.85, height * 0.1, 0, width * 0.85, height * 0.1, Math.max(width, height) * 0.55);
  glow.addColorStop(0, "rgba(96, 165, 250, 0.10)");
  glow.addColorStop(1, "rgba(96, 165, 250, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  for (const s of stars) {
    if (move) {
      s.alpha = Math.max(0.15, Math.min(1, s.alpha + s.twinkle * (Math.random() > 0.5 ? 1 : -1)));
      s.x = (s.x + s.drift + width) % width;
    }
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(${s.color[0]}, ${s.color[1]}, ${s.color[2]}, ${s.alpha})`;
    ctx.fill();
  }

  if (!move) return;

  // A new shooting star now and then, never more than two at once
  if (Math.random() < 0.006 && shootingStars.length < 2) {
    shootingStars.push({
      x: rand(width * 0.3, width * 1.1),
      y: rand(-20, height * 0.35),
      len: rand(100, 170),
      speed: rand(6, 9),
      life: 1,
      color: STAR_TINTS[Math.floor(Math.random() * STAR_TINTS.length)],
    });
  }
  shootingStars = shootingStars.filter((m) => m.life > 0);

  for (const m of shootingStars) {
    m.x -= m.speed;
    m.y += m.speed * 0.5;
    m.life -= 0.012;
    const [r, g, b] = m.color;
    const tail = ctx.createLinearGradient(m.x, m.y, m.x + m.len, m.y - m.len * 0.5);
    tail.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${m.life * 0.85})`);
    tail.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.strokeStyle = tail;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(m.x, m.y);
    ctx.lineTo(m.x + m.len, m.y - m.len * 0.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(m.x, m.y, 1.7, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(219, 234, 254, ${m.life})`;
    ctx.fill();
  }
}

function drawWaves(t) {
  ctx.fillStyle = LIGHT_BG;
  ctx.fillRect(0, 0, width, height);

  // Three see-through layers; each moves at its own pace
  const base = height * 0.78;
  const amp = Math.min(22, height * 0.025);
  WAVE_COLORS.forEach((c, i) => {
    ctx.beginPath();
    ctx.moveTo(0, height);
    for (let x = 0; x <= width + 8; x += 8) {
      const y =
        base + i * (height * 0.045) +
        Math.sin(x * 0.006 + t / (2200 + i * 700) + i * 1.3) * amp +
        Math.sin(x * 0.0025 - t / 3600 + i) * amp * 0.8;
      ctx.lineTo(x, y);
    }
    ctx.lineTo(width, height);
    ctx.closePath();
    ctx.fillStyle = `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${0.07 + i * 0.035})`;
    ctx.fill();
  });
}

function drawFrame(t, move = true) {
  if (isLight()) drawWaves(t);
  else drawStars(move);
}

function animate(t) {
  if (!document.hidden) drawFrame(t || 0, true);
  requestAnimationFrame(animate);
}

let resizeTimer;
window.addEventListener("resize", () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    resizeCanvas();
    createParticles();
  }, 150);
});

resizeCanvas();
createParticles();
if (!reduceMotion) requestAnimationFrame(animate);
