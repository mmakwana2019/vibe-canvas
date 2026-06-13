/* ============================================================
   Vibe Canvas — Particle Class
   Each particle knows how to update itself based on the
   active mood profile's "behavior" type:
     - "collide"  (chaos)      → fast, elastic collisions, jitter
     - "drift"    (serenity)   → slow Perlin-like wander, breathing size
     - "pulse"    (joy)        → gravity + bounce + sparkles
     - "fall"     (melancholy) → gentle gravity + horizontal sway, respawn at top
     - "swirl"    (wonder etc) → orbit around a slowly moving attractor
   ============================================================ */

class Particle {
  /**
   * @param {number} x - initial x position
   * @param {number} y - initial y position
   * @param {object} profile - active mood profile (colors, speedRange, sizeRange, behavior, ...)
   * @param {object} canvasSize - { width, height }
   * @param {object} [opts] - optional overrides (used for sparkle/burst particles)
   */
  constructor(x, y, profile, canvasSize, opts = {}) {
    this.profile = profile;
    this.canvasSize = canvasSize;

    this.x = x;
    this.y = y;

    // Random initial velocity within the profile's speed range
    const [minSpeed, maxSpeed] = profile.speedRange;
    const speed = opts.speed ?? rand(minSpeed, maxSpeed);
    const angle = opts.angle ?? rand(0, Math.PI * 2);
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;

    // Size within profile's size range (with slight per-particle variance)
    const [minSize, maxSize] = profile.sizeRange;
    this.baseSize = opts.size ?? rand(minSize, maxSize);
    this.size = this.baseSize;

    // Mass derived from size — used for elastic collisions
    this.mass = this.baseSize * this.baseSize;

    // Color: pick from palette, optionally tweak hue slightly per particle
    this.color = opts.color ?? pickColorWithVariance(profile.colors);

    // Life management (for fade-out / respawn / sparkles)
    this.maxLife = opts.maxLife ?? rand(200, 500);
    this.life = this.maxLife;
    this.isSparkle = opts.isSparkle ?? false;

    // Per-particle phase offsets for organic motion (drift / breathing / swirl)
    this.noiseOffsetX = rand(0, 1000);
    this.noiseOffsetY = rand(0, 1000);
    this.angleOffset = rand(0, Math.PI * 2);
    this.breatheSpeed = rand(0.01, 0.04);

    // For "swirl" — orbit radius & angular speed
    this.orbitRadius = opts.orbitRadius ?? rand(20, Math.min(canvasSize.width, canvasSize.height) / 2.5);
    this.orbitAngle = opts.orbitAngle ?? rand(0, Math.PI * 2);
    this.orbitSpeed = opts.orbitSpeed ?? rand(0.002, 0.01) * (Math.random() < 0.5 ? 1 : -1);
  }

  /**
   * Update particle position/state based on profile.behavior.
   * @param {object} ctx - canvas 2D context (used for emitting sparkles)
   * @param {Array} attractors - list of {x, y} attractor points (used for "swirl")
   * @returns {Particle[]} any new particles spawned this frame (e.g. sparkles, burst fragments)
   */
  update(ctx, attractors = []) {
    const { width, height } = this.canvasSize;
    const spawned = [];

    switch (this.profile.behavior) {
      case "collide":
        this._updateCollide(width, height);
        break;
      case "drift":
        this._updateDrift(width, height);
        break;
      case "pulse":
        this._updatePulse(width, height, spawned);
        break;
      case "fall":
        this._updateFall(width, height);
        break;
      case "swirl":
        this._updateSwirl(width, height, attractors);
        break;
      default:
        this._updateDrift(width, height);
    }

    // Life decay (skip for behaviors that respawn via wrapping, unless sparkle)
    if (this.isSparkle) {
      this.life -= 4;
    } else {
      this.life -= 0.5;
      if (this.life <= 0) {
        this.life = this.maxLife;
      }
    }

    return spawned;
  }

  // ---------------------------------------------------------
  // CHAOS — high speed, jitter, wall bounce (collisions handled
  // separately at the system level for pairwise checks)
  // ---------------------------------------------------------
  _updateCollide(width, height) {
    // Add slight random jitter for "fury"
    this.vx += rand(-0.3, 0.3);
    this.vy += rand(-0.3, 0.3);

    // Clamp speed so chaos doesn't fly off into infinity
    const maxSpeed = this.profile.speedRange[1] * 1.5;
    const speed = Math.hypot(this.vx, this.vy);
    if (speed > maxSpeed) {
      this.vx = (this.vx / speed) * maxSpeed;
      this.vy = (this.vy / speed) * maxSpeed;
    }

    this.x += this.vx;
    this.y += this.vy;

    // Bounce off walls
    if (this.x - this.size < 0) {
      this.x = this.size;
      this.vx *= -1;
    } else if (this.x + this.size > width) {
      this.x = width - this.size;
      this.vx *= -1;
    }
    if (this.y - this.size < 0) {
      this.y = this.size;
      this.vy *= -1;
    } else if (this.y + this.size > height) {
      this.y = height - this.size;
      this.vy *= -1;
    }
  }

  // ---------------------------------------------------------
  // SERENITY — slow Perlin-like wander + breathing size
  // ---------------------------------------------------------
  _updateDrift(width, height) {
    this.noiseOffsetX += 0.003;
    this.noiseOffsetY += 0.003;

    // Smooth wandering using layered sine/cos (cheap Perlin-noise substitute)
    const wanderX = Math.sin(this.noiseOffsetX) * 0.3 + Math.cos(this.noiseOffsetX * 0.5) * 0.15;
    const wanderY = Math.cos(this.noiseOffsetY) * 0.3 + Math.sin(this.noiseOffsetY * 0.5) * 0.15;

    this.vx += wanderX * 0.05;
    this.vy += wanderY * 0.05;

    // Damping to keep velocity gentle
    this.vx *= 0.97;
    this.vy *= 0.97;

    this.x += this.vx;
    this.y += this.vy;

    // Soft wrap-around edges (no hard bounce — keeps serenity calm)
    if (this.x < -this.size) this.x = width + this.size;
    if (this.x > width + this.size) this.x = -this.size;
    if (this.y < -this.size) this.y = height + this.size;
    if (this.y > height + this.size) this.y = -this.size;

    // Breathing size oscillation
    const breathe = Math.sin(this.life * this.breatheSpeed) * 0.3 + 1;
    this.size = this.baseSize * breathe;
  }

  // ---------------------------------------------------------
  // JOY — gravity + bounce + occasional sparkle emission
  // ---------------------------------------------------------
  _updatePulse(width, height, spawned) {
    const gravity = 0.12;
    const bounciness = 0.78;

    this.vy += gravity;
    this.x += this.vx;
    this.y += this.vy;

    // Bounce off bottom
    if (this.y + this.size > height) {
      this.y = height - this.size;
      this.vy *= -bounciness;
      this.vx *= 0.95; // slight friction on bounce

      // Emit a sparkle burst on bounce
      if (!this.isSparkle && Math.random() < 0.6) {
        for (let i = 0; i < 3; i++) {
          spawned.push(
            new Particle(this.x, this.y, this.profile, this.canvasSize, {
              isSparkle: true,
              size: rand(1, 2.5),
              speed: rand(1, 3),
              color: "#fffbe0",
              maxLife: rand(15, 35),
            })
          );
        }
      }
    }

    // Bounce off side walls
    if (this.x - this.size < 0) {
      this.x = this.size;
      this.vx *= -bounciness;
    } else if (this.x + this.size > width) {
      this.x = width - this.size;
      this.vx *= -bounciness;
    }

    // Random small sparkle emission while airborne
    if (!this.isSparkle && Math.random() < 0.01) {
      spawned.push(
        new Particle(this.x, this.y, this.profile, this.canvasSize, {
          isSparkle: true,
          size: rand(1, 2),
          speed: rand(0.5, 1.5),
          color: "#fff8c4",
          maxLife: rand(15, 30),
        })
      );
    }
  }

  // ---------------------------------------------------------
  // MELANCHOLY — gentle gravity + horizontal sway, respawn at top
  // ---------------------------------------------------------
  _updateFall(width, height) {
    const gravity = 0.05;
    this.vy += gravity;
    this.vy = Math.min(this.vy, this.profile.speedRange[1]);

    this.angleOffset += 0.02;
    const sway = Math.sin(this.angleOffset) * 0.4;

    this.x += sway;
    this.y += this.vy;

    // Respawn at top with randomized x when falling off bottom
    if (this.y - this.size > height) {
      this.y = -this.size;
      this.x = rand(0, width);
      this.vy = rand(this.profile.speedRange[0], this.profile.speedRange[1] * 0.5);
    }

    // Gentle wrap on x
    if (this.x < -this.size) this.x = width + this.size;
    if (this.x > width + this.size) this.x = -this.size;
  }

  // ---------------------------------------------------------
  // SWIRL — orbit around a slowly moving attractor point
  // ---------------------------------------------------------
  _updateSwirl(width, height, attractors) {
    const center = attractors.length > 0
      ? attractors[0]
      : { x: width / 2, y: height / 2 };

    this.orbitAngle += this.orbitSpeed;

    // Slowly breathe the orbit radius for organic motion
    const radiusBreath = Math.sin(this.life * 0.01) * 10;
    const r = this.orbitRadius + radiusBreath;

    const targetX = center.x + Math.cos(this.orbitAngle) * r;
    const targetY = center.y + Math.sin(this.orbitAngle) * r;

    // Ease toward target position (creates a fluid, trailing swirl)
    this.x += (targetX - this.x) * 0.08;
    this.y += (targetY - this.y) * 0.08;
  }

  /**
   * Draw the particle on the canvas.
   * @param {CanvasRenderingContext2D} ctx
   */
  draw(ctx) {
    const alpha = this.isSparkle
      ? Math.max(this.life / this.maxLife, 0)
      : 1;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, Math.max(this.size, 0.1), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// ============================================================
// Helper functions
// ============================================================

/** Random float between min and max */
function rand(min, max) {
  return Math.random() * (max - min) + min;
}

/**
 * Pick a color from the palette and apply a slight per-particle
 * hue/lightness variation so particles aren't all identical.
 */
function pickColorWithVariance(palette) {
  const base = palette[Math.floor(Math.random() * palette.length)];
  return shiftColor(base, rand(-12, 12), rand(-8, 8));
}

/**
 * Shift a hex color's hue and lightness slightly.
 * @param {string} hex - e.g. "#ff0044"
 * @param {number} hueShift - degrees to shift hue
 * @param {number} lightShift - percentage points to shift lightness
 */
function shiftColor(hex, hueShift, lightShift) {
  const { h, s, l } = hexToHsl(hex);
  const newH = (h + hueShift + 360) % 360;
  const newL = Math.min(100, Math.max(0, l + lightShift));
  return hslToRgbString(newH, s, newL);
}

function hexToHsl(hex) {
  hex = hex.replace("#", "");
  if (hex.length === 3) {
    hex = hex.split("").map((c) => c + c).join("");
  }
  const r = parseInt(hex.substring(0, 2), 16) / 255;
  const g = parseInt(hex.substring(2, 4), 16) / 255;
  const b = parseInt(hex.substring(4, 6), 16) / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h, s;
  const l = (max + min) / 2;

  if (max === min) {
    h = s = 0;
  } else {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r: h = ((g - b) / d + (g < b ? 6 : 0)); break;
      case g: h = ((b - r) / d + 2); break;
      case b: h = ((r - g) / d + 4); break;
    }
    h *= 60;
  }

  return { h, s: s * 100, l: l * 100 };
}

function hslToRgbString(h, s, l) {
  return `hsl(${h.toFixed(1)}, ${s.toFixed(1)}%, ${l.toFixed(1)}%)`;
}
