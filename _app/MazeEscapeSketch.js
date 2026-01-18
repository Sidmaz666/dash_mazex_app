// MazeEscapeSketch.js
// MazeEscapeSketch.js
// This file contains your p sketch converted to instance mode.
// (All functions and globals use the "p" parameter.)

function localCommentary(playerDetails) {
  const level = playerDetails?.level ?? 1;
  const totalSteps = playerDetails?.totalSteps ?? 0;
  const timeTaken = playerDetails?.timeTaken ?? 0;
  const allowedTime = playerDetails?.allowedTime ?? 0;

  const timeRatio = allowedTime > 0 ? timeTaken / allowedTime : 1;
  const fast = timeRatio < 0.65;
  const clutch = timeRatio >= 0.9 && timeRatio <= 1.05;

  const openers = ["Brutal:", "Curious:", "Legend:", "Oof:", "Wild:", "Neat:"];
  const opener = openers[Math.floor(Math.random() * openers.length)];

  // 1% rare praise
  if (Math.random() < 0.01) {
    return `${opener} Surprisingly, you managed to finish. Don’t let it go to your head.`;
  }

  if (fast && totalSteps < 60) {
    return `${opener} Level ${level} done fast and clean. Irritatingly competent.`;
  }
  if (clutch) {
    return `${opener} You cut that time limit real close—drama doesn’t count as skill.`;
  }
  if (totalSteps > 140) {
    return `${opener} That route was… ambitious. Mostly in the wrong direction.`;
  }
  return `${opener} You survived. Not gracefully, but survival is technically something.`;
}

async function getCommentary(playerDetails) {
  return localCommentary(playerDetails);
}

const sketch = (p) => {
  // ───────────────────────────────
  // Lucide SVG Icons (inline, offline-friendly)
  // ───────────────────────────────
  const ICONS = {
    spiral: `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 12a2 2 0 1 0 2-2"/><path d="M12 6a6 6 0 1 0 6 6"/><path d="M12 2a10 10 0 1 0 10 10"/></svg>`,
    pause: `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>`,
    x: `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>`,
    volume2: `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4Z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`,
    volumeX: `<svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5 6 9H2v6h4l5 4Z"/><path d="m22 9-6 6"/><path d="m16 9 6 6"/></svg>`,
    sparkles: `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.5 2 11 6l4 1.5L11 9l-1.5 4L8 9 4 7.5 8 6Z"/><path d="M17.5 10 18 12l2 0.5-2 0.5-0.5 2-0.5-2-2-0.5 2-0.5Z"/><path d="M14 13.5 15 16l2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1Z"/></svg>`,
    skull: `<svg xmlns="http://www.w3.org/2000/svg" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a8 8 0 0 0-8 8v3a3 3 0 0 0 3 3h1v4h8v-4h1a3 3 0 0 0 3-3v-3a8 8 0 0 0-8-8Z"/><path d="M9 12h.01"/><path d="M15 12h.01"/></svg>`,
  };

  function iconHtml(svg) {
    // Ensure icons inherit color and align well in buttons/divs.
    return `<span style="display:inline-flex;align-items:center;justify-content:center;color:white;">${svg}</span>`;
  }

  // ───────────────────────────────
  // Palette + Contrast (offline-friendly)
  // ───────────────────────────────
  let palette = null;
  let environmentType = null; // "water" | "grass" | "hay" | "stone" | "sand" | "ice" | "lava" | "void"

  // ───────────────────────────────
  // Performance: cached background + walls layers
  // ───────────────────────────────
  let bgLayer = null;
  let wallLayer = null;
  let lastLayerKey = "";
  let fatalDrawError = null;

  // Small deterministic RNG for per-cell "texture persona"
  function mulberry32(seed) {
    let t = seed >>> 0;
    return function () {
      t += 0x6d2b79f5;
      let x = Math.imul(t ^ (t >>> 15), 1 | t);
      x ^= x + Math.imul(x ^ (x >>> 7), 61 | x);
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }

  function cellSeed(i, j) {
    // stable per cell + per level + per environment
    let h = (i * 73856093) ^ (j * 19349663) ^ (level * 83492791);
    h ^= (String(environmentType || "env").length * 2654435761) | 0;
    return h >>> 0;
  }

  function rebuildStaticLayers() {
    if (!grid || grid.length === 0) return;
    if (p.width < 2 || p.height < 2) return;

    const key = `${p.width}x${p.height}|lvl:${level}|env:${environmentType}|c:${cols}x${rows}|pal:${Math.floor(
      p.red(bgColor || 0)
    )},${Math.floor(p.green(bgColor || 0))},${Math.floor(p.blue(bgColor || 0))}`;

    if (key === lastLayerKey && bgLayer && wallLayer) return;
    lastLayerKey = key;

    bgLayer = p.createGraphics(p.width, p.height);
    wallLayer = p.createGraphics(p.width, p.height);

    // Background layer (textures) - static per level
    bgLayer.noStroke();
    const c1 = palette?.bg1 ?? p.color(10, 10, 10);
    const c2 = palette?.bg2 ?? p.color(20, 20, 20);

    for (let cell of grid) {
      const x = cell.i * cellWidth;
      const y = cell.j * cellHeight;

      // stable base blend per cell
      const n = p.noise(cell.i * 0.18, cell.j * 0.18, 0.1);
      const baseR = p.lerp(p.red(c1), p.red(c2), n);
      const baseG = p.lerp(p.green(c1), p.green(c2), n);
      const baseB = p.lerp(p.blue(c1), p.blue(c2), n);

      const rnd = mulberry32(cellSeed(cell.i, cell.j));
      const persona = Math.floor(rnd() * 4); // 0..3 persona variant per cell

      // Base fill
      bgLayer.fill(baseR, baseG, baseB, 255);
      bgLayer.rect(x, y, cellWidth, cellHeight);

      // Environment persona details (fixed small work, no big nested loops)
      if (environmentType === "water") {
        bgLayer.fill(baseR * 0.6, baseG * 0.75, baseB * 1.25, 50 + persona * 6);
        bgLayer.rect(x, y, cellWidth, cellHeight);
        bgLayer.stroke(baseR * 0.9, baseG * 0.95, baseB * 1.35, 45);
        bgLayer.strokeWeight(1.2);
        for (let k = 0; k < 2 + persona; k++) {
          const yy = y + rnd() * cellHeight;
          const off = (rnd() - 0.5) * 6;
          bgLayer.line(x + off, yy, x + cellWidth + off, yy);
        }
        bgLayer.noStroke();
      } else if (environmentType === "grass") {
        bgLayer.fill(baseR * 0.65, baseG * 1.15, baseB * 0.55, 105 + persona * 10);
        bgLayer.rect(x, y, cellWidth, cellHeight);
        bgLayer.stroke(baseR * 0.45, baseG * 1.25, baseB * 0.35, 85);
        bgLayer.strokeWeight(1);
        const blades = Math.max(4, Math.floor(cellWidth / 7));
        for (let k = 0; k < blades; k++) {
          const gx = x + 2 + rnd() * (cellWidth - 4);
          const h = 3 + rnd() * (5 + persona * 1.5);
          const sway = (rnd() - 0.5) * (3 + persona);
          bgLayer.line(gx, y + cellHeight, gx + sway, y + cellHeight - h);
        }
        bgLayer.noStroke();
      } else if (environmentType === "hay") {
        bgLayer.fill(baseR * 1.15, baseG * 0.95, baseB * 0.55, 105 + persona * 8);
        bgLayer.rect(x, y, cellWidth, cellHeight);
        bgLayer.stroke(baseR * 1.25, baseG * 0.95, baseB * 0.45, 65);
        bgLayer.strokeWeight(1);
        for (let k = 0; k < 2 + persona; k++) {
          const yy = y + rnd() * cellHeight;
          bgLayer.line(x, yy, x + cellWidth, yy + (rnd() - 0.5) * 3);
        }
        bgLayer.noStroke();
      } else if (environmentType === "stone") {
        bgLayer.fill(baseR * 0.85, baseG * 0.85, baseB * 0.9, 80 + persona * 10);
        bgLayer.rect(x, y, cellWidth, cellHeight);
        bgLayer.stroke(baseR * 0.55, baseG * 0.55, baseB * 0.65, 55);
        bgLayer.strokeWeight(1);
        for (let k = 0; k < 4 + persona; k++) {
          bgLayer.point(x + rnd() * cellWidth, y + rnd() * cellHeight);
        }
        bgLayer.noStroke();
      } else if (environmentType === "sand") {
        bgLayer.fill(baseR * 1.2, baseG * 1.05, baseB * 0.75, 95 + persona * 10);
        bgLayer.rect(x, y, cellWidth, cellHeight);
        bgLayer.stroke(baseR * 1.1, baseG * 1.0, baseB * 0.65, 70);
        bgLayer.strokeWeight(1);
        for (let k = 0; k < 8 + persona * 2; k++) {
          bgLayer.point(x + rnd() * cellWidth, y + rnd() * cellHeight);
        }
        bgLayer.noStroke();
      } else if (environmentType === "ice") {
        bgLayer.fill(baseR * 0.7, baseG * 0.9, baseB * 1.15, 80 + persona * 10);
        bgLayer.rect(x, y, cellWidth, cellHeight);
        bgLayer.stroke(baseR * 0.9, baseG * 0.95, baseB * 1.25, 75);
        bgLayer.strokeWeight(1);
        bgLayer.line(
          x + rnd() * cellWidth,
          y,
          x + rnd() * cellWidth,
          y + cellHeight
        );
        bgLayer.noStroke();
      } else if (environmentType === "lava") {
        bgLayer.fill(baseR * 1.35, baseG * 0.45, baseB * 0.2, 80 + persona * 12);
        bgLayer.rect(x, y, cellWidth, cellHeight);
        bgLayer.fill(255, 120, 30, 50);
        bgLayer.circle(
          x + rnd() * cellWidth,
          y + rnd() * cellHeight,
          2 + rnd() * (4 + persona * 2)
        );
      } else {
        bgLayer.fill(baseR * 0.55, baseG * 0.55, baseB * 0.55, 95 + persona * 10);
        bgLayer.rect(x, y, cellWidth, cellHeight);
        bgLayer.stroke(255, 255, 255, 80);
        bgLayer.strokeWeight(1);
        if (rnd() > 0.72) bgLayer.point(x + rnd() * cellWidth, y + rnd() * cellHeight);
        bgLayer.noStroke();
      }
    }

    // Walls layer - static per level
    wallLayer.stroke(gridBorderColor || 255);
    wallLayer.strokeWeight(5);
    for (let cell of grid) {
      const x = cell.i * cellWidth;
      const y = cell.j * cellHeight;
      if (cell.walls[0]) wallLayer.line(x, y, x + cellWidth, y);
      if (cell.walls[1])
        wallLayer.line(x + cellWidth, y, x + cellWidth, y + cellHeight);
      if (cell.walls[2])
        wallLayer.line(x + cellWidth, y + cellHeight, x, y + cellHeight);
      if (cell.walls[3]) wallLayer.line(x, y + cellHeight, x, y);
    }
    // Frame
    wallLayer.strokeWeight(4);
    wallLayer.noFill();
    wallLayer.rect(0, 0, p.width, p.height);
    wallLayer.strokeWeight(1);
  }

  function drawEnvironmentFX() {
    // Lightweight animated overlay (no per-cell loops)
    const tt = p.millis() * 0.002;

    if (environmentType === "water") {
      p.noFill();
      p.stroke(255, 255, 255, 12);
      p.strokeWeight(2);
      for (let y = 0; y < p.height; y += 24) {
        const off = Math.sin(y * 0.06 + tt) * 10;
        p.line(off, y, p.width + off, y);
      }
      p.strokeWeight(1);
    } else if (environmentType === "lava") {
      p.noStroke();
      p.fill(255, 120, 30, 16);
      const glow = 0.5 + 0.5 * Math.sin(tt);
      p.rect(0, 0, p.width, p.height * 0.12 * glow);
    } else if (environmentType === "void") {
      p.noStroke();
      p.fill(255, 255, 255, 10);
      for (let i = 0; i < 10; i++) {
        p.circle(
          p.noise(i, tt) * p.width,
          p.noise(i + 10, tt) * p.height,
          1.2
        );
      }
    }
  }

  function luminanceFromColor(c) {
    return (
      0.2126 * p.red(c) + 0.7152 * p.green(c) + 0.0722 * p.blue(c)
    );
  }

  function ensureContrast(fg, bg, minDelta = 120) {
    const lf = luminanceFromColor(fg);
    const lb = luminanceFromColor(bg);
    if (Math.abs(lf - lb) >= minDelta) return fg;

    // Push fg brighter or darker depending on bg.
    const brighten = lb < 120;
    const amt = brighten ? 80 : -80;
    return p.color(
      p.constrain(p.red(fg) + amt, 0, 255),
      p.constrain(p.green(fg) + amt, 0, 255),
      p.constrain(p.blue(fg) + amt, 0, 255)
    );
  }

  function makeNeonColor(h, s, b) {
    p.colorMode(p.HSB);
    const c = p.color(h, s, b);
    p.colorMode(p.RGB);
    return c;
  }

  function buildPalette() {
    // Dark sci‑fi background + neon accents
    const hue = p.random(0, 360);

    const bg1 = makeNeonColor(hue, 35, 10);
    const bg2 = makeNeonColor((hue + 35) % 360, 45, 18);
    const grid = makeNeonColor((hue + 25) % 360, 65, 35);

    let ball = makeNeonColor((hue + 180) % 360, 85, 92);
    let obstacle = makeNeonColor((hue + 110) % 360, 90, 95);

    // Ensure strong contrast vs the darker background base
    ball = ensureContrast(ball, bg1, 130);
    obstacle = ensureContrast(obstacle, bg1, 140);

    return { bg1, bg2, grid, ball, obstacle };
  }

  // ───────────────────────────────
  // Ball Trail System
  // ───────────────────────────────
  let ballTrail = []; // Array of { x, y, time, alpha }
  const TRAIL_LENGTH = 35; // How many trail points to keep
  const TRAIL_FADE_TIME = 1200; // ms for trail to fade out

  // ───────────────────────────────
  // 2D → 3D Ball Shading (offline-friendly)
  // ───────────────────────────────
  let ballMaterial = null;

  function randomBallMaterial() {
    const presets = [
      { name: "plastic", base: [70, 150, 255], spec: 0.55, rough: 0.55, rim: 0.20 },
      { name: "metal", base: [180, 190, 210], spec: 0.90, rough: 0.25, rim: 0.35 },
      { name: "rubber", base: [60, 60, 70], spec: 0.25, rough: 0.85, rim: 0.15 },
      { name: "neon", base: [70, 255, 160], spec: 0.80, rough: 0.35, rim: 0.50 },
    ];
    const pset = presets[Math.floor(p.random(presets.length))];

    // Randomize base a bit
    const jitter = () => Math.floor(p.random(-25, 25));
    const baseFromPalette = palette?.ball ?? p.color(pset.base[0], pset.base[1], pset.base[2]);
    const base = [
      p.constrain(p.red(baseFromPalette) + jitter(), 0, 255),
      p.constrain(p.green(baseFromPalette) + jitter(), 0, 255),
      p.constrain(p.blue(baseFromPalette) + jitter(), 0, 255),
    ];

    // Light direction
    const lx = p.random(-1, 1);
    const ly = p.random(-1, 1);

    return {
      ...pset,
      base,
      light: { x: lx, y: ly },
      seed: p.random(0, 9999),
      textureMode: p.random() < 0.5 ? "noise" : "stripes",
    };
  }

  function drawBall3D(x, y, r) {
    if (!ballMaterial) ballMaterial = randomBallMaterial();

    const ctx = p.drawingContext;

    // Shadow
    p.noStroke();
    p.fill(0, 0, 0, 90);
    p.ellipse(x + r * 0.25, y + r * 0.55, r * 1.55, r * 0.75);

    // Base sphere gradient (fake lighting)
    const lx = ballMaterial.light.x;
    const ly = ballMaterial.light.y;

    const gx = x - lx * r * 0.45;
    const gy = y - ly * r * 0.45;

    const grad = ctx.createRadialGradient(gx, gy, r * 0.15, x, y, r);
    const [br, bg, bb] = ballMaterial.base;

    // Bright → mid → dark
    grad.addColorStop(
      0.0,
      `rgba(${Math.min(255, br + 60)}, ${Math.min(255, bg + 60)}, ${Math.min(
        255,
        bb + 60
      )}, 1)`
    );
    grad.addColorStop(0.55, `rgba(${br}, ${bg}, ${bb}, 1)`);
    grad.addColorStop(
      1.0,
      `rgba(${Math.max(0, br - 70)}, ${Math.max(0, bg - 70)}, ${Math.max(
        0,
        bb - 70
      )}, 1)`
    );

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    // Procedural texture overlay (subtle)
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();

    if (ballMaterial.textureMode === "noise") {
      p.noiseSeed(Math.floor(ballMaterial.seed));
      p.noStroke();
      for (let i = 0; i < 120; i++) {
        const a = p.random(Math.PI * 2);
        const rr = p.random(r);
        const tx = x + Math.cos(a) * rr;
        const ty = y + Math.sin(a) * rr;
        const n = p.noise(tx * 0.02, ty * 0.02);
        p.fill(255, 255, 255, 10 + n * 22);
        p.circle(tx, ty, 1.2);
      }
    } else {
      p.noFill();
      p.stroke(255, 255, 255, 18);
      p.strokeWeight(2);
      for (let t = -r; t <= r; t += 7) {
        p.line(x - r, y + t, x + r, y + t);
      }
    }

    ctx.restore();

    // Specular highlight
    p.noStroke();
    p.fill(255, 255, 255, 180 * ballMaterial.spec);
    p.ellipse(x - lx * r * 0.30, y - ly * r * 0.30, r * 0.55, r * 0.38);

    // Rim light
    p.noFill();
    p.stroke(255, 255, 255, 140 * ballMaterial.rim);
    p.strokeWeight(3);
    p.ellipse(x, y, r * 1.92, r * 1.92);
  }

  // ───────────────────────────────
  // Grid Background (offline-friendly: no external assets)
  // ───────────────────────────────
  // (Previously loaded texture images from ./assets/images/*.png. Those assets are not
  // required for the offline Expo build, so we render a simple cell background instead.)

  // ───────────────────────────────
  // Minimal Vector Helpers (avoid p5’s vector helpers)
  // ───────────────────────────────
  function createVec(x, y) {
    return { x: x, y: y };
  }

  function vecSub(v1, v2) {
    return { x: v1.x - v2.x, y: v1.y - v2.y };
  }

  // ───────────────────────────────
  // Audio Helpers (offline-friendly placeholder)
  // ───────────────────────────────
  let audioEnabled = true;
  const THROTTLE_INTERVAL = 120; // ms
  const lastSoundTimes = {};

  function postToNative(payload) {
    try {
      if (window?.ReactNativeWebView?.postMessage) {
        window.ReactNativeWebView.postMessage(JSON.stringify(payload));
      }
    } catch {}
  }

  function playSound(soundId) {
    if (!audioEnabled) return;

    // Throttle repeated bounces, etc.
    const now = Date.now();
    if (lastSoundTimes[soundId] && now - lastSoundTimes[soundId] < THROTTLE_INTERVAL) {
      return;
    }
    lastSoundTimes[soundId] = now;

    // Native: let Expo play sound via expo-av
    postToNative({ type: "sound", id: soundId });
  }

  // Global array to keep track of all audio toggle buttons
  let audioToggleButtons = [];
  function updateAudioToggleButtons() {
    for (let btn of audioToggleButtons) {
      btn.html(audioEnabled ? iconHtml(ICONS.volume2) : iconHtml(ICONS.volumeX));
    }
  }

  function createAudioToggleButton() {
    let btn = p.createButton("");
    btn.html(audioEnabled ? iconHtml(ICONS.volume2) : iconHtml(ICONS.volumeX));
    btn.elt.className = "audio-toggle-button";
    // Add consistent top spacing of 30px.
    btn.style("margin-top", "30px");

    // On mobile, both mousePressed + touchend can fire. Guard to avoid double-toggle.
    let fired = false;
    const toggle = (e) => {
      try {
        e?.stopPropagation?.();
        e?.preventDefault?.();
      } catch {}

      if (fired) return;
      fired = true;

      audioEnabled = !audioEnabled;
      postToNative({ type: "audioEnabled", enabled: audioEnabled });
      updateAudioToggleButtons();

      setTimeout(() => {
        fired = false;
      }, 250);
    };

    btn.mousePressed(toggle);
    btn.elt.addEventListener("touchend", toggle, { passive: false });

    // Add this button to the global array for later updates.
    audioToggleButtons.push(btn);
    return btn;
  }

  // ───────────────────────────────
  // GLOBAL VARIABLES & GAME STATE
  // ───────────────────────────────
  let cellWidth, cellHeight; // Each cell’s dimensions.
  let cols, rows; // Number of columns and rows.
  let grid = []; // Array of Cell objects.
  let stack = []; // For maze generation.
  let wallSegments = []; // Array of wall segments for collision.

  let solutionPath = []; // (For reference) BFS solution path.
  let goalCell; // The goal cell (farthest reachable from spawn).
  let spawnCell; // The safe cell where the ball spawns.

  let level = 1; // Current level.
  let allowedTime = 0; // Allowed time (seconds) for this level.
  let levelStartTime = 0; // millis() when level starts.
  // gameState values: "menu", "info", "playing", "paused", "levelComplete", "gameover"
  let gameState = "menu";

  let playerPos; // Our custom vector (object with x and y).
  let ballVel; // Our custom vector.
  let ballRadius; // Ball radius.
  let GRAVITY; // Our custom vector for gravity.

  // For gesture detection.
  let gestureStart;
  let gestureHandled = false;
  let gestureTimeout = null;

  // Helper: More lenient touch target detection (handles WebView edge cases)
  function isCanvasEvent(e) {
    if (!e) return false;
    const target = e.target || e.currentTarget;
    return target === p.canvas || target === p.canvas.parentElement || target === document.body;
  }

  let bgColor;
  let gridBorderColor; // Grid (cell) border color.

  // --- Step counters (per level) ---
  let jumpCount = 0;
  let leftCount = 0;
  let rightCount = 0; // Right moves ("side" moves)

  // Flag to ensure level statistics are logged only once.
  let levelLogged = false;

  /* FUNCTION: Log level statistics in JSON format */
  function logLevelStats() {
    let totalSteps = jumpCount + leftCount + rightCount;
    let levelTimeTaken = (p.millis() - levelStartTime) / 1000;
    let levelStats = {
      level: level,
      jumpCount: jumpCount,
      leftCount: leftCount,
      rightCount: rightCount,
      totalSteps: totalSteps,
      timeTaken: parseFloat(levelTimeTaken.toFixed(2)),
      allowedTime: allowedTime,
      bgColor: {
        r: p.red(bgColor),
        g: p.green(bgColor),
        b: p.blue(bgColor),
      },
      gridBorderColor: {
        r: p.red(gridBorderColor),
        g: p.green(gridBorderColor),
        b: p.blue(gridBorderColor),
      },
    };
    return levelStats;
  }

  /* CELL CLASS */
  class Cell {
    constructor(i, j) {
      this.i = i;
      this.j = j;
      this.walls = [true, true, true, true]; // top, right, bottom, left.
      this.visited = false;
      this.obstacle = null;
      this.bg = p.random(18, 40); // legacy (kept), but background now uses animated noise
    }

    show() {
      let x = this.i * cellWidth;
      let y = this.j * cellHeight;

      // Base cell background (palette-driven)
      const c1 = palette?.bg1 ?? p.color(10, 10, 10);
      const c2 = palette?.bg2 ?? p.color(20, 20, 20);
      const t = p.millis() * 0.00035;
      const n = p.noise(this.i * 0.18, this.j * 0.18, t);
      const baseR = p.lerp(p.red(c1), p.red(c2), n);
      const baseG = p.lerp(p.green(c1), p.green(c2), n);
      const baseB = p.lerp(p.blue(c1), p.blue(c2), n);

      // Environment texture overlay
      p.noStroke();
      p.push();
      p.translate(x, y);

      if (environmentType === "water") {
        // Water: waves + ripples
        const wave = p.sin((this.i * 0.3 + this.j * 0.2 + t * 2) * Math.PI) * 0.3 + 0.7;
        const ripple = p.noise(this.i * 0.15, this.j * 0.15, t * 1.5) * 0.4 + 0.6;
        const alpha = 40 + wave * 35 + ripple * 25;
        p.fill(baseR * 0.6, baseG * 0.7, baseB * 1.2, alpha);
        p.rect(0, 0, cellWidth, cellHeight);
        // Wave lines
        p.stroke(baseR * 0.8, baseG * 0.9, baseB * 1.3, 60);
        p.strokeWeight(1.5);
        for (let wy = 0; wy < cellHeight; wy += 4) {
          const offset = p.sin((this.i * 0.5 + t * 3) * Math.PI) * 2;
          p.line(0, wy + offset, cellWidth, wy + offset);
        }
      } else if (environmentType === "grass") {
        // Grass: blades + texture
        p.fill(baseR * 0.7, baseG * 1.1, baseB * 0.6, 200);
        p.rect(0, 0, cellWidth, cellHeight);
        // Grass blades
        p.stroke(baseR * 0.5, baseG * 1.2, baseB * 0.4, 100);
        p.strokeWeight(1);
        for (let gx = 2; gx < cellWidth; gx += 3) {
          const sway = p.sin((gx * 0.5 + this.i * 2 + t * 1.2) * Math.PI) * 1.5;
          const h = 3 + p.noise(this.i * 0.1, gx * 0.1) * 4;
          p.line(gx, cellHeight, gx + sway, cellHeight - h);
        }
      } else if (environmentType === "hay") {
        // Hay: straw texture
        p.fill(baseR * 1.1, baseG * 0.9, baseB * 0.5, 180);
        p.rect(0, 0, cellWidth, cellHeight);
        // Straw lines
        p.stroke(baseR * 1.2, baseG * 0.95, baseB * 0.4, 80);
        p.strokeWeight(1);
        for (let hy = 2; hy < cellHeight; hy += 2.5) {
          const offset = p.noise(this.i * 0.2, hy * 0.1) * 2;
          p.line(0, hy + offset, cellWidth, hy + offset);
        }
      } else if (environmentType === "stone") {
        // Stone: rocky texture
        p.fill(baseR * 0.8, baseG * 0.8, baseB * 0.85, 220);
        p.rect(0, 0, cellWidth, cellHeight);
        // Cracks/grains
        p.stroke(baseR * 0.6, baseG * 0.6, baseB * 0.7, 50);
        p.strokeWeight(0.8);
        for (let i = 0; i < 4; i++) {
          const nx = p.noise(this.i * 0.3, this.j * 0.3, i) * cellWidth;
          const ny = p.noise(this.i * 0.3, this.j * 0.3, i + 10) * cellHeight;
          p.point(nx, ny);
        }
      } else if (environmentType === "sand") {
        // Sand: grainy texture
        p.fill(baseR * 1.15, baseG * 1.05, baseB * 0.7, 200);
        p.rect(0, 0, cellWidth, cellHeight);
        // Sand grains
        p.stroke(baseR * 1.1, baseG * 1.0, baseB * 0.6, 60);
        p.strokeWeight(0.5);
        for (let sx = 1; sx < cellWidth; sx += 2) {
          for (let sy = 1; sy < cellHeight; sy += 2) {
            if (p.noise(this.i * 0.5 + sx, this.j * 0.5 + sy) > 0.4) {
              p.point(sx, sy);
            }
          }
        }
      } else if (environmentType === "ice") {
        // Ice: crystalline + reflections
        p.fill(baseR * 0.7, baseG * 0.85, baseB * 1.1, 150);
        p.rect(0, 0, cellWidth, cellHeight);
        // Ice cracks
        p.stroke(baseR * 0.9, baseG * 0.95, baseB * 1.2, 100);
        p.strokeWeight(1);
        const crack = p.noise(this.i * 0.2, this.j * 0.2) * cellWidth;
        p.line(crack, 0, crack + 2, cellHeight);
      } else if (environmentType === "lava") {
        // Lava: glowing + bubbles
        const glow = 0.6 + 0.4 * p.sin(t * 2 + this.i * 0.3);
        p.fill(baseR * 1.3 * glow, baseG * 0.4 * glow, baseB * 0.2 * glow, 200);
        p.rect(0, 0, cellWidth, cellHeight);
        // Bubbles
        p.noStroke();
        p.fill(baseR * 1.5, baseG * 0.3, baseB * 0.1, 120);
        const bubble = p.noise(this.i * 0.15, this.j * 0.15, t) * 3;
        p.circle(cellWidth * 0.3, cellHeight * 0.7, bubble);
      } else {
        // Void: dark with subtle stars
        p.fill(baseR * 0.5, baseG * 0.5, baseB * 0.5, 180);
        p.rect(0, 0, cellWidth, cellHeight);
        // Stars
        p.stroke(255, 255, 255, 100);
        p.strokeWeight(0.5);
        for (let i = 0; i < 2; i++) {
          const starX = p.noise(this.i * 0.4, i) * cellWidth;
          const starY = p.noise(this.j * 0.4, i) * cellHeight;
          if (p.noise(this.i * 0.4, this.j * 0.4, i) > 0.7) {
            p.point(starX, starY);
          }
        }
      }

      p.pop();

      // Draw cell walls
      p.stroke(gridBorderColor);
      p.strokeWeight(5);
      if (this.walls[0]) p.line(x, y, x + cellWidth, y);
      if (this.walls[1]) p.line(x + cellWidth, y, x + cellWidth, y + cellHeight);
      if (this.walls[2]) p.line(x + cellWidth, y + cellHeight, x, y + cellHeight);
      if (this.walls[3]) p.line(x, y + cellHeight, x, y);
      p.strokeWeight(1);
    }
  }

  /* UTILITY FUNCTIONS */
  function index(i, j) {
    if (i < 0 || j < 0 || i >= cols || j >= rows) return -1;
    return i + j * cols;
  }

  /* MAZE GENERATION */
  function generateMaze() {
    let current = grid[0];
    current.visited = true;
    stack = [];
    while (true) {
      let next = checkNeighbors(current);
      if (next) {
        next.visited = true;
        stack.push(current);
        removeWalls(current, next);
        current = next;
      } else if (stack.length > 0) {
        current = stack.pop();
      } else {
        break;
      }
    }
  }

  function checkNeighbors(cell) {
    let neighbors = [];
    let i = cell.i,
      j = cell.j;
    let top = index(i, j - 1);
    let right = index(i + 1, j);
    let bottom = index(i, j + 1);
    let left = index(i - 1, j);
    if (top !== -1 && !grid[top].visited) neighbors.push(grid[top]);
    if (right !== -1 && !grid[right].visited) neighbors.push(grid[right]);
    if (bottom !== -1 && !grid[bottom].visited) neighbors.push(grid[bottom]);
    if (left !== -1 && !grid[left].visited) neighbors.push(grid[left]);
    if (neighbors.length > 0) return p.random(neighbors);
    else return undefined;
  }

  function removeWalls(a, b) {
    let x = a.i - b.i;
    if (x === 1) {
      a.walls[3] = false;
      b.walls[1] = false;
    } else if (x === -1) {
      a.walls[1] = false;
      b.walls[3] = false;
    }
    let y = a.j - b.j;
    if (y === 1) {
      a.walls[0] = false;
      b.walls[2] = false;
    } else if (y === -1) {
      a.walls[2] = false;
      b.walls[0] = false;
    }
  }

  function braidMaze(prob = 0.3) {
    for (let cell of grid) {
      let accessible = 0;
      for (let flag of cell.walls) {
        if (!flag) accessible++;
      }
      if (accessible === 1 && p.random() < prob) {
        let neighbors = [];
        let i = cell.i,
          j = cell.j;
        let directions = [
          { di: 0, dj: -1, wall: 0 },
          { di: 1, dj: 0, wall: 1 },
          { di: 0, dj: 1, wall: 2 },
          { di: -1, dj: 0, wall: 3 },
        ];
        for (let d of directions) {
          let ni = i + d.di,
            nj = j + d.dj;
          let idx = index(ni, nj);
          if (idx !== -1 && cell.walls[d.wall]) {
            neighbors.push({ cell: grid[idx], wall: d.wall });
          }
        }
        if (neighbors.length > 0) {
          let choice = p.random(neighbors);
          cell.walls[choice.wall] = false;
          if (choice.wall === 0) choice.cell.walls[2] = false;
          else if (choice.wall === 1) choice.cell.walls[3] = false;
          else if (choice.wall === 2) choice.cell.walls[0] = false;
          else if (choice.wall === 3) choice.cell.walls[1] = false;
        }
      }
    }
  }

  /* SOLUTION PATH & GOAL SELECTION */
  function getAccessibleNeighbors(cell) {
    let neighbors = [];
    let i = cell.i,
      j = cell.j;
    let topIdx = index(i, j - 1);
    if (topIdx !== -1 && !cell.walls[0]) neighbors.push(grid[topIdx]);
    let rightIdx = index(i + 1, j);
    if (rightIdx !== -1 && !cell.walls[1]) neighbors.push(grid[rightIdx]);
    let bottomIdx = index(i, j + 1);
    if (bottomIdx !== -1 && !cell.walls[2]) neighbors.push(grid[bottomIdx]);
    let leftIdx = index(i - 1, j);
    if (leftIdx !== -1 && !cell.walls[3]) neighbors.push(grid[leftIdx]);
    return neighbors;
  }

  function findFarthestCellFrom(spawnCell) {
    let distances = {};
    let key = (cell) => cell.i + "," + cell.j;
    let queue = [];
    queue.push(spawnCell);
    distances[key(spawnCell)] = 0;
    while (queue.length > 0) {
      let current = queue.shift();
      let d = distances[key(current)];
      let neighbors = getAccessibleNeighbors(current);
      for (let neighbor of neighbors) {
        if (!(key(neighbor) in distances)) {
          distances[key(neighbor)] = d + 1;
          queue.push(neighbor);
        }
      }
    }
    let farthest = spawnCell;
    let maxDist = 0;
    for (let cell of grid) {
      let d = distances[key(cell)] || 0;
      if (d > maxDist) {
        maxDist = d;
        farthest = cell;
      }
    }
    return farthest;
  }

  function solveMaze() {
    // (For reference) compute the solution path from spawnCell to goalCell.
    let start = spawnCell;
    let end = goalCell;
    let queue = [];
    let cameFrom = {};
    let key = (cell) => cell.i + "," + cell.j;
    queue.push(start);
    cameFrom[key(start)] = null;
    while (queue.length > 0) {
      let current = queue.shift();
      if (current === end) break;
      let neighbors = getAccessibleNeighbors(current);
      for (let neighbor of neighbors) {
        if (!(key(neighbor) in cameFrom)) {
          queue.push(neighbor);
          cameFrom[key(neighbor)] = current;
        }
      }
    }
    let path = [];
    let current = end;
    while (current) {
      path.push(current);
      current = cameFrom[key(current)];
    }
    path.reverse();
    return path;
  }

  /* OBSTACLE PLACEMENT */
  function generateObstaclesForLevel(spawnCell) {
    let obstacleCount = 0;
    if (level === 1) {
      obstacleCount = 0;
    } else if (level === 2) {
      obstacleCount = 1;
    } else if (level === 3) {
      obstacleCount = 3;
    } else {
      obstacleCount = level;
    }

    let borderThreshold = 2;
    let safeDistance = 3;

    let candidateCells = grid.filter((cell) => {
      let nearBorder =
        cell.i < borderThreshold ||
        cell.j < borderThreshold ||
        cell.i >= cols - borderThreshold ||
        cell.j >= rows - borderThreshold;
      let farFromSpawn =
        p.dist(cell.i, cell.j, spawnCell.i, spawnCell.j) >= safeDistance;
      let notGoal = !(cell.i === goalCell.i && cell.j === goalCell.j);
      return nearBorder && farFromSpawn && notGoal;
    });

    candidateCells = p.shuffle(candidateCells);
    obstacleCount = p.min(obstacleCount, candidateCells.length);

    for (let i = 0; i < obstacleCount; i++) {
      let cell = candidateCells[i];
      if (level < 4) {
        cell.obstacle = {
          type: "static",
          radius: p.min(cellWidth, cellHeight) * 0.05,
        };
      } else {
        if (p.random() < 0.5) {
          cell.obstacle = {
            type: "moving",
            direction: p.random(["vertical", "horizontal"]),
            amplitude: p.random(3, (cellWidth / 8) * (1 + 0.1 * level)),
            speed: p.random(0.002, 0.01 * (1 + 0.1 * level)),
            radius: p.min(cellWidth, cellHeight) * 0.05,
          };
        } else {
          cell.obstacle = {
            type: "static",
            radius: p.min(cellWidth, cellHeight) * 0.05,
          };
        }
      }
    }
  }

  /* WALL SEGMENT BUILDING */
  function buildWallSegments() {
    let segments = [];
    for (let cell of grid) {
      let x = cell.i * cellWidth;
      let y = cell.j * cellHeight;
      if (cell.walls[0])
        segments.push({ x1: x, y1: y, x2: x + cellWidth, y2: y });
      if (cell.walls[3])
        segments.push({ x1: x, y1: y, x2: x, y2: y + cellHeight });
      if (cell.i < cols - 1 && cell.walls[1]) {
        segments.push({
          x1: x + cellWidth,
          y1: y,
          x2: x + cellWidth,
          y2: y + cellHeight,
        });
      }
      if (cell.j < rows - 1 && cell.walls[2]) {
        segments.push({
          x1: x,
          y1: y + cellHeight,
          x2: x + cellWidth,
          y2: y + cellHeight,
        });
      }
    }
    return segments;
  }

  /* CIRCLE-LINE COLLISION TEST */
  function circleLineIntersect(cx, cy, r, x1, y1, x2, y2) {
    let dx = x2 - x1,
      dy = y2 - y1;
    let lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return p.dist(cx, cy, x1, y1) < r;
    let t = ((cx - x1) * dx + (cy - y1) * dy) / lenSq;
    t = p.constrain(t, 0, 1);
    let projX = x1 + t * dx,
      projY = y1 + t * dy;
    return p.dist(cx, cy, projX, projY) < r;
  }

  /* PLAYER MOVEMENT, COLLISION & BOUNCE */
  function movePlayer(vel) {
    // Horizontal movement:
    let newX = playerPos.x + vel.x;
    if (newX - ballRadius < 0) {
      newX = ballRadius;
      ballVel.x = 0;
    } else if (newX + ballRadius > p.width) {
      newX = p.width - ballRadius;
      ballVel.x = 0;
    }
    for (let seg of wallSegments) {
      if (
        circleLineIntersect(
          newX,
          playerPos.y,
          ballRadius,
          seg.x1,
          seg.y1,
          seg.x2,
          seg.y2
        )
      ) {
        newX = playerPos.x;
        ballVel.x = 0;
        break;
      }
    }
    playerPos.x = newX;

    // Vertical movement:
    let newY = playerPos.y + vel.y;
    if (newY - ballRadius < 0) {
      newY = ballRadius;
      ballVel.y = 0;
    } else if (newY + ballRadius > p.height) {
      newY = p.height - ballRadius;
      ballVel.y = 0;
    }
    for (let seg of wallSegments) {
      if (
        circleLineIntersect(
          playerPos.x,
          newY,
          ballRadius,
          seg.x1,
          seg.y1,
          seg.x2,
          seg.y2
        )
      ) {
        newY = playerPos.y;
        ballVel.y = 0;
        break;
      }
    }
    playerPos.y = newY;
  }

  /* LEVEL SETUP & RESET */
  function resetLevel() {
    let baseCellSize = p.max(20, 80 - (level - 1) * 5);
    cols = p.floor(p.width / baseCellSize);
    rows = p.floor(p.height / baseCellSize);
    cellWidth = p.width / cols;
    cellHeight = p.height / rows;

    grid = [];
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        grid.push(new Cell(i, j));
      }
    }

    generateMaze();
    braidMaze(0.3);

    let spawnCandidates = grid.filter((cell) => cell.walls[2] === true);
    if (spawnCandidates.length > 0) spawnCell = p.random(spawnCandidates);
    else spawnCell = grid[0];

    playerPos = createVec(
      spawnCell.i * cellWidth + cellWidth / 2,
      spawnCell.j * cellHeight + cellHeight / 2
    );

    goalCell = findFarthestCellFrom(spawnCell);
    solutionPath = solveMaze();

    generateObstaclesForLevel(spawnCell);
    wallSegments = buildWallSegments();

    allowedTime = 60 + (level - 1) * 3;
    levelStartTime = p.millis();

    ballVel = createVec(0, 0);
    ballRadius = p.min(cellWidth, cellHeight) * 0.15;
    ballMaterial = null; // randomize ball look per level

    gestureHandled = false;

    jumpCount = 0;
    leftCount = 0;
    rightCount = 0;
    levelLogged = false;

    palette = buildPalette();
    bgColor = palette.bg1;
    gridBorderColor = palette.grid;
    ballTrail = []; // Clear trail on new level

    // Randomize environment texture
    const envs = ["water", "grass", "hay", "stone", "sand", "ice", "lava", "void"];
    environmentType = envs[Math.floor(p.random(envs.length))];

    // Fail-safe reset + rebuild cached render layers
    fatalDrawError = null;
    bgLayer = null;
    wallLayer = null;
    lastLayerKey = "";
    rebuildStaticLayers();
  }

  // ───────────────────────────────
  // UI ELEMENTS (using TailwindCSS classes)
  // ───────────────────────────────
  let mainMenuDiv, infoDiv, pauseOverlayDiv, endOverlayDiv;
  let pauseButton, exitButton;

  // ───────────────────────────────
  // Helper: Add both mouse and touch event listeners (with stopPropagation)
  // ───────────────────────────────
  function addInteractionListener(button, callback) {
    let fired = false;
    button.mousePressed((e) => {
      e.stopPropagation();
      if (!fired) {
        fired = true;
        callback();
        setTimeout(() => {
          fired = false;
        }, 300);
      }
    });
    button.elt.addEventListener("touchend", (e) => {
      e.stopPropagation();
      e.preventDefault();
      if (!fired) {
        fired = true;
        callback();
        setTimeout(() => {
          fired = false;
        }, 300);
      }
    });
  }

  p.setup = function () {
    // Big perf win on mobile/WebView: avoid rendering at very high device pixel ratios
    p.pixelDensity(1);
    p.createCanvas(Math.max(1, p.windowWidth), Math.max(1, p.windowHeight));
    p.canvas.style.touchAction = "none";
    p.canvas.setAttribute("role", "application");
    p.canvas.setAttribute("aria-label", "Dash MazeX game canvas");
    p.canvas.setAttribute("tabindex", "0");
    GRAVITY = createVec(0, 0.5);
    gameState = "menu";

    // Create Main Menu overlay
    mainMenuDiv = p.createDiv("");
    mainMenuDiv.elt.className = "overlay";
    mainMenuDiv.size(p.windowWidth, p.windowHeight);

    // Main Menu centered content column
    let mainMenuContent = p.createDiv("");
    mainMenuContent.elt.className = "overlay-content overlay-content--menu";
    mainMenuDiv.child(mainMenuContent);

    // Title row (text + emoji centered together)
    let titleRow = p.createDiv("");
    titleRow.elt.className = "overlay-title-row";

    let titleTextDiv = p.createDiv("Dash MazeX");
    titleTextDiv.elt.className = "title-xl";
    titleRow.child(titleTextDiv);

    let titleEmojiDiv = p.createDiv("");
    titleEmojiDiv.html(iconHtml(ICONS.spiral));
    titleRow.child(titleEmojiDiv);

    mainMenuContent.child(titleRow);

    let startButton = p.createButton("Play");
    startButton.elt.className = "btn btn-success";
    addInteractionListener(startButton, () => {
      resetLevel();
      gameState = "playing";
      hideMainMenu();
      showInGameUI();
    });
    mainMenuContent.child(startButton);

    let infoButton = p.createButton("Info");
    infoButton.elt.className = "btn btn-primary";
    addInteractionListener(infoButton, () => {
      gameState = "info";
      hideMainMenu();
      showInfo();
    });
    mainMenuContent.child(infoButton);

    // Add Audio Toggle Button to Main Menu (at the bottom)
    let mainMenuAudioToggle = createAudioToggleButton();
    mainMenuContent.child(mainMenuAudioToggle);

    // Create Info overlay
    infoDiv = p.createDiv("");
    infoDiv.elt.className = "overlay";
    infoDiv.size(p.windowWidth, p.windowHeight);
    infoDiv.style("display", "none");

    let infoTitle = p.createDiv("Game Info & Controls");
    infoTitle.elt.className = "title-lg";
    infoDiv.child(infoTitle);

    let infoText = p.createDiv(`
      <div class="info-card">
        <div class="info-section">
          <div class="info-h">How to Play</div>
          <ul class="info-list">
            <li>Reach the <b>green goal tile</b> before time runs out.</li>
            <li>Avoid glowing obstacles.</li>
          </ul>
        </div>

        <div class="info-section">
          <div class="info-h">Mobile Controls</div>
          <ul class="info-list">
            <li><b>Tap/hold left</b> side to move left</li>
            <li><b>Tap/hold right</b> side to move right</li>
            <li><b>Swipe up</b> to jump</li>
          </ul>
        </div>

        <div class="info-section">
          <div class="info-h">Buttons</div>
          <ul class="info-list info-list--icons">
            <li>
              <span class="info-ico">${iconHtml(ICONS.pause)}</span>
              Pause
            </li>
            <li>
              <span class="info-ico">${iconHtml(ICONS.x)}</span>
              Exit to menu
            </li>
            <li>
              <span class="info-ico">${iconHtml(ICONS.volume2)}</span>
              <span class="muted">/</span>
              <span class="info-ico">${iconHtml(ICONS.volumeX)}</span>
              Toggle sound
            </li>
          </ul>
        </div>

        <div class="info-section">
          <div class="info-h">Levels</div>
          <ul class="info-list">
            <li>Each level is a new environment and tougher maze.</li>
            <li>Beat the timer and keep going.</li>
          </ul>
        </div>
      </div>
    `);
    infoText.elt.className = "text-center";
    infoDiv.child(infoText);

    let backButton = p.createButton("Back");
    backButton.elt.className = "btn btn-secondary";
    addInteractionListener(backButton, () => {
      gameState = "menu";
      hideInfo();
      showMainMenu();
    });
    infoDiv.child(backButton);

    // Create In-Game UI buttons (Pause & Exit)
    pauseButton = p.createButton("");
    pauseButton.html(iconHtml(ICONS.pause));
    pauseButton.elt.className = "hud-btn hud-btn-center-left";
    pauseButton.style("display", "none");
    addInteractionListener(pauseButton, () => {
      if (gameState === "playing") {
        gameState = "paused";
        showPauseOverlay();
      }
    });

    exitButton = p.createButton("");
    exitButton.html(iconHtml(ICONS.x));
    exitButton.elt.className = "hud-btn hud-btn-center-right";
    exitButton.style("display", "none");
    addInteractionListener(exitButton, () => {
      // Reset level to 1 on exit.
      level = 1;
      gameState = "menu";
      hideInGameUI();
      showMainMenu();
    });

    // Create Pause overlay
    pauseOverlayDiv = p.createDiv("");
    pauseOverlayDiv.elt.className = "overlay";
    pauseOverlayDiv.size(p.windowWidth, p.windowHeight);
    pauseOverlayDiv.style("display", "none");

    let pauseText = p.createDiv("Paused");
    pauseText.elt.className = "title-xl";
    pauseOverlayDiv.child(pauseText);

    let continueButton = p.createButton("Continue");
    continueButton.elt.className = "btn btn-primary";
    addInteractionListener(continueButton, () => {
      gameState = "playing";
      hidePauseOverlay();
    });
    pauseOverlayDiv.child(continueButton);

    let restartButton = p.createButton("Restart");
    restartButton.elt.className = "btn btn-success";
    addInteractionListener(restartButton, () => {
      // Reset level to 1 on restart.
      level = 1;
      resetLevel();
      gameState = "playing";
      hidePauseOverlay();
    });
    pauseOverlayDiv.child(restartButton);

    // Add Audio Toggle Button to Pause Overlay (at the bottom)
    let pauseAudioToggle = createAudioToggleButton();
    pauseOverlayDiv.child(pauseAudioToggle);

    // Create End overlay (for level complete / game over)
    endOverlayDiv = p.createDiv("");
    endOverlayDiv.elt.className = "overlay";
    endOverlayDiv.size(p.windowWidth, p.windowHeight);
    endOverlayDiv.style("display", "none");
  };

  // ───────────────────────────────
  // UI Helper Functions
  // ───────────────────────────────
  function showMainMenu() {
    mainMenuDiv.style("display", "flex");
  }
  function hideMainMenu() {
    mainMenuDiv.style("display", "none");
  }
  function showInfo() {
    infoDiv.style("display", "flex");
  }
  function hideInfo() {
    infoDiv.style("display", "none");
  }
  function showInGameUI() {
    pauseButton.style("display", "block");
    exitButton.style("display", "block");
  }
  function hideInGameUI() {
    pauseButton.style("display", "none");
    exitButton.style("display", "none");
  }
  function showPauseOverlay() {
    pauseOverlayDiv.style("display", "flex");
  }
  function hidePauseOverlay() {
    pauseOverlayDiv.style("display", "none");
  }
  function showEndOverlay(
    titleText,
    primaryText,
    primaryCallback,
    secondaryText,
    secondaryCallback,
    disableButtons = false
  ) {
    endOverlayDiv.html(""); // clear previous content

    // Create a container for all overlay content
    let container = p.createDiv("");
    container.elt.className = "overlay-content";
    endOverlayDiv.child(container);

    // Title row (text + emoji centered together)
    let titleRow = p.createDiv("");
    titleRow.elt.className = "overlay-title-row";

    // We no longer use emojis; pick an icon based on the title.
    const isComplete = String(titleText ?? "").toLowerCase().includes("complete");
    const isGameOver = String(titleText ?? "").toLowerCase().includes("game over");
    const endIcon = isComplete ? ICONS.sparkles : isGameOver ? ICONS.skull : "";

    let titleTextOnly = String(titleText ?? "").trim();

    let titleTextDiv = p.createDiv(titleTextOnly);
    titleTextDiv.elt.className = "title-xl";
    titleRow.child(titleTextDiv);

    if (endIcon) {
      let iconDiv = p.createDiv("");
      iconDiv.html(iconHtml(endIcon));
      titleRow.child(iconDiv);
    }

    container.child(titleRow);

    if (titleText?.toLowerCase()?.includes("complete")) {
      // Commentary placeholder (will show the AI text below the title)
      let commentaryPlaceholder = p.createDiv("");
      commentaryPlaceholder.elt.id = "commentaryPlaceholder";
      commentaryPlaceholder.style("margin", "20px 0"); // equal top & bottom margin
      commentaryPlaceholder.elt.className = "text-center";

      // Insert the loading indicator inside the placeholder
      let loadingIndicator = p.createDiv("Loading...");
      loadingIndicator.style("font-style", "italic");
      loadingIndicator.style("opacity", "0.9");
      commentaryPlaceholder.child(loadingIndicator);
      container.child(commentaryPlaceholder);
      endOverlayDiv.elt.commentaryPlaceholder = commentaryPlaceholder;
    }
    // Buttons container
    let buttonsContainer = p.createDiv("");
    buttonsContainer.elt.className = "overlay-content";

    // Primary button (e.g., "Continue")
    let primaryButton = p.createButton(primaryText);
    primaryButton.elt.className = "btn btn-primary";
    if (disableButtons) {
      primaryButton.attribute("disabled", "");
      primaryButton.addClass("opacity-50");
    }
    addInteractionListener(primaryButton, () => {
      primaryCallback();
      endOverlayDiv.style("display", "none");
    });
    buttonsContainer.child(primaryButton);

    // Secondary button (e.g., "Restart" or "Exit")
    let secondaryButton = p.createButton(secondaryText);
    secondaryButton.elt.className = "btn btn-success";
    if (disableButtons) {
      secondaryButton.attribute("disabled", "");
      secondaryButton.addClass("opacity-50");
    }
    addInteractionListener(secondaryButton, () => {
      // On restart/exit from end overlay, reset level to 1.
      level = 1;
      secondaryCallback();
      endOverlayDiv.style("display", "none");
    });
    buttonsContainer.child(secondaryButton);

    // Add buttons container to the main container
    container.child(buttonsContainer);

    // Add Audio Toggle Button to End Overlay (at the bottom)
    let endAudioToggle = createAudioToggleButton();
    container.child(endAudioToggle);

    endOverlayDiv.style("display", "flex");

    // Save references to the actual DOM elements for later re-enabling
    endOverlayDiv.elt.primaryButton = primaryButton.elt;
    endOverlayDiv.elt.secondaryButton = secondaryButton.elt;
  }

  // ───────────────────────────────
  // p.draw function
  // ───────────────────────────────
  p.draw = function () {
    // Never stay black forever if something throws in render/update
    if (fatalDrawError) {
      p.background(10, 0, 0);
      p.fill(255);
      p.noStroke();
      p.textAlign(p.CENTER, p.CENTER);
      p.textSize(16);
      p.text(
        "Render error. Restart the level / reload.\n(Check console for details.)",
        p.width / 2,
        p.height / 2
      );
      return;
    }

    try {
      // Always paint the background (using bgColor if set)
      p.background(bgColor || p.color(30, 40, 50));

      if (gameState === "playing") {
        // Cached layers (background textures + walls) for performance
        if (!bgLayer || !wallLayer) rebuildStaticLayers();
        if (bgLayer) p.image(bgLayer, 0, 0);
        if (wallLayer) p.image(wallLayer, 0, 0);

        // Lightweight animated overlay for "life"
        drawEnvironmentFX();

        drawHUD();

      // Safety check: if no touches but gesture state is active, reset it
      // This handles cases where touchEnded/touchCancelled didn't fire
      if (p.touches.length === 0 && (gestureStart !== null || gestureHandled === true)) {
        gestureStart = null;
        gestureHandled = false;
        if (gestureTimeout) {
          clearTimeout(gestureTimeout);
          gestureTimeout = null;
        }
      }

      let gx = goalCell.i * cellWidth;
      let gy = goalCell.j * cellHeight;
      p.noStroke();
      p.fill(0, 255, 0, 150);
      p.rect(gx, gy, cellWidth, cellHeight);

      let elapsedTime = p.millis() - levelStartTime;
      let timeLeftMs = allowedTime * 1000 - elapsedTime;
      if (timeLeftMs <= 0) {
        playSound("gameover");
        gameState = "gameover";
        hideInGameUI();
        showEndOverlay(
          "Game Over!",
          "Restart",
          () => {
            level = 1;
            resetLevel();
            gameState = "playing";
            showInGameUI();
          },
          "Exit",
          () => {
            level = 1;
            gameState = "menu";
            showMainMenu();
          }
        );
        return;
      }

      ballVel.y += GRAVITY.y;
      ballVel.y *= 0.99;
      ballVel.x *= 0.95;

      if (p.keyIsDown(p.LEFT_ARROW)) {
        ballVel.x = -5;
      }
      if (p.keyIsDown(p.RIGHT_ARROW)) {
        ballVel.x = 5;
      }
      if (p.touches.length > 0) {
        let t = p.touches[0];
        if (t.x < p.width / 2 - 20) {
          ballVel.x = -5;
        }
        if (t.x > p.width / 2 + 20) {
          ballVel.x = 5;
        }
      }

      movePlayer(ballVel);

      // Update ball trail
      ballTrail.push({
        x: playerPos.x,
        y: playerPos.y,
        time: p.millis(),
        alpha: 255,
      });

      // Keep only recent trail points
      if (ballTrail.length > TRAIL_LENGTH) {
        ballTrail.shift();
      }

      // Fade old trail points
      ballTrail = ballTrail.filter((point) => {
        const age = p.millis() - point.time;
        point.alpha = p.max(0, 255 * (1 - age / TRAIL_FADE_TIME));
        return point.alpha > 5; // Remove fully faded points
      });

      for (let cell of grid) {
        if (cell.obstacle) {
          let baseX = cell.i * cellWidth + cellWidth / 2;
          let baseY = cell.j * cellHeight + cellHeight / 2;
          let obsPos = createVec(baseX, baseY);
          if (cell.obstacle.type === "moving") {
            if (cell.obstacle.direction === "vertical") {
              obsPos.y +=
                cell.obstacle.amplitude *
                p.sin(p.millis() * cell.obstacle.speed);
            } else {
              obsPos.x +=
                cell.obstacle.amplitude *
                p.sin(p.millis() * cell.obstacle.speed);
            }
          }
          // Glowing obstacle (always high-contrast vs background)
          const ctx = p.drawingContext;
          const bgBase = palette?.bg1 ?? (bgColor || p.color(10, 10, 10));
          let base = palette?.obstacle ?? p.color(255, 165, 0);
          base = ensureContrast(base, bgBase, 140);

          let obsRadius = p.min(cellWidth, cellHeight) * 0.05;
          const pulse =
            0.55 +
            0.45 *
              p.sin(p.millis() * 0.006 + cell.i * 2 + cell.j + (cell.obstacle.type === "moving" ? 1.3 : 0));
          const a = 70 + pulse * 160;

          ctx.save();
          ctx.shadowColor = `rgba(${p.red(base)}, ${p.green(base)}, ${p.blue(base)}, 0.85)`;
          ctx.shadowBlur = 18 + pulse * 22;

          p.noStroke();
          p.fill(p.red(base), p.green(base), p.blue(base), a);
          p.ellipse(obsPos.x, obsPos.y, obsRadius * 2.3);

          ctx.restore();

          // Core
          p.noStroke();
          p.fill(p.red(base), p.green(base), p.blue(base), 255);
          p.ellipse(obsPos.x, obsPos.y, obsRadius * 1.6);
          if (
            p.dist(playerPos.x, playerPos.y, obsPos.x, obsPos.y) <
            ballRadius + obsRadius
          ) {
            // When an obstacle hit occurs, play the game over audio.
            playSound("gameover");
            gameState = "gameover";
            hideInGameUI();
            showEndOverlay(
              "Game Over!",
              "Restart",
              () => {
                level = 1;
                resetLevel();
                gameState = "playing";
                showInGameUI();
              },
              "Exit",
              () => {
                level = 1;
                gameState = "menu";
                showMainMenu();
              }
            );
            return;
          }
        }
      }

      // Draw ball trail
      if (ballTrail.length > 1) {
        const trailColor = palette?.ball ?? p.color(80, 180, 255);
        p.noFill();
        p.strokeCap(p.ROUND);

        for (let i = 1; i < ballTrail.length; i++) {
          const prev = ballTrail[i - 1];
          const curr = ballTrail[i];

          const alpha = Math.min(prev.alpha, curr.alpha);
          const trailW = ballRadius * 0.35 * (alpha / 255);

          p.stroke(
            p.red(trailColor),
            p.green(trailColor),
            p.blue(trailColor),
            alpha * 0.6
          );
          p.strokeWeight(trailW);
          p.line(prev.x, prev.y, curr.x, curr.y);
        }

        // Optional: draw glowing dots at trail points
        for (let point of ballTrail) {
          if (point.alpha > 20) {
            p.noStroke();
            p.fill(
              p.red(trailColor),
              p.green(trailColor),
              p.blue(trailColor),
              point.alpha * 0.4
            );
            p.circle(point.x, point.y, ballRadius * 0.25 * (point.alpha / 255));
          }
        }
      }

      drawBall3D(playerPos.x, playerPos.y, ballRadius);

      if (
        playerPos.x > gx &&
        playerPos.x < gx + cellWidth &&
        playerPos.y > gy &&
        playerPos.y < gy + cellHeight
      ) {
        if (!levelLogged) {
          playSound("complete");
          const playerDetails = logLevelStats();
          levelLogged = true; // ensure stats and commentary are logged only once

          // Hide the in-game UI and show the overlay with buttons disabled.
          hideInGameUI();
          showEndOverlay(
            "Level Complete!",
            "Continue",
            () => {
              level++; // Proceed to next level.
              resetLevel();
              gameState = "playing";
              showInGameUI();
            },
            "Restart",
            () => {
              // Reset level to 1 on restart.
              level = 1;
              resetLevel();
              gameState = "playing";
              showInGameUI();
            },
            true // disable buttons while commentary loads
          );

          // Load the commentary only if the user is online.
          if (window && window.navigator.onLine) {
            getCommentary(playerDetails)
              .then((commentary) => {
                let commentaryPlaceholder = document.getElementById(
                  "commentaryPlaceholder"
                );
                if (commentaryPlaceholder) {
                  commentaryPlaceholder.innerHTML = "";
                  commentaryPlaceholder.innerHTML =
                    '"' + commentary?.replaceAll('"', "") + '"';
                  commentaryPlaceholder.style.textAlign = "center";
                  commentaryPlaceholder.style.fontStyle = "italic";
                  commentaryPlaceholder.style.fontWeight = "600";
                }
                if (endOverlayDiv.elt.primaryButton) {
                  endOverlayDiv.elt.primaryButton.removeAttribute("disabled");
                  endOverlayDiv.elt.primaryButton.classList.remove(
                    "opacity-50",
                    "cursor-not-allowed"
                  );
                }
                if (endOverlayDiv.elt.secondaryButton) {
                  endOverlayDiv.elt.secondaryButton.removeAttribute("disabled");
                  endOverlayDiv.elt.secondaryButton.classList.remove(
                    "opacity-50",
                    "cursor-not-allowed"
                  );
                }
              })
              .catch((err) => {
                console.error("AI Commentary Failed:", err);
                let commentaryPlaceholder = document.getElementById(
                  "commentaryPlaceholder"
                );
                if (commentaryPlaceholder) {
                  commentaryPlaceholder.innerHTML =
                    '"Failed to load commentary."';
                  commentaryPlaceholder.style.textAlign = "center";
                  commentaryPlaceholder.style.fontStyle = "italic";
                  commentaryPlaceholder.style.fontWeight = "600";
                }
                if (endOverlayDiv.elt.primaryButton) {
                  endOverlayDiv.elt.primaryButton.removeAttribute("disabled");
                  endOverlayDiv.elt.primaryButton.classList.remove(
                    "opacity-50",
                    "cursor-not-allowed"
                  );
                }
                if (endOverlayDiv.elt.secondaryButton) {
                  endOverlayDiv.elt.secondaryButton.removeAttribute("disabled");
                  endOverlayDiv.elt.secondaryButton.classList.remove(
                    "opacity-50",
                    "cursor-not-allowed"
                  );
                }
              });
          }
        }
        gameState = "levelComplete";
        return;
      }
    } else if (gameState === "paused") {
      // Game logic is halted; the pause overlay is shown.
    }
    // For other states ("menu", "info", "levelComplete", "gameover")
    // the respective HTML overlays are visible.
    } catch (e) {
      fatalDrawError = e;
      console.error("p.draw fatal:", e);
    }
  };

  function drawHUD() {
    p.textFont("monospace");
    p.textStyle(p.BOLD);

    const fontSize = 16;
    p.textSize(fontSize);

    // Align with HUD buttons (CSS uses top: 14px)
    const hudY = 18;
    const leftPad = 24;
    const rightPad = 24;

    const remainingTime = p.max(
      0,
      (allowedTime * 1000 - (p.millis() - levelStartTime)) / 1000
    );
    const seconds = Math.floor(remainingTime);

    let timeString = "";
    if (seconds < 60) {
      timeString = seconds + "s";
    } else if (seconds < 3600) {
      const minutes = Math.floor(seconds / 60);
      const secs = seconds % 60;
      timeString = minutes + "m " + secs + "s";
    } else {
      const hours = Math.floor(seconds / 3600);
      const minutes = Math.floor((seconds % 3600) / 60);
      const secs = seconds % 60;
      timeString = hours + "h " + minutes + "m " + secs + "s";
    }

    const levelLine = "Lvl: " + level;
    const timeLine = "⏳ " + timeString;

    // Small background “pills” behind each label (no combined box)
    const pillPadX = 8;
    const pillPadY = 6;
    const pillH = fontSize + pillPadY * 2;

    // Left pill (level)
    p.textAlign(p.LEFT, p.TOP);
    const levelW = p.textWidth(levelLine);
    p.noStroke();
    p.fill(0, 110);
    p.rect(leftPad - pillPadX, hudY - pillPadY, levelW + pillPadX * 2, pillH, 10);
    p.fill(255);
    p.text(levelLine, leftPad, hudY);

    // Right pill (time)
    p.textAlign(p.RIGHT, p.TOP);
    const timeW = p.textWidth(timeLine);
    p.noStroke();
    p.fill(0, 110);
    p.rect(
      p.width - rightPad - timeW - pillPadX,
      hudY - pillPadY,
      timeW + pillPadX * 2,
      pillH,
      10
    );
    p.fill(255);
    p.text(timeLine, p.width - rightPad, hudY);
  }

  // ───────────────────────────────
  // EVENT HANDLERS (active during playing state)
  // ───────────────────────────────
  p.keyPressed = function (e) {
    if (gameState === "playing") {
      if (p.key === " ") {
        ballVel.y = -8;
        jumpCount++;
        playSound("bounce");
      } else if (p.keyCode === p.LEFT_ARROW) {
        ballVel.x = -5;
        leftCount++;
      } else if (p.keyCode === p.RIGHT_ARROW) {
        ballVel.x = 5;
        rightCount++;
      }
    }
  };

  p.mousePressed = function (e) {
    if (!isCanvasEvent(e)) return;
    if (gameState === "playing") {
      gestureStart = createVec(p.mouseX, p.mouseY);
      gestureHandled = false;
    }
  };

  p.mouseDragged = function (e) {
    if (!isCanvasEvent(e)) return;
    if (gameState === "playing") {
      let currentPos = createVec(p.mouseX, p.mouseY);
      if (!gestureStart) {
        gestureStart = currentPos;
      }
      let delta = vecSub(currentPos, gestureStart);
      let threshold = 20;
      if (!gestureHandled) {
        if (Math.abs(delta.x) > threshold && Math.abs(delta.y) > threshold) {
          ballVel.x = delta.x < 0 ? -5 : 5;
          ballVel.y = -8;
          if (delta.x < 0) {
            leftCount++;
          } else {
            rightCount++;
          }
          jumpCount++;
          playSound("bounce");
          gestureHandled = true;
        } else if (
          Math.abs(delta.x) > Math.abs(delta.y) &&
          Math.abs(delta.x) > threshold
        ) {
          ballVel.x = delta.x < 0 ? -5 : 5;
          if (delta.x < 0) {
            leftCount++;
          } else {
            rightCount++;
          }
          gestureHandled = true;
        } else if (
          Math.abs(delta.y) > Math.abs(delta.x) &&
          Math.abs(delta.y) > threshold
        ) {
          ballVel.y = -8;
          jumpCount++;
          playSound("bounce");
          gestureHandled = true;
        }
      }
    }
  };

  p.mouseReleased = function (e) {
    if (!isCanvasEvent(e)) {
      // Reset even if target mismatch (defensive cleanup)
      gestureStart = null;
      gestureHandled = false;
      return;
    }
    if (gameState === "playing" && !gestureHandled) {
      ballVel.y = -8;
      jumpCount++;
      playSound("bounce");
    }
    // Always reset after mouse release
    gestureStart = null;
    gestureHandled = false;
  };

  p.touchStarted = function (e) {
    if (!isCanvasEvent(e)) {
      // Defensive: reset state even if event target doesn't match
      gestureStart = null;
      gestureHandled = false;
      if (gestureTimeout) {
        clearTimeout(gestureTimeout);
        gestureTimeout = null;
      }
      return false;
    }
    if (gameState === "playing") {
      if (p.touches.length > 0) {
        gestureStart = createVec(p.touches[0].x, p.touches[0].y);
        gestureHandled = false;
        // Safety timeout: reset if gesture hangs (500ms) - prevents stuck state
        if (gestureTimeout) clearTimeout(gestureTimeout);
        gestureTimeout = setTimeout(() => {
          gestureStart = null;
          gestureHandled = false;
          gestureTimeout = null;
        }, 500);
      }
    }
    return false;
  };

  p.touchMoved = function (e) {
    if (!isCanvasEvent(e)) {
      // Defensive: reset state if event target doesn't match
      if (gestureTimeout) {
        clearTimeout(gestureTimeout);
        gestureTimeout = null;
      }
      gestureStart = null;
      gestureHandled = false;
      return false;
    }
    if (gameState === "playing" && p.touches.length > 0) {
      let currentPos = createVec(p.touches[0].x, p.touches[0].y);
      if (!gestureStart) {
        gestureStart = currentPos;
      }
      let delta = vecSub(currentPos, gestureStart);
      let threshold = 20;
      if (!gestureHandled) {
        if (Math.abs(delta.x) > threshold && Math.abs(delta.y) > threshold) {
          ballVel.x = delta.x < 0 ? -5 : 5;
          ballVel.y = -8;
          if (delta.x < 0) {
            leftCount++;
          } else {
            rightCount++;
          }
          jumpCount++;
          playSound("bounce");
          gestureHandled = true;
          // Clear timeout since gesture was handled
          if (gestureTimeout) {
            clearTimeout(gestureTimeout);
            gestureTimeout = null;
          }
        } else if (
          Math.abs(delta.x) > Math.abs(delta.y) &&
          Math.abs(delta.x) > threshold
        ) {
          ballVel.x = delta.x < 0 ? -5 : 5;
          if (delta.x < 0) {
            leftCount++;
          } else {
            rightCount++;
          }
          gestureHandled = true;
          // Clear timeout since gesture was handled
          if (gestureTimeout) {
            clearTimeout(gestureTimeout);
            gestureTimeout = null;
          }
        } else if (
          Math.abs(delta.y) > Math.abs(delta.x) &&
          Math.abs(delta.y) > threshold
        ) {
          ballVel.y = -8;
          jumpCount++;
          playSound("bounce");
          gestureHandled = true;
          // Clear timeout since gesture was handled
          if (gestureTimeout) {
            clearTimeout(gestureTimeout);
            gestureTimeout = null;
          }
        }
      }
    }
    return false;
  };

  p.touchEnded = function (e) {
    // Clear safety timeout
    if (gestureTimeout) {
      clearTimeout(gestureTimeout);
      gestureTimeout = null;
    }
    
    // Preserve gestureHandled state before resetting (for tap-to-jump logic)
    const wasHandled = gestureHandled;
    
    // ALWAYS reset gesture state, regardless of event target
    // This prevents stuck state if WebView intercepts touches
    gestureStart = null;
    gestureHandled = false;
    
    if (!isCanvasEvent(e)) {
      return false;
    }
    
    if (gameState === "playing" && !wasHandled && ballVel) {
      ballVel.y = -8;
      jumpCount++;
      playSound("bounce");
    }
    
    return false;
  };

  p.touchCancelled = function (e) {
    // Clear safety timeout
    if (gestureTimeout) {
      clearTimeout(gestureTimeout);
      gestureTimeout = null;
    }
    
    // ALWAYS reset gesture state on cancellation
    gestureStart = null;
    gestureHandled = false;
    return false;
  };

  p.windowResized = function () {
    const w = Math.max(1, p.windowWidth);
    const h = Math.max(1, p.windowHeight);
    p.resizeCanvas(w, h);

    if (mainMenuDiv) mainMenuDiv.size(w, h);
    if (infoDiv) infoDiv.size(w, h);
    if (pauseOverlayDiv) pauseOverlayDiv.size(w, h);
    if (endOverlayDiv) endOverlayDiv.size(w, h);

    fatalDrawError = null;
    resetLevel();
  };
};

export default sketch;