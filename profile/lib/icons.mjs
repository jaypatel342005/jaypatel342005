import * as simpleIcons from "simple-icons";

const ICON_ALIASES = {
  "scikit-learn": "scikitlearn",
  scikitlearn: "scikitlearn",
  "next.js": "nextdotjs",
  nextjs: "nextdotjs",
  "node.js": "nodedotjs",
  nodejs: "nodedotjs",
  css3: "css",
  "c++": "cplusplus",
  "c#": "csharp",
  "asp.net": "dotnet",
  "asp.net core": "dotnet",
  tailwind: "tailwindcss",
  "tailwind css": "tailwindcss",
  postgres: "postgresql",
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
  globe: {
    hex: "D7FF3C",
    inner: `
      <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/>
      <ellipse cx="12" cy="12" rx="4" ry="9" fill="none" stroke="currentColor" stroke-width="1.6"/>
      <line x1="3.5" y1="9" x2="20.5" y2="9" stroke="currentColor" stroke-width="1.5"/>
      <line x1="3.5" y1="15" x2="20.5" y2="15" stroke="currentColor" stroke-width="1.5"/>
    `
  },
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
  java: {
    hex: "F59E0B",
    inner: `
      <path d="M5 11h10v4a5 5 0 0 1-10 0v-4z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>
      <path d="M15 12h1.8a2.2 2.2 0 0 1 0 4.4H15" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M8 7.5c0-1.3 1.5-1.5 1.5-2.8M11.5 7.5c0-1.3 1.5-1.5 1.5-2.8" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/>
      <line x1="4.5" y1="20.5" x2="16.5" y2="20.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>
    `
  },
  sql: {
    hex: "38BDF8",
    inner: `
      <ellipse cx="12" cy="6.5" rx="7" ry="2.8" fill="none" stroke="currentColor" stroke-width="1.8"/>
      <path d="M5 6.5v11c0 1.55 3.13 2.8 7 2.8s7-1.25 7-2.8v-11" fill="none" stroke="currentColor" stroke-width="1.8"/>
      <path d="M5 12c0 1.55 3.13 2.8 7 2.8s7-1.25 7-2.8" fill="none" stroke="currentColor" stroke-width="1.6"/>
    `
  },
  vscode: {
    hex: "007ACC",
    inner: `
      <path d="M16.5 3.5L20 5.2v13.6l-3.5 1.7-8.5-7.8-3.8 3-1.7-1.3 3.3-2.9-3.3-2.9 1.7-1.3 3.8 3 8.5-7.8z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
      <line x1="16.5" y1="4.5" x2="16.5" y2="19.5" stroke="currentColor" stroke-width="1.6"/>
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
    let r = parseInt(siIcon.hex.slice(0, 2), 16);
    let g = parseInt(siIcon.hex.slice(2, 4), 16);
    let b = parseInt(siIcon.hex.slice(4, 6), 16);
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    const sat = Math.max(r, g, b) - Math.min(r, g, b);

    let hex = `#${siIcon.hex}`;
    if (lum < 90) {
      if (sat < 20) {
        hex = "#F8FAFC";
      } else {
        // Lift dark colored brand marks (e.g. Pandas, NumPy, CSS3) so they pop cleanly on dark tiles
        const boost = 140 / Math.max(20, lum);
        r = Math.min(255, Math.round(r * boost + 45));
        g = Math.min(255, Math.round(g * boost + 45));
        b = Math.min(255, Math.round(b * boost + 55));
        hex = `#${r.toString(16).padStart(2, "0")}${g.toString(16).padStart(2, "0")}${b.toString(16).padStart(2, "0")}`;
      }
    }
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
