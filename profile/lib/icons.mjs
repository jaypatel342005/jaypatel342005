import * as simpleIcons from "simple-icons";

const ICON_ALIASES = {
  "scikit-learn": "scikitlearn",
  scikitlearn: "scikitlearn",
  "next.js": "nextdotjs",
  nextjs: "nextdotjs",
  "node.js": "nodedotjs",
  nodejs: "nodedotjs",
  "c++": "cplusplus",
  "c#": "csharp",
  "asp.net": "dotnet",
  "asp.net core": "dotnet",
  tailwind: "tailwindcss",
  "tailwind css": "tailwindcss",
  postgres: "postgresql",
  vs: "visualstudiocode",
  vscode: "visualstudiocode",
  "vs code": "visualstudiocode",
  js: "javascript",
  ts: "typescript"
};

const SIMPLE_ICONS_BY_NORM = new Map();
for (const [exportKey, icon] of Object.entries(simpleIcons)) {
  if (!exportKey.startsWith("si") || !icon || typeof icon !== "object" || !icon.path) continue;
  SIMPLE_ICONS_BY_NORM.set(icon.slug.toLowerCase(), icon);
  const titleNorm = icon.title.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!SIMPLE_ICONS_BY_NORM.has(titleNorm)) {
    SIMPLE_ICONS_BY_NORM.set(titleNorm, icon);
  }
}

const LINE_ICONS = {
  linkedin: {
    hex: "0A66C2",
    inner: `
      <rect x="3" y="3" width="18" height="18" rx="3.5" fill="none" stroke="currentColor" stroke-width="1.8"/>
      <circle cx="8" cy="8.2" r="1.1" fill="currentColor"/>
      <line x1="8" y1="11" x2="8" y2="16.5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
      <path d="M12 16.5V11M12 13.2c0-1.4 1.1-2.2 2.3-2.2 1.3 0 2.2.9 2.2 2.4v3.1" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
    `
  },
  email: {
    hex: "A78BFA",
    inner: `
      <rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/>
      <path d="M4 6.5l8 6 8-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    `
  },
  mail: {
    hex: "A78BFA",
    inner: `
      <rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/>
      <path d="M4 6.5l8 6 8-6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    `
  },
  java: {
    hex: "EA8C2A",
    inner: `
      <path d="M5 11h10v4a5 5 0 0 1-10 0v-4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M15 12h1.8a2.2 2.2 0 0 1 0 4.4H15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M8 7.5c0-1.3 1.5-1.5 1.5-2.8M11.5 7.5c0-1.3 1.5-1.5 1.5-2.8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
      <line x1="4.5" y1="20.5" x2="16.5" y2="20.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
    `
  },
  fallback: {
    hex: "D7FF3C",
    inner: `
      <path d="M8.5 8L4 12l4.5 4M15.5 8L20 12l-4.5 4M13.5 6.5l-3 11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>
    `
  }
};

/**
 * Resolve brand metadata (official hex color and SVG vector path or line-icon fallback).
 */
export function getIconInfo(name) {
  const raw = String(name ?? "").trim();
  const lower = raw.toLowerCase();
  const norm = ICON_ALIASES[lower] || lower.replace(/[^a-z0-9]/g, "");

  if (LINE_ICONS[lower] || LINE_ICONS[norm]) {
    const entry = LINE_ICONS[lower] || LINE_ICONS[norm];
    return { hex: `#${entry.hex}`, isLine: true, lineInner: entry.inner };
  }

  const siIcon = SIMPLE_ICONS_BY_NORM.get(norm);
  if (siIcon) {
    // Brighten pure-black or very dark brand icons (Next.js, Flask, GitHub) for dark squircle tiles
    const darkLogos = new Set(["000000", "181717", "010101", "111111"]);
    const hex = darkLogos.has(siIcon.hex.toUpperCase()) ? "#F8FAFC" : `#${siIcon.hex}`;
    return { hex, isLine: false, path: siIcon.path };
  }

  return { hex: "#D7FF3C", isLine: true, lineInner: LINE_ICONS.fallback.inner };
}

/**
 * Render an icon scaled inside a 24x24 box.
 */
export function renderIconSvg(name, { x = 0, y = 0, size = 24, color } = {}) {
  const info = getIconInfo(name);
  const fill = color || info.hex;
  const scale = size / 24;

  if (info.isLine) {
    return `<g transform="translate(${x}, ${y}) scale(${scale})" style="color:${fill}">${info.lineInner}</g>`;
  }
  return `<g transform="translate(${x}, ${y}) scale(${scale})"><path d="${info.path}" fill="${fill}"/></g>`;
}
