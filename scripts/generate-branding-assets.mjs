import { Resvg } from "@resvg/resvg-js";
import fs from "node:fs/promises";
import path from "node:path";

const root = process.cwd();
const outDir = path.join(root, "assets", "images");
const brandDir = path.join(root, "assets", "branding");


// Brand choices (picked based on your preference for dark + a "Dash"/neon feel)
const BRAND = {
  name: "Dash MazeX",
  bg: "#05060A",
  bg2: "#0B1020",
  neonA: "#00E5FF",
  neonB: "#7C4DFF",
  white: "#FFFFFF",
};

async function ensureDirs() {
  await fs.mkdir(outDir, { recursive: true });
  await fs.mkdir(brandDir, { recursive: true });
}

function renderSvg(svg, width, height) {
  const resvg = new Resvg(svg, {
    fitTo: { mode: "width", value: width },
    background: "transparent",
    font: { loadSystemFonts: true },
  });
  const pngData = resvg.render();
  return pngData.asPng();
}

async function writePng(outputPath, svg, width, height) {
  const png = renderSvg(svg, width, height);
  await fs.writeFile(outputPath, png);
}

function svgWrap({ width, height, body, bg = null }) {
  const bgEl = bg
    ? `<rect x="0" y="0" width="${width}" height="${height}" rx="${Math.round(
        width * 0.18
      )}" fill="${bg}" />`
    : "";

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="g1" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${BRAND.neonA}"/>
      <stop offset="1" stop-color="${BRAND.neonB}"/>
    </linearGradient>
    <linearGradient id="g2" x1="1" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${BRAND.neonB}"/>
      <stop offset="1" stop-color="${BRAND.neonA}"/>
    </linearGradient>
    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
      <feGaussianBlur stdDeviation="${Math.max(2, width * 0.01)}" result="b"/>
      <feMerge>
        <feMergeNode in="b"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  </defs>
  ${bgEl}
  ${body}
</svg>`;
}

function makeMazePattern({ width, height, color, opacity = 0.18 }) {
  // A subtle maze-like line pattern; kept very light so it won’t band on OLED.
  const stroke = `stroke="${color}" stroke-opacity="${opacity}" stroke-width="${Math.max(
    2,
    Math.round(width * 0.008)
  )}" stroke-linecap="round" stroke-linejoin="round"`;

  const step = Math.round(width * 0.14);
  const inset = Math.round(width * 0.12);
  const lines = [];
  for (let x = inset; x <= width - inset; x += step) {
    lines.push(`<path ${stroke} d="M ${x} ${inset} V ${height - inset}" />`);
  }
  for (let y = inset; y <= height - inset; y += step) {
    lines.push(`<path ${stroke} d="M ${inset} ${y} H ${width - inset}" />`);
  }

  // Breaks to feel more maze-y
  const gaps = [
    [0.26, 0.40, "h"],
    [0.58, 0.70, "h"],
    [0.33, 0.48, "v"],
    [0.62, 0.78, "v"],
  ];
  const cutStroke = `stroke="${BRAND.bg}" stroke-width="${Math.max(
    10,
    Math.round(width * 0.05)
  )}" stroke-linecap="round"`;
  const cuts = gaps
    .map(([a, b, dir]) => {
      const x1 = Math.round(width * a);
      const x2 = Math.round(width * b);
      const y1 = Math.round(height * a);
      const y2 = Math.round(height * b);
      return dir === "h"
        ? `<path ${cutStroke} d="M ${x1} ${Math.round(height * 0.5)} H ${x2}" />`
        : `<path ${cutStroke} d="M ${Math.round(width * 0.5)} ${y1} V ${y2}" />`;
    })
    .join("\n");

  return `${lines.join("\n")}\n${cuts}`;
}

function makeSpiralPath({ cx, cy, innerR, outerR, turns, points = 320 }) {
  // Archimedean spiral polyline. Using a polyline path is robust and renders well across platforms.
  const a = innerR;
  const b = (outerR - innerR) / (turns * Math.PI * 2);
  const maxT = turns * Math.PI * 2;

  const pts = [];
  for (let i = 0; i <= points; i++) {
    const t = (i / points) * maxT;
    const r = a + b * t;
    const x = cx + r * Math.cos(t);
    const y = cy + r * Math.sin(t);
    pts.push([x, y]);
  }

  const d = [`M ${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)}`];
  for (let i = 1; i < pts.length; i++) {
    d.push(`L ${pts[i][0].toFixed(2)} ${pts[i][1].toFixed(2)}`);
  }
  return d.join(" ");
}

function makeLogoSpiral({
  width,
  height,
  withBackground = false,
  outerFrac = 0.30,
  strokeFrac = 0.10,
}) {
  const w = width;
  const h = height;
  const cx = w / 2;
  const cy = h / 2;

  // Keep generous padding so it stays "proper" under iOS/Android icon masks.
  const d = makeSpiralPath({
    cx,
    cy,
    innerR: w * 0.02,
    outerR: w * outerFrac,
    turns: 2.4,
    points: 360,
  });

  const strokeW = Math.round(w * strokeFrac);

  const body = `
  <g filter="url(#glow)">
    <path d="${d}"
      fill="none"
      stroke="url(#g1)"
      stroke-width="${strokeW}"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
  </g>
  `;

  const bg = withBackground ? BRAND.bg : null;
  return svgWrap({ width, height, body, bg });
}

function makeMonochromeSpiral({ width, height, outerFrac = 0.32 }) {
  const w = width;
  const h = height;
  const cx = w / 2;
  const cy = h / 2;

  // Monochrome is used as a tinted stencil on Android, so we need a *shape* with clear negative space.
  // We draw a thick spiral ribbon and carve a groove out of it with an SVG mask so the spiral reads at small sizes.
  const d = makeSpiralPath({
    cx,
    cy,
    innerR: w * 0.02,
    outerR: w * outerFrac,
    turns: 2.35,
    points: 600,
  });

  const outerStrokeW = Math.max(44, Math.round(w * 0.13));
  const innerCutW = Math.max(22, Math.round(w * 0.07));

  const body = `
  <defs>
    <mask id="spiralCut">
      <rect x="0" y="0" width="${w}" height="${h}" fill="white"/>
      <path d="${d}"
        fill="none"
        stroke="black"
        stroke-width="${innerCutW}"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
    </mask>
  </defs>
  <path d="${d}"
    fill="none"
    stroke="${BRAND.white}"
    stroke-width="${outerStrokeW}"
    stroke-linecap="round"
    stroke-linejoin="round"
    mask="url(#spiralCut)"
  />
  `;

  return svgWrap({ width, height, body, bg: null });
}

function makeBackground({ width, height }) {
  const body = `
  <rect x="0" y="0" width="${width}" height="${height}" fill="${BRAND.bg}"/>
  <rect x="0" y="0" width="${width}" height="${height}" fill="${BRAND.bg2}" opacity="0.55"/>
  ${makeMazePattern({ width, height, color: BRAND.neonA, opacity: 0.12 })}
  `;
  // No rounding for adaptive background; Android handles masking.
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs/>
  ${body}
</svg>`;
}

function makeSplashMark({ size }) {
  // Slightly larger for splash than the icon-safe area; still centered.
  return makeLogoSpiral({
    width: size,
    height: size,
    withBackground: false,
    outerFrac: 0.32,
    strokeFrac: 0.11,
  });
}

async function main() {
  await ensureDirs();

  // Save the SVG sources too (useful if you want to tweak later)
  const svgIcon = makeLogoSpiral({ width: 1024, height: 1024, withBackground: true });
  const svgForeground = makeLogoSpiral({
    width: 432,
    height: 432,
    withBackground: false,
    outerFrac: 0.28,
    strokeFrac: 0.10,
  });
  const svgBackground = makeBackground({ width: 432, height: 432 });
  const svgMono = makeMonochromeSpiral({ width: 432, height: 432, outerFrac: 0.28, strokeFrac: 0.12 });
  const svgSplash = makeSplashMark({ size: 1024 });

  await fs.writeFile(path.join(brandDir, "icon.svg"), svgIcon, "utf8");
  await fs.writeFile(path.join(brandDir, "android-foreground.svg"), svgForeground, "utf8");
  await fs.writeFile(path.join(brandDir, "android-background.svg"), svgBackground, "utf8");
  await fs.writeFile(path.join(brandDir, "android-monochrome.svg"), svgMono, "utf8");
  await fs.writeFile(path.join(brandDir, "splash-mark.svg"), svgSplash, "utf8");

  // Generate PNGs expected by current Expo config paths.
  await writePng(path.join(outDir, "icon.png"), svgIcon, 1024, 1024);
  await writePng(path.join(outDir, "android-icon-foreground.png"), svgForeground, 432, 432);
  await writePng(path.join(outDir, "android-icon-background.png"), svgBackground, 432, 432);
  await writePng(path.join(outDir, "android-icon-monochrome.png"), svgMono, 432, 432);

  // Splash logo mark (used by expo-splash-screen plugin)
  await writePng(path.join(outDir, "splash-icon.png"), svgSplash, 1024, 1024);

  // Web favicon
  const faviconSvg = makeLogoSpiral({ width: 256, height: 256, withBackground: true });
  await writePng(path.join(outDir, "favicon.png"), faviconSvg, 48, 48);

  // eslint-disable-next-line no-console
  console.log("Branding assets generated in assets/images and sources saved in assets/branding");
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exitCode = 1;
});


