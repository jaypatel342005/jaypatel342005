import fs from "node:fs/promises";
import path from "node:path";
import subsetFont from "subset-font";

export class FontSubsetter {
  constructor(fontsDir) {
    this.fontsDir = fontsDir;
    this.regularBuffer = null;
    this.boldBuffer = null;
    this.cache = new Map();
  }

  async init() {
    if (!this.regularBuffer) {
      this.regularBuffer = await fs.readFile(path.join(this.fontsDir, "JetBrainsMono-Regular.ttf"));
    }
    if (!this.boldBuffer) {
      this.boldBuffer = await fs.readFile(path.join(this.fontsDir, "JetBrainsMono-Bold.ttf"));
    }
  }

  /**
   * Subset a font weight to only the unique characters used in a single SVG card.
   */
  async subsetWeight(weight, text) {
    await this.init();
    const uniqueChars = [...new Set([...text])].sort().join("");
    if (!uniqueChars) return null;

    const cacheKey = `${weight}:${uniqueChars}`;
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }

    const srcBuffer = weight === 700 ? this.boldBuffer : this.regularBuffer;
    const subsetBuf = await subsetFont(srcBuffer, uniqueChars, { targetFormat: "woff2" });
    const base64 = subsetBuf.toString("base64");
    this.cache.set(cacheKey, base64);
    return base64;
  }

  /**
   * Build @font-face CSS declarations for the characters actually rendered on a card.
   */
  async buildFontFaceCss({ regular = "", bold = "" }) {
    const blocks = [];

    const regBase64 = await this.subsetWeight(400, regular);
    if (regBase64) {
      blocks.push(
        `@font-face { font-family: 'JetBrains Mono'; font-style: normal; font-weight: 400; src: url('data:font/woff2;base64,${regBase64}') format('woff2'); }`
      );
    }

    const boldBase64 = await this.subsetWeight(700, bold);
    if (boldBase64) {
      blocks.push(
        `@font-face { font-family: 'JetBrains Mono'; font-style: normal; font-weight: 700; src: url('data:font/woff2;base64,${boldBase64}') format('woff2'); }`
      );
    }

    return blocks.join("\n    ");
  }
}

/**
 * Helper to track exact Regular and Bold characters used while assembling an SVG card.
 */
export function createCharTracker() {
  const buckets = { regular: "", bold: "" };
  return {
    track(text, weight = 400) {
      const str = String(text ?? "");
      if (weight >= 600) {
        buckets.bold += str;
      } else {
        buckets.regular += str;
      }
      return str;
    },
    getChars() {
      return buckets;
    }
  };
}
