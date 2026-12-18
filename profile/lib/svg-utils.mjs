import crypto from "node:crypto";

/**
 * Escape text for safe XML / SVG interpolation.
 */
export function escXml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/**
 * Deterministic 7-character git-like short SHA derived from commit text.
 */
export function shortHash(text) {
  return crypto.createHash("sha1").update(String(text)).digest("hex").slice(0, 7);
}

/**
 * Wrap prose into at most `maxLines` lines fitting `maxChars` per line.
 */
export function wrapText(text, maxChars = 54, maxLines = 2) {
  const words = String(text ?? "").trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let current = "";

  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (next.length <= maxChars) {
      current = next;
    } else {
      if (current) lines.push(current);
      if (lines.length === maxLines) {
        current = "";
        break;
      }
      current = word;
    }
  }

  if (current && lines.length < maxLines) {
    lines.push(current);
  }

  // Ellipsize last line if input overflowed
  const joinedLen = lines.join(" ").length;
  if (words.join(" ").length > joinedLen && lines.length > 0) {
    const lastIdx = lines.length - 1;
    let last = lines[lastIdx];
    if (last.length >= maxChars - 1) {
      last = last.slice(0, maxChars - 1).trimEnd();
    }
    lines[lastIdx] = `${last}...`;
  }

  return lines;
}

/**
 * Format integer with commas.
 */
export function formatNum(n) {
  return Number(n || 0).toLocaleString("en-US");
}

/**
 * Format YYYY-MM-DD as "MMM D, YYYY" or "MMM D".
 */
export function formatShortDate(isoDate, includeYear = false) {
  if (!isoDate) return "";
  const [y, m, d] = isoDate.split("-").map(Number);
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const label = `${months[(m - 1) % 12]} ${d}`;
  return includeYear ? `${label}, ${y}` : label;
}

/**
 * Map numeric stats to 1..9 stacked blocks on a log10 scale so small numbers still register clearly.
 */
export function logBlockCount(value, maxBlocks = 9) {
  const v = Number(value) || 0;
  if (v <= 0) return 1;
  return Math.max(2, Math.min(maxBlocks, Math.round(1.5 + Math.log10(v) * 2.3)));
}

/**
 * Shared reduced-motion rule ensuring the resting SVG state is shown with zero movement.
 */
export const REDUCED_MOTION_CSS = `
    @media (prefers-reduced-motion: reduce) {
      * {
        animation: none !important;
        transition: none !important;
      }
    }
`;
