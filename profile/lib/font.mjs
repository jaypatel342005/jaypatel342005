import fs from "node:fs/promises";
import path from "node:path";
import subsetFont from "subset-font";

export class FontSubsetter {
  constructor(fontsDir) {
    this.fontsDir = fontsDir;
    this.buffers = new Map();
    this.cache = new Map();
  }

  async loadFont(fileName) {
    if (!this.buffers.has(fileName)) {
      this.buffers.set(fileName, await fs.readFile(path.join(this.fontsDir, fileName)));
    }
    return this.buffers.get(fileName);
  }

  /**
   * Subset a static font file to only the unique characters used in a single SVG card.
   */
  async subset(fileName, text) {
    const uniqueChars = [...new Set([...String(text || "")])].sort().join("");
    if (!uniqueChars) return null;

    const cacheKey = `${fileName}:${uniqueChars}`;
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }

    const srcBuffer = await this.loadFont(fileName);
    const subsetBuf = await subsetFont(srcBuffer, uniqueChars, { targetFormat: "woff2" });
    const base64 = subsetBuf.toString("base64");
    this.cache.set(cacheKey, base64);
    return base64;
  }

  /**
   * Build @font-face CSS declarations for static Space Grotesk, Inter, and JetBrains Mono subsets.
   */
  async buildFontFaceCss({ space = "", inter400 = "", inter600 = "", mono400 = "", mono700 = "" }) {
    const blocks = [];

    const spaceB64 = await this.subset("SpaceGrotesk-Bold.ttf", space);
    if (spaceB64) {
      blocks.push(
        `@font-face { font-family: 'Space Grotesk'; font-style: normal; font-weight: 700; src: url('data:font/woff2;base64,${spaceB64}') format('woff2'); }`
      );
    }

    const interRegB64 = await this.subset("Inter-Regular.woff2", inter400);
    if (interRegB64) {
      blocks.push(
        `@font-face { font-family: 'Inter'; font-style: normal; font-weight: 400; src: url('data:font/woff2;base64,${interRegB64}') format('woff2'); }`
      );
    }

    const interSemiB64 = await this.subset("Inter-SemiBold.woff2", inter600);
    if (interSemiB64) {
      blocks.push(
        `@font-face { font-family: 'Inter'; font-style: normal; font-weight: 700; src: url('data:font/woff2;base64,${interSemiB64}') format('woff2'); }`
      );
    }

    const monoRegB64 = await this.subset("JetBrainsMono-Regular.ttf", mono400);
    if (monoRegB64) {
      blocks.push(
        `@font-face { font-family: 'JetBrains Mono'; font-style: normal; font-weight: 400; src: url('data:font/woff2;base64,${monoRegB64}') format('woff2'); }`
      );
    }

    const monoBoldB64 = await this.subset("JetBrainsMono-Bold.ttf", mono700);
    if (monoBoldB64) {
      blocks.push(
        `@font-face { font-family: 'JetBrains Mono'; font-style: normal; font-weight: 700; src: url('data:font/woff2;base64,${monoBoldB64}') format('woff2'); }`
      );
    }

    return blocks.join("\n    ");
  }
}

/**
 * Track exact characters rendered per font family and weight inside an SVG card.
 */
export function createCharTracker() {
  const buckets = { space: "", inter400: "", inter600: "", mono400: "", mono700: "" };
  return {
    trackSpace(text) {
      const s = String(text ?? "");
      buckets.space += s;
      return s;
    },
    trackInter(text, weight = 400) {
      const s = String(text ?? "");
      if (weight >= 600) buckets.inter600 += s;
      else buckets.inter400 += s;
      return s;
    },
    track(text, weight = 400) {
      const s = String(text ?? "");
      if (weight >= 600) buckets.mono700 += s;
      else buckets.mono400 += s;
      return s;
    },
    getChars() {
      return buckets;
    }
  };
}
