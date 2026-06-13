/* ============================================================
   Vibe Canvas — Main Script
   - Static mood profile lookup table (fast, offline fallback)
   - Optional AI-powered mood generation for arbitrary words
   - Particle system animation loop with mood-driven behaviors
   ============================================================ */

// ------------------------------------------------------------
// CONFIG — set your LLM provider + API key here.
// Leave API_KEY empty to skip AI calls and use the static
// lookup table / hash-based fallback only.
// ------------------------------------------------------------
const CONFIG = {
  // "anthropic" | "openai" | "ollama" | "none"
  PROVIDER: "none",

  API_KEY: "", // <-- put your API key here (NOT recommended client-side for production)

  // Endpoint reference (for your own backend proxy, ideally):
  //   Anthropic : https://api.anthropic.com/v1/messages
  //               headers: { "x-api-key": API_KEY, "anthropic-version": "2023-06-01" }
  //               body: { model: "claude-sonnet-4-6", max_tokens: 300, messages: [...] }
  //
  //   OpenAI    : https://api.openai.com/v1/chat/completions
  //               headers: { "Authorization": `Bearer ${API_KEY}` }
  //               body: { model: "gpt-4o-mini", messages: [...] }
  //
  //   Ollama    : http://localhost:11434/api/chat (local, no key needed)
  //               body: { model: "llama3", messages: [...], stream: false }
  //
  // ⚠️ SECURITY NOTE: Never ship a real API key in client-side JS for a
  // public site. Route requests through your own backend/serverless
  // function that holds the key, and call that endpoint instead.
  ENDPOINT: "",
};

// Debug flag — set true to show FPS counter
const DEBUG = false;

// ------------------------------------------------------------
// STATIC MOOD PROFILES — fast, reliable, offline fallback
// ------------------------------------------------------------
const MOOD_PROFILES = {
  chaos: {
    colors: ["#ff1a1a", "#990000", "#1a0000", "#ff5500", "#330000"],
    particleCount: 180,
    speedRange: [2, 6],
    sizeRange: [2, 6],
    behavior: "collide",
    fadeAlpha: 0.12,
  },
  serenity: {
    colors: ["#9ad7ff", "#4f9fd4", "#1e3a5f", "#cfeeff", "#2c5f7c"],
    particleCount: 70,
    speedRange: [0.2, 0.6],
    sizeRange: [4, 14],
    behavior: "drift",
    fadeAlpha: 0.04,
  },
  joy: {
    colors: ["#ffd23f", "#ff9f1c", "#ffe66d", "#ff6b35", "#fff3b0"],
    particleCount: 100,
    speedRange: [2, 5],
    sizeRange: [3, 8],
    behavior: "pulse",
    fadeAlpha: 0.08,
  },
  melancholy: {
    colors: ["#6b7a8f", "#4a5568", "#2d3748", "#8895a7", "#3f4a5a"],
    particleCount: 90,
    speedRange: [1, 3],
    sizeRange: [1, 3],
    behavior: "fall",
    fadeAlpha: 0.05,
  },
  wonder: {
    colors: ["#b388ff", "#7c4dff", "#e0c3fc", "#5e35b1", "#d1a3ff"],
    particleCount: 120,
    speedRange: [0.5, 2],
    sizeRange: [2, 6],
    behavior: "swirl",
    fadeAlpha: 0.06,
  },
  anger: {
    colors: ["#ff0000", "#8b0000", "#000000", "#ff4500"],
    particleCount: 200,
    speedRange: [3, 7],
    sizeRange: [2, 5],
    behavior: "collide",
    fadeAlpha: 0.15,
  },
  love: {
    colors: ["#ff6b9d", "#ff8fab", "#ffc2d1", "#c9184a", "#ffb3c6"],
    particleCount: 90,
    speedRange: [0.5, 1.5],
    sizeRange: [3, 9],
    behavior: "pulse",
    fadeAlpha: 0.05,
  },
  fear: {
    colors: ["#2d2d2d", "#4a4a4a", "#1a1a2e", "#0f0f1a", "#3a3a52"],
    particleCount: 110,
    speedRange: [1, 4],
    sizeRange: [1, 4],
    behavior: "fall",
    fadeAlpha: 0.1,
  },
  hope: {
    colors: ["#ffe66d", "#caffbf", "#a0c4ff", "#fdffb6", "#bdb2ff"],
    particleCount: 80,
    speedRange: [0.3, 1],
    sizeRange: [3, 8],
    behavior: "swirl",
    fadeAlpha: 0.04,
  },
};

// ------------------------------------------------------------
// State
// ------------------------------------------------------------
const canvas = document.getElementById("vibe-canvas");
const ctx = canvas.getContext("2d");

const form = document.getElementById("vibe-form");
const input = document.getElementById("vibe-input");
const button = form.querySelector(".vibe-button");
const statusEl = document.getElementById("status");
const fpsEl = document.getElementById("fps-counter");
const titleEl = document.querySelector(".title");

let particles = [];
let currentProfile = MOOD_PROFILES.serenity; // default starting mood
let attractors = [{ x: 0, y: 0 }];
let canvasSize = { width: 0, height: 0 };

// FPS tracking
let lastFrameTime = performance.now();
let frameCount = 0;
let fps = 0;

// ------------------------------------------------------------
// Canvas setup / resize handling
// ------------------------------------------------------------
function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  canvasSize = { width: canvas.width, height: canvas.height };

  // Update canvasSize reference on all existing particles
  particles.forEach((p) => (p.canvasSize = canvasSize));

  // Clear to black on resize to avoid stretched artifacts
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
}

window.addEventListener("resize", resizeCanvas);
resizeCanvas();

if (DEBUG) {
  fpsEl.style.display = "block";
}

// ------------------------------------------------------------
// Particle system initialization
// ------------------------------------------------------------
function initParticles(profile) {
  particles = [];
  attractors = [
    {
      x: canvasSize.width / 2,
      y: canvasSize.height / 2,
      angle: 0,
    },
  ];

  for (let i = 0; i < profile.particleCount; i++) {
    const x = Math.random() * canvasSize.width;
    const y = Math.random() * canvasSize.height;
    particles.push(new Particle(x, y, profile, canvasSize));
  }
}

// ------------------------------------------------------------
// Collision resolution for "collide" behavior (chaos, anger)
// Uses a simple spatial grid to avoid O(n^2) blowup when
// particleCount is large.
// ------------------------------------------------------------
function resolveCollisions(particleList) {
  const cellSize = 40;
  const grid = new Map();

  // Bucket particles into grid cells
  particleList.forEach((p, idx) => {
    const cx = Math.floor(p.x / cellSize);
    const cy = Math.floor(p.y / cellSize);
    const key = `${cx},${cy}`;
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(idx);
  });

  // Check each particle against neighbors in adjacent cells
  particleList.forEach((p, idx) => {
    const cx = Math.floor(p.x / cellSize);
    const cy = Math.floor(p.y / cellSize);

    for (let dx = -1; dx <= 1; dx++) {
      for (let dy = -1; dy <= 1; dy++) {
        const key = `${cx + dx},${cy + dy}`;
        const bucket = grid.get(key);
        if (!bucket) continue;

        for (const otherIdx of bucket) {
          if (otherIdx <= idx) continue; // avoid double-checking pairs
          const other = particleList[otherIdx];

          const distX = other.x - p.x;
          const distY = other.y - p.y;
          const dist = Math.hypot(distX, distY);
          const minDist = p.size + other.size;

          if (dist > 0 && dist < minDist) {
            // --- Elastic collision response ---
            const nx = distX / dist;
            const ny = distY / dist;

            // Relative velocity along normal
            const relVx = p.vx - other.vx;
            const relVy = p.vy - other.vy;
            const relDot = relVx * nx + relVy * ny;

            if (relDot > 0) continue; // already separating

            const totalMass = p.mass + other.mass;
            const impulse = (2 * relDot) / totalMass;

            p.vx -= impulse * other.mass * nx;
            p.vy -= impulse * other.mass * ny;
            other.vx += impulse * p.mass * nx;
            other.vy += impulse * p.mass * ny;

            // Separate overlapping particles
            const overlap = (minDist - dist) / 2;
            p.x -= nx * overlap;
            p.y -= ny * overlap;
            other.x += nx * overlap;
            other.y += ny * overlap;
          }
        }
      }
    }
  });
}

// ------------------------------------------------------------
// Animation loop
// ------------------------------------------------------------
function animate() {
  requestAnimationFrame(animate);

  const now = performance.now();
  frameCount++;
  if (now - lastFrameTime >= 500) {
    fps = Math.round((frameCount * 1000) / (now - lastFrameTime));
    frameCount = 0;
    lastFrameTime = now;
    if (DEBUG) fpsEl.textContent = `${fps} FPS | ${particles.length} particles`;
  }

  // Trail effect: fill with low-alpha black instead of clearRect
  ctx.fillStyle = `rgba(0, 0, 0, ${currentProfile.fadeAlpha})`;
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Slowly move the attractor for "swirl" behaviors
  attractors[0].angle = (attractors[0].angle || 0) + 0.002;
  attractors[0].x = canvasSize.width / 2 + Math.cos(attractors[0].angle) * canvasSize.width * 0.15;
  attractors[0].y = canvasSize.height / 2 + Math.sin(attractors[0].angle) * canvasSize.height * 0.15;

  // Update + draw particles
  const newParticles = [];
  for (const p of particles) {
    const spawned = p.update(ctx, attractors);
    if (spawned.length) newParticles.push(...spawned);
    p.draw(ctx);
  }

  // Resolve collisions for chaotic moods
  if (currentProfile.behavior === "collide") {
    resolveCollisions(particles);
  }

  // Add newly spawned particles (sparkles, bursts)
  if (newParticles.length) {
    particles.push(...newParticles);
  }

  // Remove expired sparkle particles, cap total count
  particles = particles.filter((p) => !(p.isSparkle && p.life <= 0));
  const maxAllowed = currentProfile.particleCount + 60; // headroom for sparkles
  if (particles.length > maxAllowed) {
    particles.splice(0, particles.length - maxAllowed);
  }
}

// ------------------------------------------------------------
// Mood resolution: static lookup → AI → hashed fallback
// ------------------------------------------------------------

/**
 * Simple string hash (djb2) → used to seed deterministic
 * "random" fallback profiles so the same unknown word always
 * produces the same visual.
 */
function hashString(str) {
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = (hash * 33) ^ str.charCodeAt(i);
  }
  return Math.abs(hash);
}

/** Seeded pseudo-random number generator (mulberry32) */
function seededRandom(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generate a deterministic pseudo-random mood profile for an
 * unknown word, based on a hash of its characters.
 */
function generateHashedProfile(word) {
  const seed = hashString(word.toLowerCase());
  const rnd = seededRandom(seed);

  const behaviors = ["collide", "drift", "pulse", "fall", "swirl"];
  const behavior = behaviors[Math.floor(rnd() * behaviors.length)];

  // Generate a small palette of HSL colors based on the hash
  const baseHue = Math.floor(rnd() * 360);
  const colors = Array.from({ length: 4 }, (_, i) => {
    const hue = (baseHue + i * 35) % 360;
    const sat = 50 + rnd() * 40;
    const light = 35 + rnd() * 35;
    return `hsl(${hue}, ${sat.toFixed(0)}%, ${light.toFixed(0)}%)`;
  });

  return {
    colors,
    particleCount: Math.floor(60 + rnd() * 150),
    speedRange: [0.3 + rnd() * 1, 1 + rnd() * 5],
    sizeRange: [1 + rnd() * 3, 3 + rnd() * 8],
    behavior,
    fadeAlpha: 0.03 + rnd() * 0.12,
  };
}

/**
 * Attempt to get a mood profile from an LLM API for arbitrary
 * words/emotions. Falls back to static lookup or hashed profile
 * on any failure (no API key configured, network error, bad JSON).
 *
 * @param {string} word
 * @returns {Promise<object>} mood profile
 */
async function getMoodProfileFromAI(word) {
  const key = word.toLowerCase().trim();

  // 1. Exact match in static table — fastest, no API call needed
  if (MOOD_PROFILES[key]) {
    return MOOD_PROFILES[key];
  }

  // 2. If no provider configured, skip straight to hashed fallback
  if (CONFIG.PROVIDER === "none" || !CONFIG.ENDPOINT) {
    return generateHashedProfile(key);
  }

  // 3. Try the configured LLM API
  try {
    const systemPrompt = `You are a generative art mood designer. Given a word or emotion, respond ONLY with valid JSON (no markdown, no code fences, no explanation) in exactly this shape:
{
  "colors": ["#hex1", "#hex2", "#hex3", "#hex4"],
  "particleCount": 50-300,
  "speedRange": [min, max],
  "sizeRange": [min, max],
  "behavior": "collide" | "drift" | "pulse" | "swirl" | "fall",
  "fadeAlpha": 0.01-0.2
}`;

    const userPrompt = `Word/emotion: "${word}". Generate a generative art mood profile JSON that visually represents its energy, color psychology, and movement.`;

    let body;
    let headers = { "Content-Type": "application/json" };

    if (CONFIG.PROVIDER === "anthropic") {
      headers["x-api-key"] = CONFIG.API_KEY;
      headers["anthropic-version"] = "2023-06-01";
      body = {
        model: "claude-sonnet-4-6",
        max_tokens: 300,
        system: systemPrompt,
        messages: [{ role: "user", content: userPrompt }],
      };
    } else if (CONFIG.PROVIDER === "openai") {
      headers["Authorization"] = `Bearer ${CONFIG.API_KEY}`;
      body = {
        model: "gpt-4o-mini",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      };
    } else if (CONFIG.PROVIDER === "ollama") {
      body = {
        model: "llama3",
        stream: false,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
      };
    } else {
      return generateHashedProfile(key);
    }

    const response = await fetch(CONFIG.ENDPOINT, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    });

    if (!response.ok) throw new Error(`API error: ${response.status}`);

    const data = await response.json();

    // Extract text depending on provider response shape
    let text;
    if (CONFIG.PROVIDER === "anthropic") {
      text = data.content?.map((b) => b.text || "").join("") || "";
    } else if (CONFIG.PROVIDER === "openai") {
      text = data.choices?.[0]?.message?.content || "";
    } else if (CONFIG.PROVIDER === "ollama") {
      text = data.message?.content || "";
    }

    // Strip markdown code fences if present
    const cleaned = text.replace(/```json|```/g, "").trim();
    const profile = JSON.parse(cleaned);

    // Basic validation — fall back if shape is wrong
    if (
      !Array.isArray(profile.colors) ||
      !Array.isArray(profile.speedRange) ||
      !Array.isArray(profile.sizeRange) ||
      typeof profile.particleCount !== "number" ||
      typeof profile.behavior !== "string"
    ) {
      throw new Error("Invalid profile shape from AI");
    }

    profile.fadeAlpha = profile.fadeAlpha ?? 0.06;
    return profile;
  } catch (err) {
    console.warn("AI mood generation failed, using fallback:", err);
    return generateHashedProfile(key);
  }
}

// ------------------------------------------------------------
// Form handling
// ------------------------------------------------------------
form.addEventListener("submit", async (e) => {
  e.preventDefault();
  const word = input.value.trim();
  if (!word) return;

  button.disabled = true;
  statusEl.classList.remove("error");
  statusEl.textContent = "thinking...";
  titleEl.classList.remove("fade-pulse");

  try {
    const profile = await getMoodProfileFromAI(word);
    currentProfile = profile;
    initParticles(profile);

    statusEl.textContent = `vibe: "${word}"`;
    titleEl.textContent = capitalize(word);
    // Re-trigger fade animation
    void titleEl.offsetWidth;
    titleEl.classList.add("fade-pulse");
  } catch (err) {
    console.error(err);
    statusEl.classList.add("error");
    statusEl.textContent = "something went wrong — try another word";
  } finally {
    button.disabled = false;
  }
});

function capitalize(str) {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

// ------------------------------------------------------------
// Boot — start with default "serenity" vibe
// ------------------------------------------------------------
initParticles(currentProfile);
animate();
