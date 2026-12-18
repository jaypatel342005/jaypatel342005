import { createCharTracker } from "./font.mjs";
import { renderIconSvg } from "./icons.mjs";
import { buildNameGrid } from "./pixel-font.mjs";
import { computeLanguageGrid, computeStreaks } from "./sample-data.mjs";
import {
  REDUCED_MOTION_CSS,
  escXml,
  formatNum,
  formatShortDate,
  logBlockCount,
  shortHash,
  wrapText
} from "./svg-utils.mjs";

const CYCLE = "12s";

/**
 * Wrap card SVG content with subsetted JetBrains Mono @font-face, shared animations, and card frame.
 */
async function wrapSvgCard({
  width,
  height,
  theme,
  fontSubsetter,
  tracker,
  extraCss = "",
  body
}) {
  const fontCss = await fontSubsetter.buildFontFaceCss(tracker.getChars());

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none" role="img">
  <style>
    ${fontCss}
    .mono { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; }
    .sq { transform-box: fill-box; transform-origin: center; }
    @keyframes popIn {
      0% { opacity: 0; transform: scale(0.35); }
      4% { opacity: 1; transform: scale(1.06); }
      7% { opacity: 1; transform: scale(1); }
      83% { opacity: 1; transform: scale(1); }
      89% { opacity: 0; transform: scale(0.35); }
      100% { opacity: 0; transform: scale(0.35); }
    }
    @keyframes fadeSlide {
      0% { opacity: 0; transform: translateY(6px); }
      5% { opacity: 1; transform: translateY(0); }
      83% { opacity: 1; transform: translateY(0); }
      89% { opacity: 0; transform: translateY(4px); }
      100% { opacity: 0; transform: translateY(4px); }
    }
    ${extraCss}
    ${REDUCED_MOTION_CSS}
  </style>
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="16" fill="${theme.card}" stroke="${theme.border}" stroke-width="1.5"/>
  ${body}
</svg>
`;
}

/**
 * Render a small "Sample data" pill badge when live GitHub data is unavailable.
 */
function renderSampleBadge(x, y, theme, tracker) {
  const label = tracker.track("Sample data", 700);
  return `
    <g transform="translate(${x}, ${y})">
      <rect x="0" y="0" width="106" height="24" rx="6" fill="${theme.pillBg}" stroke="${theme.border}" stroke-width="1"/>
      <rect x="8" y="8" width="8" height="8" rx="2" fill="${theme.squares[3]}"/>
      <text x="22" y="16" class="mono" font-size="11" font-weight="700" fill="${theme.secondaryText}">${escXml(label)}</text>
    </g>
  `;
}

/**
 * 1. Header Card (1280 x 420)
 */
export async function renderHeaderCard({ config, portrait, theme, fontSubsetter }) {
  const width = 1280;
  const height = 420;
  const tracker = createCharTracker();

  // Left: 40x40 portrait mosaic
  const cellSize = 7.5;
  const cellGap = 1.5;
  const pitch = cellSize + cellGap;
  const gridOriginX = 38;
  const gridOriginY = 31;

  const portraitSquares = [];
  for (let r = 0; r < portrait.size; r++) {
    for (let c = 0; c < portrait.size; c++) {
      const level = portrait.grid[r * portrait.size + c];
      const x = (gridOriginX + c * pitch).toFixed(1);
      const y = (gridOriginY + r * pitch).toFixed(1);

      if (level === 0) {
        portraitSquares.push(
          `<rect x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="1.8" fill="${theme.squares[0]}" opacity="0.55"/>`
        );
      } else {
        const fill = theme.portraitShades[level - 1];
        const delay = ((r + c) * 0.017).toFixed(3);
        portraitSquares.push(
          `<rect class="sq p-sq" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="1.8" fill="${fill}"/>`
        );
      }
    }
  }

  // Right: 5x7 pixel-font name grid
  const nameGrid = buildNameGrid(config.shortName, 49, 11);
  const namePitch = 15.6;
  const nameCell = 13.0;
  const nameW = nameGrid.cols * namePitch - (namePitch - nameCell);
  const rightAreaX = 434;
  const rightAreaW = width - rightAreaX - 38;
  const nameOriginX = rightAreaX + Math.max(0, (rightAreaW - nameW) / 2);
  const nameOriginY = 44;

  const sweepPeak = theme.mode === "light" ? "#FF5A5E" : "#FFB5B2";
  const litRest = theme.mode === "light" ? theme.squares[4] : theme.squares[4];
  const litPre = theme.squares[3];

  const nameSquares = [];
  for (const cell of nameGrid.cells) {
    const x = (nameOriginX + cell.col * namePitch).toFixed(1);
    const y = (nameOriginY + cell.row * namePitch).toFixed(1);
    const delay = (cell.col * 0.025).toFixed(3);

    if (cell.active) {
      nameSquares.push(
        `<rect class="sq lit-${cell.initialLevel}" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${nameCell}" height="${nameCell}" rx="2.6" fill="${litRest}"/>`
      );
    } else {
      const cls = cell.initialLevel === 0 ? "bg-0" : `bg-${cell.initialLevel}`;
      nameSquares.push(
        `<rect class="sq ${cls}" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${nameCell}" height="${nameCell}" rx="2.6" fill="${theme.squares[0]}"/>`
      );
    }
  }

  // Role, location, username underneath
  const roleText = tracker.track(config.role, 700);
  const locationText = tracker.track(config.location, 400);
  const handleText = tracker.track(`@${config.username}`, 700);

  const infoX = rightAreaX + 8;
  const roleY = 266;
  const metaY = 308;

  // Decorative 8-square status bar at bottom right
  const barSquares = Array.from({ length: 12 }, (_, i) => {
    const bx = infoX + i * 16;
    const shade = theme.squares[Math.min(4, Math.floor((i / 11) * 4) + 1)];
    const d = (0.8 + i * 0.06).toFixed(2);
    return `<rect class="sq p-sq" style="animation-delay:${d}s" x="${bx}" y="352" width="11" height="11" rx="2.2" fill="${shade}"/>`;
  }).join("");

  const litKeyframes = theme.squares
    .map(
      (initColor, k) => `
    @keyframes litCell${k} {
      0%, 5% { fill: ${initColor}; transform: scale(1); }
      10% { fill: ${litPre}; transform: scale(1.12); }
      15% { fill: ${litRest}; transform: scale(1); }
      25% { fill: ${sweepPeak}; transform: scale(1.09); }
      33% { fill: ${litRest}; transform: scale(1); }
      83% { fill: ${litRest}; transform: scale(1); opacity: 1; }
      89% { fill: ${theme.squares[0]}; transform: scale(0.7); opacity: 0.4; }
      94%, 100% { fill: ${initColor}; transform: scale(1); opacity: 1; }
    }
    .lit-${k} { animation: litCell${k} ${CYCLE} infinite both; }`
    )
    .join("\n");

  const bgKeyframes = theme.squares
    .map((initColor, k) =>
      k === 0
        ? `
    @keyframes bgCell0 {
      0%, 83% { fill: ${theme.squares[0]}; opacity: 0.75; }
      89% { opacity: 0.35; }
      94%, 100% { fill: ${theme.squares[0]}; opacity: 0.75; }
    }
    .bg-0 { animation: bgCell0 ${CYCLE} infinite both; }`
        : `
    @keyframes bgCell${k} {
      0%, 5% { fill: ${initColor}; opacity: 1; }
      11%, 83% { fill: ${theme.squares[0]}; opacity: 0.75; }
      89% { opacity: 0.35; }
      94%, 100% { fill: ${initColor}; opacity: 1; }
    }
    .bg-${k} { animation: bgCell${k} ${CYCLE} infinite both; }`
    )
    .join("\n");

  const extraCss = `
    .p-sq { animation: popIn ${CYCLE} infinite both; }
    .meta-line { animation: fadeSlide ${CYCLE} 0.35s infinite both; }
    ${litKeyframes}
    ${bgKeyframes}
  `;

  const body = `
    <rect x="${gridOriginX - 10}" y="${gridOriginY - 10}" width="${(40 * pitch - cellGap + 20).toFixed(1)}" height="${(40 * pitch - cellGap + 20).toFixed(1)}" rx="12" fill="${theme.tileBg}" stroke="${theme.border}" stroke-width="1"/>
    ${portraitSquares.join("\n    ")}
    ${nameSquares.join("\n    ")}
    <g class="meta-line">
      <rect x="${infoX}" y="${roleY - 14}" width="12" height="12" rx="2.5" fill="${theme.accent}"/>
      <text x="${infoX + 22}" y="${roleY}" class="mono" font-size="18.5" font-weight="700" fill="${theme.text}">${escXml(roleText)}</text>
      <g transform="translate(${infoX}, ${metaY - 15})">
        <path d="M9 1.5a5.5 5.5 0 0 0-5.5 5.5c0 4.1 5.5 9.5 5.5 9.5s5.5-5.4 5.5-9.5A5.5 5.5 0 0 0 9 1.5Zm0 7.5a2 2 0 1 1 0-4 2 2 0 0 1 0 4Z" fill="${theme.secondaryText}"/>
      </g>
      <text x="${infoX + 24}" y="${metaY}" class="mono" font-size="15" font-weight="400" fill="${theme.secondaryText}">${escXml(locationText)}</text>
      <rect x="${width - 210}" y="${metaY - 19}" width="172" height="28" rx="7" fill="${theme.pillBg}" stroke="${theme.border}" stroke-width="1"/>
      <text x="${width - 124}" y="${metaY}" text-anchor="middle" class="mono" font-size="13.5" font-weight="700" fill="${theme.accent}">${escXml(handleText)}</text>
    </g>
    ${barSquares}
  `;

  return wrapSvgCard({ width, height, theme, fontSubsetter, tracker, extraCss, body });
}

/**
 * 2. About Card (1280 x 304) — git log --graph panel
 */
export async function renderAboutCard({ config, theme, fontSubsetter }) {
  const width = 1280;
  const height = 304;
  const tracker = createCharTracker();

  const headerCmd = tracker.track("$ git log --graph --oneline -n 4", 700);
  const commits = (config.about || []).slice(0, 4);

  const startY = 104;
  const rowStep = 50;
  const branchX = 56;
  const lineEndY = startY + Math.max(0, commits.length - 1) * rowStep;
  const lineLen = Math.max(1, lineEndY - startY);

  const rowsSvg = commits
    .map((item, idx) => {
      const cy = startY + idx * rowStep;
      const hash = tracker.track(shortHash(`${item.message}|${item.date}`), 700);
      const isHead = idx === 0;
      const headTag = isHead ? tracker.track("(HEAD -> main)", 700) : "";
      const msg = tracker.track(item.message, 400);
      const date = tracker.track(item.date, 400);
      const delay = (0.18 + idx * 0.34).toFixed(2);

      const nodeColor = isHead ? theme.accent : theme.squares[2];
      const msgX = isHead ? 302 : 164;

      return `
        <g class="commit-row" style="animation-delay:${delay}s">
          <rect x="${branchX - 7}" y="${cy - 7}" width="14" height="14" rx="3.2" fill="${nodeColor}" stroke="${theme.card}" stroke-width="2"/>
          <text x="82" y="${cy + 5}" class="mono" font-size="14.5" font-weight="700" fill="${theme.accent}">${escXml(hash)}</text>
          ${
            isHead
              ? `<rect x="156" y="${cy - 13}" width="136" height="24" rx="6" fill="${theme.pillBg}" stroke="${theme.border}" stroke-width="1"/>
                 <text x="224" y="${cy + 4}" text-anchor="middle" class="mono" font-size="12.5" font-weight="700" fill="${theme.accent}">${escXml(headTag)}</text>`
              : ""
          }
          <text x="${msgX}" y="${cy + 5}" class="mono" font-size="14.5" font-weight="400" fill="${theme.text}">${escXml(msg)}</text>
          <text x="${width - 42}" y="${cy + 5}" text-anchor="end" class="mono" font-size="13.5" font-weight="400" fill="${theme.secondaryText}">${escXml(date)}</text>
        </g>
      `;
    })
    .join("\n");

  const extraCss = `
    @keyframes drawBranch {
      0% { stroke-dashoffset: ${lineLen}; }
      20% { stroke-dashoffset: 0; }
      83% { stroke-dashoffset: 0; }
      90% { stroke-dashoffset: ${lineLen}; }
      100% { stroke-dashoffset: ${lineLen}; }
    }
    .branch-line {
      stroke-dasharray: ${lineLen};
      stroke-dashoffset: 0;
      animation: drawBranch ${CYCLE} infinite both;
    }
    .commit-row { animation: fadeSlide ${CYCLE} infinite both; }
  `;

  const body = `
    <rect x="0.75" y="0.75" width="${width - 1.5}" height="52" rx="16" fill="${theme.tileBg}"/>
    <rect x="0.75" y="34" width="${width - 1.5}" height="19" fill="${theme.tileBg}"/>
    <line x1="1" y1="53" x2="${width - 1}" y2="53" stroke="${theme.border}" stroke-width="1.2"/>
    <text x="38" y="33" class="mono" font-size="14.5" font-weight="700" fill="${theme.text}">${escXml(headerCmd)}</text>
    <rect x="${width - 84}" y="20" width="12" height="12" rx="2.5" fill="${theme.squares[1]}"/>
    <rect x="${width - 66}" y="20" width="12" height="12" rx="2.5" fill="${theme.squares[2]}"/>
    <rect x="${width - 48}" y="20" width="12" height="12" rx="2.5" fill="${theme.squares[3]}"/>
    <line class="branch-line" x1="${branchX}" y1="${startY}" x2="${branchX}" y2="${lineEndY}" stroke="${theme.squares[3]}" stroke-width="3" stroke-linecap="round"/>
    ${rowsSvg}
  `;

  return wrapSvgCard({ width, height, theme, fontSubsetter, tracker, extraCss, body });
}

/**
 * 3. Stack Card (1280 x 368 or 224) — 8 square tiles per row, flipping in one by one
 */
export async function renderStackCard({ config, theme, fontSubsetter }) {
  const tools = (config.stack || []).slice(0, 16);
  const cols = 8;
  const rows = Math.max(1, Math.ceil(tools.length / cols));
  const tileSize = 128;
  const gap = 20;
  const totalGridW = cols * tileSize + (cols - 1) * gap;
  const startX = (1280 - totalGridW) / 2;
  const startY = 72;
  const width = 1280;
  const height = startY + rows * tileSize + (rows - 1) * gap + 34;

  const tracker = createCharTracker();
  const titleText = tracker.track("TECH STACK", 700);
  const countText = tracker.track(`${tools.length} TOOLS`, 700);

  const tilesSvg = tools
    .map((tool, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const tx = startX + col * (tileSize + gap);
      const ty = startY + row * (tileSize + gap);
      const delay = (i * 0.1).toFixed(2);
      const label = tracker.track(tool, 700);
      const iconColor = theme.mode === "light" ? theme.text : theme.text;
      const cornerColor = theme.squares[(i % 3) + 2];

      return `
        <g class="sq tile-flip" style="animation-delay:${delay}s" transform="translate(${tx}, ${ty})">
          <rect x="0" y="0" width="${tileSize}" height="${tileSize}" rx="12" fill="${theme.tileBg}" stroke="${theme.border}" stroke-width="1.4"/>
          <rect x="${tileSize - 16}" y="10" width="6" height="6" rx="1.5" fill="${cornerColor}"/>
          ${renderIconSvg(tool, { x: (tileSize - 40) / 2, y: 26, size: 40, color: iconColor })}
          <text x="${tileSize / 2}" y="98" text-anchor="middle" class="mono" font-size="13" font-weight="700" fill="${theme.text}">${escXml(label)}</text>
        </g>
      `;
    })
    .join("\n");

  const extraCss = `
    @keyframes tileFlip {
      0% { opacity: 0; transform: perspective(500px) rotateY(88deg) scale(0.86); }
      6% { opacity: 1; transform: perspective(500px) rotateY(-6deg) scale(1.02); }
      9% { opacity: 1; transform: perspective(500px) rotateY(0deg) scale(1); }
      83% { opacity: 1; transform: perspective(500px) rotateY(0deg) scale(1); }
      89% { opacity: 0; transform: perspective(500px) rotateY(-88deg) scale(0.86); }
      100% { opacity: 0; transform: perspective(500px) rotateY(-88deg) scale(0.86); }
    }
    .tile-flip { animation: tileFlip ${CYCLE} infinite both; }
  `;

  const body = `
    <rect x="38" y="25" width="12" height="12" rx="2.5" fill="${theme.accent}"/>
    <text x="58" y="36" class="mono" font-size="15" font-weight="700" fill="${theme.text}">${escXml(titleText)}</text>
    <rect x="${width - 134}" y="19" width="96" height="24" rx="6" fill="${theme.pillBg}" stroke="${theme.border}" stroke-width="1"/>
    <text x="${width - 86}" y="35" text-anchor="middle" class="mono" font-size="11.5" font-weight="700" fill="${theme.secondaryText}">${escXml(countText)}</text>
    ${tilesSvg}
  `;

  return wrapSvgCard({ width, height, theme, fontSubsetter, tracker, extraCss, body });
}

/**
 * 4. Stats Card (630 x 340) — half width, log-scale stacked block towers dropping in
 */
export async function renderStatsCard({ data, theme, fontSubsetter }) {
  const width = 630;
  const height = 340;
  const tracker = createCharTracker();

  const titleText = tracker.track("GITHUB STATS", 700);
  const sampleBadge = data.isSample ? renderSampleBadge(width - 134, 20, theme, tracker) : "";

  const stats = data.stats || {};
  const metrics = [
    { label: "Commits", value: stats.commits ?? 0 },
    { label: "PRs", value: stats.pullRequests ?? 0 },
    { label: "Issues", value: stats.issues ?? 0 },
    { label: "Stars", value: stats.stars ?? 0 },
    { label: "Repos", value: stats.repos ?? 0 }
  ];

  const colSpacing = 112;
  const firstColCenter = 86;
  const baseLineY = 278;
  const blockSize = 18;
  const blockGap = 4;
  const blockPitch = blockSize + blockGap;
  const maxBlocks = 9;

  const towersSvg = metrics
    .map((m, colIdx) => {
      const cx = firstColCenter + colIdx * colSpacing;
      const bx = cx - blockSize / 2;
      const count = logBlockCount(m.value, maxBlocks);
      const valText = tracker.track(formatNum(m.value), 700);
      const labelText = tracker.track(m.label, 400);

      // Faint slot markers only up to this tower's height so the top number sits in clean space
      const slots = Array.from({ length: count }, (_, s) => {
        const sy = baseLineY - (s + 1) * blockPitch;
        return `<rect x="${bx}" y="${sy}" width="${blockSize}" height="${blockSize}" rx="3.2" fill="${theme.squares[0]}" opacity="0.55"/>`;
      }).join("");

      const blocks = Array.from({ length: count }, (_, b) => {
        const by = baseLineY - (b + 1) * blockPitch;
        const shadeIdx = m.value === 0 ? 0 : Math.min(4, 1 + Math.floor((b / Math.max(1, count - 1)) * 3.4));
        const delay = (colIdx * 0.16 + b * 0.08).toFixed(2);
        return `<rect class="sq block-drop" style="animation-delay:${delay}s" x="${bx}" y="${by}" width="${blockSize}" height="${blockSize}" rx="3.2" fill="${theme.squares[shadeIdx]}"/>`;
      }).join("");

      const topY = baseLineY - count * blockPitch - 10;
      const numDelay = (colIdx * 0.16 + count * 0.08 + 0.06).toFixed(2);

      return `
        <g>
          ${slots}
          ${blocks}
          <text class="mono stat-num" style="animation-delay:${numDelay}s" x="${cx}" y="${topY}" text-anchor="middle" font-size="14.5" font-weight="700" fill="${theme.text}">${escXml(valText)}</text>
          <text x="${cx}" y="${baseLineY + 24}" text-anchor="middle" class="mono" font-size="13" font-weight="400" fill="${theme.secondaryText}">${escXml(labelText)}</text>
        </g>
      `;
    })
    .join("\n");

  const extraCss = `
    @keyframes dropBlock {
      0% { opacity: 0; transform: translateY(-28px) scale(0.75); }
      5% { opacity: 1; transform: translateY(2px) scale(1.03); }
      8% { opacity: 1; transform: translateY(0) scale(1); }
      83% { opacity: 1; transform: translateY(0) scale(1); }
      89% { opacity: 0; transform: translateY(10px) scale(0.6); }
      100% { opacity: 0; transform: translateY(10px) scale(0.6); }
    }
    .block-drop { animation: dropBlock ${CYCLE} infinite both; }
    .stat-num { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; animation: fadeSlide ${CYCLE} infinite both; }
  `;

  const body = `
    <rect x="28" y="25" width="12" height="12" rx="2.5" fill="${theme.accent}"/>
    <text x="48" y="36" class="mono" font-size="15" font-weight="700" fill="${theme.text}">${escXml(titleText)}</text>
    ${sampleBadge}
    <line x1="28" y1="${baseLineY + 2}" x2="${width - 28}" y2="${baseLineY + 2}" stroke="${theme.border}" stroke-width="1.2"/>
    ${towersSvg}
  `;

  return wrapSvgCard({ width, height, theme, fontSubsetter, tracker, extraCss, body });
}

/**
 * 5. Languages Card (630 x 340) — half width, 10x10 square waffle grid (1% each) + legend
 */
export async function renderLanguagesCard({ data, theme, fontSubsetter }) {
  const width = 630;
  const height = 340;
  const tracker = createCharTracker();

  const titleText = tracker.track("TOP LANGUAGES", 700);
  const sampleBadge = data.isSample ? renderSampleBadge(width - 134, 20, theme, tracker) : "";

  const slices = computeLanguageGrid(data.languages, 5);
  const cells = [];
  slices.forEach((slice, sIdx) => {
    const color = theme.langColors[sIdx % theme.langColors.length];
    for (let k = 0; k < slice.percent; k++) {
      cells.push({ color, sliceIdx: sIdx });
    }
  });

  const gridX = 32;
  const gridY = 78;
  const cellSize = 19;
  const gap = 3.5;
  const pitch = cellSize + gap;

  const gridSvg = cells
    .slice(0, 100)
    .map((cell, i) => {
      const row = Math.floor(i / 10);
      const col = i % 10;
      const x = (gridX + col * pitch).toFixed(1);
      const y = (gridY + row * pitch).toFixed(1);
      const delay = (i * 0.017).toFixed(3);
      return `<rect class="sq w-sq" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${cellSize}" height="${cellSize}" rx="3.2" fill="${cell.color}"/>`;
    })
    .join("\n");

  const legendX = 286;
  const legendStartY = 96;
  const legendStep = 38;

  const legendSvg = slices
    .map((slice, idx) => {
      const ly = legendStartY + idx * legendStep;
      const color = theme.langColors[idx % theme.langColors.length];
      const nameTxt = tracker.track(slice.name, 700);
      const pctTxt = tracker.track(`${slice.percent}%`, 400);
      const delay = (0.2 + idx * 0.16).toFixed(2);

      return `
        <g class="legend-row" style="animation-delay:${delay}s">
          <rect x="${legendX}" y="${ly - 12}" width="14" height="14" rx="3" fill="${color}"/>
          <text x="${legendX + 24}" y="${ly}" class="mono" font-size="14" font-weight="700" fill="${theme.text}">${escXml(nameTxt)}</text>
          <text x="${width - 34}" y="${ly}" text-anchor="end" class="mono" font-size="14" font-weight="400" fill="${theme.secondaryText}">${escXml(pctTxt)}</text>
          <line x1="${legendX}" y1="${ly + 12}" x2="${width - 34}" y2="${ly + 12}" stroke="${theme.border}" stroke-width="0.8" opacity="0.7"/>
        </g>
      `;
    })
    .join("\n");

  const extraCss = `
    .w-sq { animation: popIn ${CYCLE} infinite both; }
    .legend-row { animation: fadeSlide ${CYCLE} infinite both; }
  `;

  const body = `
    <rect x="28" y="25" width="12" height="12" rx="2.5" fill="${theme.accent}"/>
    <text x="48" y="36" class="mono" font-size="15" font-weight="700" fill="${theme.text}">${escXml(titleText)}</text>
    ${sampleBadge}
    ${gridSvg}
    ${legendSvg}
  `;

  return wrapSvgCard({ width, height, theme, fontSubsetter, tracker, extraCss, body });
}

/**
 * 6. Streak Card (1280 x 320) — full year graph + longest streak highlight + stats beside it
 */
export async function renderStreakCard({ data, theme, fontSubsetter }) {
  const width = 1280;
  const height = 320;
  const tracker = createCharTracker();

  const titleText = tracker.track("CONTRIBUTION STREAK", 700);
  const sampleBadge = data.isSample ? renderSampleBadge(width - 144, 20, theme, tracker) : "";

  const calendar = data.contributionCalendar;
  const streaks = computeStreaks(calendar);
  const weeks = (calendar?.weeks ?? []).slice(-53);

  const graphX = 36;
  const graphY = 92;
  const cell = 12.6;
  const gap = 3.0;
  const pitch = cell + gap;

  const levelMap = {
    NONE: 0,
    FIRST_QUARTILE: 1,
    SECOND_QUARTILE: 2,
    THIRD_QUARTILE: 3,
    FOURTH_QUARTILE: 4
  };

  // Month labels above columns
  const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  let lastMonth = -1;
  const monthLabels = [];
  weeks.forEach((week, col) => {
    const firstDay = week.contributionDays?.[0];
    if (!firstDay?.date) return;
    const m = Number(firstDay.date.slice(5, 7)) - 1;
    if (m !== lastMonth && col < weeks.length - 1) {
      lastMonth = m;
      const lbl = tracker.track(months[m], 400);
      monthLabels.push(
        `<text x="${(graphX + col * pitch).toFixed(1)}" y="${graphY - 12}" class="mono" font-size="11.5" font-weight="400" fill="${theme.secondaryText}">${escXml(lbl)}</text>`
      );
    }
  });

  const streakOrder = [];
  const dayRects = [];

  weeks.forEach((week, col) => {
    for (const day of week.contributionDays ?? []) {
      const row = day.weekday ?? 0;
      const x = (graphX + col * pitch).toFixed(1);
      const y = (graphY + row * pitch).toFixed(1);
      const lvl = levelMap[day.contributionLevel] ?? (day.contributionCount > 0 ? 2 : 0);
      const delay = (col * 0.017).toFixed(3);
      dayRects.push(
        `<rect class="sq g-sq" style="animation-delay:${delay}s" x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.4" fill="${theme.squares[lvl]}"/>`
      );
      if (streaks.longest.dates.has(day.date)) {
        streakOrder.push({ date: day.date, x, y });
      }
    }
  });

  streakOrder.sort((a, b) => a.date.localeCompare(b.date));
  const streakStep = streakOrder.length > 1 ? Math.min(0.06, 1.35 / streakOrder.length) : 0.05;
  const streakHighlightColor = theme.mode === "light" ? "#9A0B10" : "#FF5A5E";
  const streakStrokeColor = theme.mode === "light" ? "#1E0B0C" : "#FBF3EC";

  const streakHighlights = streakOrder
    .map((pt, idx) => {
      const delay = (1.05 + idx * streakStep).toFixed(3);
      return `<rect class="sq s-sq" style="animation-delay:${delay}s" x="${pt.x}" y="${pt.y}" width="${cell}" height="${cell}" rx="2.4" fill="${streakHighlightColor}" stroke="${streakStrokeColor}" stroke-width="1.2"/>`;
    })
    .join("\n");

  // Legend below graph
  const lessTxt = tracker.track("Less", 400);
  const moreTxt = tracker.track("More", 400);
  const legendY = graphY + 7 * pitch + 18;
  const legendSquares = theme.squares
    .map((c, i) => `<rect x="${graphX + 42 + i * 16}" y="${legendY - 10}" width="12" height="12" rx="2.4" fill="${c}"/>`)
    .join("");
  const streakKeyTxt = tracker.track("Longest streak highlight", 400);

  // Right stats column
  const panelX = 886;
  const panelW = width - panelX - 36;
  const totalRange = `${formatShortDate(streaks.rangeStart, true)} – ${formatShortDate(streaks.rangeEnd, true)}`;
  const curRange =
    streaks.current.length > 0
      ? `${formatShortDate(streaks.current.start)} – ${formatShortDate(streaks.current.end, true)}`
      : "No active streak today";
  const longRange =
    streaks.longest.length > 0
      ? `${formatShortDate(streaks.longest.start)} – ${formatShortDate(streaks.longest.end, true)}`
      : "No streak recorded";

  const statCards = [
    {
      title: "Total Contributions",
      value: formatNum(streaks.total),
      sub: totalRange,
      accent: theme.squares[2]
    },
    {
      title: "Current Streak",
      value: `${streaks.current.length} day${streaks.current.length === 1 ? "" : "s"}`,
      sub: curRange,
      accent: theme.squares[3]
    },
    {
      title: "Longest Streak",
      value: `${streaks.longest.length} day${streaks.longest.length === 1 ? "" : "s"}`,
      sub: longRange,
      accent: theme.squares[4]
    }
  ];

  const rightPanelsSvg = statCards
    .map((sc, idx) => {
      const py = 66 + idx * 76;
      const t = tracker.track(sc.title, 400);
      const v = tracker.track(sc.value, 700);
      const s = tracker.track(sc.sub, 400);
      const delay = (0.25 + idx * 0.2).toFixed(2);

      return `
        <g class="s-panel" style="animation-delay:${delay}s">
          <rect x="${panelX}" y="${py}" width="${panelW}" height="64" rx="10" fill="${theme.tileBg}" stroke="${theme.border}" stroke-width="1.2"/>
          <rect x="${panelX + 14}" y="${py + 14}" width="10" height="10" rx="2.2" fill="${sc.accent}"/>
          <text x="${panelX + 32}" y="${py + 23}" class="mono" font-size="12.5" font-weight="400" fill="${theme.secondaryText}">${escXml(t)}</text>
          <text x="${panelX + 14}" y="${py + 49}" class="mono" font-size="20" font-weight="700" fill="${theme.text}">${escXml(v)}</text>
          <text x="${panelX + panelW - 14}" y="${py + 47}" text-anchor="end" class="mono" font-size="11.5" font-weight="400" fill="${theme.secondaryText}">${escXml(s)}</text>
        </g>
      `;
    })
    .join("\n");

  const extraCss = `
    .g-sq { animation: popIn ${CYCLE} infinite both; }
    @keyframes streakPop {
      0% { opacity: 0; transform: scale(0.4); }
      4% { opacity: 1; transform: scale(1.22); }
      8% { opacity: 1; transform: scale(1); }
      83% { opacity: 1; transform: scale(1); }
      89% { opacity: 0; transform: scale(0.4); }
      100% { opacity: 0; transform: scale(0.4); }
    }
    .s-sq { animation: streakPop ${CYCLE} infinite both; }
    .s-panel { animation: fadeSlide ${CYCLE} infinite both; }
  `;

  const body = `
    <rect x="36" y="25" width="12" height="12" rx="2.5" fill="${theme.accent}"/>
    <text x="56" y="36" class="mono" font-size="15" font-weight="700" fill="${theme.text}">${escXml(titleText)}</text>
    ${sampleBadge}
    ${monthLabels.join("\n    ")}
    ${dayRects.join("\n    ")}
    ${streakHighlights}
    <text x="${graphX}" y="${legendY}" class="mono" font-size="11.5" font-weight="400" fill="${theme.secondaryText}">${escXml(lessTxt)}</text>
    ${legendSquares}
    <text x="${graphX + 128}" y="${legendY}" class="mono" font-size="11.5" font-weight="400" fill="${theme.secondaryText}">${escXml(moreTxt)}</text>
    <rect x="${graphX + 204}" y="${legendY - 10}" width="12" height="12" rx="2.4" fill="${streakHighlightColor}" stroke="${streakStrokeColor}" stroke-width="1"/>
    <text x="${graphX + 224}" y="${legendY}" class="mono" font-size="11.5" font-weight="400" fill="${theme.secondaryText}">${escXml(streakKeyTxt)}</text>
    ${rightPanelsSvg}
  `;

  return wrapSvgCard({ width, height, theme, fontSubsetter, tracker, extraCss, body });
}

/**
 * 7a. Projects Heading Card (1280 x 84)
 */
export async function renderProjectsHeadingCard({ config, theme, fontSubsetter }) {
  const width = 1280;
  const height = 84;
  const tracker = createCharTracker();

  const title = tracker.track("FEATURED PROJECTS", 700);
  const sub = tracker.track(`Selected repositories by @${config.username}`, 400);

  const squares = Array.from({ length: 6 }, (_, i) => {
    const sx = width - 148 + i * 18;
    const delay = (i * 0.14).toFixed(2);
    const shade = theme.squares[Math.min(4, 1 + (i % 4))];
    return `<rect class="sq h-sq" style="animation-delay:${delay}s" x="${sx}" y="35" width="13" height="13" rx="3" fill="${shade}"/>`;
  }).join("");

  const extraCss = `.h-sq { animation: popIn ${CYCLE} infinite both; }`;

  const body = `
    <rect x="38" y="34" width="15" height="15" rx="3.2" fill="${theme.accent}"/>
    <text x="64" y="47" class="mono" font-size="17" font-weight="700" fill="${theme.text}">${escXml(title)}</text>
    <text x="276" y="47" class="mono" font-size="13.5" font-weight="400" fill="${theme.secondaryText}">${escXml(sub)}</text>
    ${squares}
  `;

  return wrapSvgCard({ width, height, theme, fontSubsetter, tracker, extraCss, body });
}

const LANG_DOT_COLORS = {
  Python: "#3572A5",
  TypeScript: "#3178C6",
  JavaScript: "#F1E05A",
  "Jupyter Notebook": "#DA5B0B",
  Java: "#B07219",
  "C#": "#178600",
  Dart: "#00B4AB",
  HTML: "#E34C26",
  C: "#555555"
};

/**
 * 7b. Individual Project Card (630 x 232) — half width, wrapped in link in README
 */
export async function renderProjectCard({ project, index, theme, fontSubsetter }) {
  const width = 630;
  const height = 232;
  const tracker = createCharTracker();

  const nameText = tracker.track(project.name, 700);
  const arrowText = tracker.track("↗", 700);
  const descLines = wrapText(project.description, 68, 2).map((l) => tracker.track(l, 400));
  const langText = tracker.track(project.language || "Code", 700);
  const tags = (project.tags || []).slice(0, 3).map((t) => tracker.track(t, 400));

  const langColor = LANG_DOT_COLORS[project.language] || theme.accent;
  const baseDelay = index * 0.14;

  // Build tag pills right-aligned from x = width - 28
  let cursorX = width - 28;
  const tagPills = [];
  for (let i = tags.length - 1; i >= 0; i--) {
    const t = tags[i];
    const pillW = Math.max(54, t.length * 7.6 + 22);
    const px = cursorX - pillW;
    const d = (baseDelay + 0.35 + i * 0.1).toFixed(2);
    tagPills.unshift(`
      <g class="p-item" style="animation-delay:${d}s">
        <rect x="${px}" y="172" width="${pillW}" height="26" rx="6" fill="${theme.pillBg}" stroke="${theme.border}" stroke-width="1"/>
        <text x="${px + pillW / 2}" y="189" text-anchor="middle" class="mono" font-size="11.5" font-weight="400" fill="${theme.secondaryText}">${escXml(t)}</text>
      </g>
    `);
    cursorX = px - 8;
  }

  const descSvg = descLines
    .map((line, lIdx) => {
      const ly = 96 + lIdx * 23;
      return `<text x="28" y="${ly}" class="mono" font-size="13.5" font-weight="400" fill="${theme.secondaryText}">${escXml(line)}</text>`;
    })
    .join("\n");

  // 4 mini corner squares animating in top-right
  const miniSquares = Array.from({ length: 3 }, (_, i) => {
    const mx = width - 84 + i * 14;
    const d = (baseDelay + i * 0.1).toFixed(2);
    return `<rect class="sq p-sq" style="animation-delay:${d}s" x="${mx}" y="30" width="9" height="9" rx="2" fill="${theme.squares[i + 2]}"/>`;
  }).join("");

  const extraCss = `
    .p-sq { animation: popIn ${CYCLE} infinite both; }
    .p-item { animation: fadeSlide ${CYCLE} infinite both; }
  `;

  const body = `
    <g class="p-item" style="animation-delay:${baseDelay.toFixed(2)}s">
      <rect x="28" y="28" width="14" height="14" rx="3" fill="${theme.accent}"/>
      <text x="52" y="40" class="mono" font-size="17" font-weight="700" fill="${theme.text}">${escXml(nameText)}</text>
    </g>
    ${miniSquares}
    <text x="${width - 28}" y="40" text-anchor="end" class="mono" font-size="16" font-weight="700" fill="${theme.accent}">${escXml(arrowText)}</text>
    <g class="p-item" style="animation-delay:${(baseDelay + 0.15).toFixed(2)}s">
      ${descSvg}
    </g>
    <line x1="28" y1="152" x2="${width - 28}" y2="152" stroke="${theme.border}" stroke-width="1"/>
    <g class="p-item" style="animation-delay:${(baseDelay + 0.25).toFixed(2)}s">
      <rect x="28" y="179" width="11" height="11" rx="3" fill="${langColor}"/>
      <text x="46" y="189" class="mono" font-size="12.5" font-weight="700" fill="${theme.text}">${escXml(langText)}</text>
    </g>
    ${tagPills.join("\n")}
  `;

  return wrapSvgCard({ width, height, theme, fontSubsetter, tracker, extraCss, body });
}

/**
 * 8. Link Button Card (300 x 104) — 4 buttons in a row at 23% each
 */
export async function renderLinkCard({ link, index, theme, fontSubsetter }) {
  const width = 300;
  const height = 104;
  const tracker = createCharTracker();

  const label = tracker.track(link.label, 700);
  const rawHandle = String(link.handle || "").length > 22 ? `${link.handle.slice(0, 19)}...` : link.handle;
  const handle = tracker.track(rawHandle, 400);
  const delay = (index * 0.14).toFixed(2);

  const dots = Array.from({ length: 3 }, (_, i) => {
    const dx = width - 48 + i * 11;
    const d = (index * 0.14 + i * 0.09).toFixed(2);
    return `<rect class="sq l-sq" style="animation-delay:${d}s" x="${dx}" y="20" width="7" height="7" rx="1.8" fill="${theme.squares[i + 2]}"/>`;
  }).join("");

  const extraCss = `
    .l-sq { animation: popIn ${CYCLE} infinite both; }
    .l-txt { animation: fadeSlide ${CYCLE} infinite both; }
  `;

  const body = `
    <g class="sq l-sq" style="animation-delay:${delay}s">
      <rect x="20" y="22" width="60" height="60" rx="12" fill="${theme.tileBg}" stroke="${theme.border}" stroke-width="1.3"/>
      ${renderIconSvg(link.icon || link.label, { x: 35, y: 37, size: 30, color: theme.accent })}
    </g>
    ${dots}
    <g class="l-txt" style="animation-delay:${(index * 0.14 + 0.12).toFixed(2)}s">
      <text x="96" y="49" class="mono" font-size="17" font-weight="700" fill="${theme.text}">${escXml(label)}</text>
      <text x="96" y="72" class="mono" font-size="11.5" font-weight="400" fill="${theme.secondaryText}">${escXml(handle)}</text>
    </g>
  `;

  return wrapSvgCard({ width, height, theme, fontSubsetter, tracker, extraCss, body });
}

/**
 * 9. Footer Card (1280 x 108) — "git push origin main", progress bar of squares, "Everything up-to-date"
 */
export async function renderFooterCard({ theme, fontSubsetter }) {
  const width = 1280;
  const height = 108;
  const tracker = createCharTracker();

  const promptChar = tracker.track("$", 700);
  const cmdText = tracker.track("git push origin main", 700);
  const doneText = tracker.track("Everything up-to-date", 700);

  const barCount = 32;
  const barX = 336;
  const barY = 46;
  const sqSize = 15;
  const sqGap = 4;
  const sqPitch = sqSize + sqGap;

  const slots = Array.from({ length: barCount }, (_, i) => {
    const x = barX + i * sqPitch;
    return `<rect x="${x}" y="${barY}" width="${sqSize}" height="${sqSize}" rx="3" fill="${theme.squares[0]}"/>`;
  }).join("");

  const filledSquares = Array.from({ length: barCount }, (_, i) => {
    const x = barX + i * sqPitch;
    const shadeIdx = Math.min(4, 1 + Math.floor((i / (barCount - 1)) * 3.5));
    const delay = (0.28 + i * 0.045).toFixed(3);
    return `<rect class="sq f-sq" style="animation-delay:${delay}s" x="${x}" y="${barY}" width="${sqSize}" height="${sqSize}" rx="3" fill="${theme.squares[shadeIdx]}"/>`;
  }).join("");

  const extraCss = `
    .f-sq { animation: popIn ${CYCLE} infinite both; }
    .f-cmd { animation: fadeSlide ${CYCLE} 0s infinite both; }
    .f-done { animation: fadeSlide ${CYCLE} 1.75s infinite both; }
  `;

  const body = `
    <g class="f-cmd">
      <text x="38" y="59" class="mono" font-size="16" font-weight="700" fill="${theme.accent}">${escXml(promptChar)}</text>
      <text x="56" y="59" class="mono" font-size="16" font-weight="700" fill="${theme.text}">${escXml(cmdText)}</text>
    </g>
    ${slots}
    ${filledSquares}
    <g class="f-done">
      <rect x="974" y="47" width="13" height="13" rx="3" fill="${theme.accent}"/>
      <path d="M977 53.5l2.5 2.5 4.5-4.5" stroke="${theme.card}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="996" y="59" class="mono" font-size="15.5" font-weight="700" fill="${theme.text}">${escXml(doneText)}</text>
    </g>
  `;

  return wrapSvgCard({ width, height, theme, fontSubsetter, tracker, extraCss, body });
}
