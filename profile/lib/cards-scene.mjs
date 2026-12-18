import { CYCLE, renderSampleBadge, wrapSvgCard } from "./cards.mjs";
import { createCharTracker } from "./font.mjs";
import { computeStreaks } from "./sample-data.mjs";
import { escXml, formatNum, formatShortDate } from "./svg-utils.mjs";

/**
 * 10. 3D Isometric Contribution City (1280 x 460)
 */
export async function renderCity3DCard({ data, theme, fontSubsetter }) {
  const width = 1280;
  const height = 460;
  const tracker = createCharTracker();

  const titleText = tracker.track("3D CONTRIBUTION CITY", 700);
  const sampleBadge = data.isSample ? renderSampleBadge(width - 144, 20, theme, tracker) : "";

  const calendar = data.contributionCalendar;
  const streaks = computeStreaks(calendar);
  const weeks = (calendar?.weeks ?? []).slice(-53);

  const allDays = weeks.flatMap((w) => w.contributionDays ?? []);
  let peakDay = { contributionCount: 0, date: "" };
  for (const d of allDays) {
    if ((d.contributionCount || 0) >= peakDay.contributionCount) {
      peakDay = d;
    }
  }
  const maxCount = Math.max(1, peakDay.contributionCount || 1);

  const levelMap = {
    NONE: 0,
    FIRST_QUARTILE: 1,
    SECOND_QUARTILE: 2,
    THIRD_QUARTILE: 3,
    FOURTH_QUARTILE: 4
  };

  // 3-face isometric shading per contribution level (top, left, right)
  const facesByLevel =
    theme.mode === "light"
      ? [
          { top: "#F1E2DD", left: "#E8D3CC", right: "#DFC5BD" },
          { top: "#FAD6D0", left: "#F7C6BF", right: "#E9AAA2" },
          { top: "#F5A49B", left: "#F08A80", right: "#D86C62" },
          { top: "#F2383D", left: "#E1141A", right: "#B50E13" },
          { top: "#BA1218", left: "#9A0B10", right: "#6F060A" }
        ]
      : [
          { top: "#2D1413", left: "#24100F", right: "#190B0A" },
          { top: "#78151B", left: "#5A0D12", right: "#3E080C" },
          { top: "#BA1B22", left: "#9A1218", right: "#6F0B10" },
          { top: "#F22C32", left: "#E1141A", right: "#AA0D12" },
          { top: "#FF7D80", left: "#FF5A5E", right: "#D1363A" }
        ];

  const dx = 17.8;
  const dy = 5.2;
  const wx = Number((dx * 0.84).toFixed(2));
  const wy = Number((dy * 0.84).toFixed(2));
  const originX = 202;
  const originY = 122;

  const buildings = [];
  // Draw strictly back-to-front (col ascending, row ascending) for clean isometric occlusion
  weeks.forEach((week, col) => {
    const daysByRow = new Map();
    for (const d of week.contributionDays ?? []) {
      daysByRow.set(d.weekday ?? 0, d);
    }
    for (let row = 0; row < 7; row++) {
      const day = daysByRow.get(row);
      if (!day) continue;

      const count = day.contributionCount || 0;
      const lvl = count === 0 ? 0 : levelMap[day.contributionLevel] ?? 2;
      const colors = facesByLevel[lvl];
      const h = count === 0 ? 3 : Math.round(12 + Math.sqrt(count / maxCount) * 62);

      const bx = (originX + (col - row) * dx).toFixed(1);
      const by = (originY + (col + row) * dy).toFixed(1);
      const delay = (col * 0.024 + row * 0.018).toFixed(3);

      const topPath = `M 0 ${-h - wy} L ${wx} ${-h} L 0 ${-h + wy} L ${-wx} ${-h} Z`;
      const leftPath = `M ${-wx} ${-h} L 0 ${-h + wy} L 0 ${wy} L ${-wx} 0 Z`;
      const rightPath = `M 0 ${-h + wy} L ${wx} ${-h} L ${wx} 0 L 0 ${wy} Z`;

      const beacon =
        lvl >= 3
          ? `<rect x="-2" y="${-h - 2.5}" width="4" height="4" rx="1" fill="${theme.mode === "light" ? "#FFF7F2" : "#FFF1ED"}" opacity="0.9"/>`
          : "";

      buildings.push(`
        <g transform="translate(${bx}, ${by})">
          <g class="bldg" style="animation-delay:${delay}s">
            <path d="${leftPath}" fill="${colors.left}" stroke="${theme.border}" stroke-width="0.35"/>
            <path d="${rightPath}" fill="${colors.right}" stroke="${theme.border}" stroke-width="0.35"/>
            <path d="${topPath}" fill="${colors.top}" stroke="${theme.border}" stroke-width="0.35"/>
            ${beacon}
          </g>
        </g>
      `);
    }
  });

  // Top-right open-sky Peak Day callout
  const peakLabel = tracker.track("PEAK DAY", 700);
  const peakValue = tracker.track(
    peakDay.date
      ? `${peakDay.contributionCount} contribs · ${formatShortDate(peakDay.date, true)}`
      : "No peak recorded",
    400
  );

  // Bottom-left open-foreground stat pills
  const stats = data.stats || {};
  const pills = [
    { k: "Total", v: formatNum(streaks.total) },
    { k: "Commits", v: formatNum(stats.commits ?? 0) },
    { k: "PRs", v: formatNum(stats.pullRequests ?? 0) },
    { k: "Stars", v: formatNum(stats.stars ?? 0) },
    { k: "Best Streak", v: `${streaks.longest.length}d` }
  ];

  let pillX = 36;
  const pillsSvg = pills
    .map((p, idx) => {
      const kTxt = tracker.track(p.k, 400);
      const vTxt = tracker.track(p.v, 700);
      const pw = Math.max(88, (kTxt.length + vTxt.length) * 7.6 + 34);
      const px = pillX;
      pillX += pw + 10;
      const delay = (0.35 + idx * 0.1).toFixed(2);
      return `
        <g class="city-pill" style="animation-delay:${delay}s">
          <rect x="${px}" y="392" width="${pw}" height="34" rx="8" fill="${theme.tileBg}" stroke="${theme.border}" stroke-width="1.1"/>
          <text x="${px + 12}" y="413" class="mono" font-size="11.5" font-weight="400" fill="${theme.secondaryText}">${escXml(kTxt)}</text>
          <text x="${px + pw - 12}" y="413" text-anchor="end" class="mono" font-size="12.5" font-weight="700" fill="${theme.text}">${escXml(vTxt)}</text>
        </g>
      `;
    })
    .join("\n");

  const extraCss = `
    .bldg { transform-box: fill-box; transform-origin: center bottom; animation: riseBldg ${CYCLE} infinite both; }
    @keyframes riseBldg {
      0% { opacity: 0; transform: scaleY(0.06); }
      5% { opacity: 1; transform: scaleY(1.06); }
      8% { opacity: 1; transform: scaleY(1); }
      83% { opacity: 1; transform: scaleY(1); }
      89% { opacity: 0; transform: scaleY(0.06); }
      100% { opacity: 0; transform: scaleY(0.06); }
    }
    .city-pill { animation: fadeSlide ${CYCLE} infinite both; }
  `;

  const body = `
    <rect x="36" y="25" width="12" height="12" rx="2.5" fill="${theme.accent}"/>
    <text x="56" y="36" class="mono" font-size="15" font-weight="700" fill="${theme.text}">${escXml(titleText)}</text>
    ${sampleBadge}
    <g class="city-pill" style="animation-delay:0.25s">
      <rect x="${width - 310}" y="68" width="274" height="54" rx="10" fill="${theme.tileBg}" stroke="${theme.border}" stroke-width="1.2"/>
      <rect x="${width - 294}" y="82" width="9" height="9" rx="2" fill="${theme.accent}"/>
      <text x="${width - 278}" y="91" class="mono" font-size="11.5" font-weight="700" fill="${theme.accent}">${escXml(peakLabel)}</text>
      <text x="${width - 294}" y="110" class="mono" font-size="12.5" font-weight="400" fill="${theme.text}">${escXml(peakValue)}</text>
    </g>
    ${buildings.join("")}
    ${pillsSvg}
  `;

  return wrapSvgCard({ width, height, theme, fontSubsetter, tracker, extraCss, body });
}

/**
 * 11. Empty-Day Fish Tank (1280 x 300) — pixel fish swims across eating ONLY empty days
 */
export async function renderFishCard({ data, theme, fontSubsetter }) {
  const width = 1280;
  const height = 300;
  const tracker = createCharTracker();

  const titleText = tracker.track("CONTRIBUTION TANK", 700);
  const subText = tracker.track("Fish eats empty days only", 400);
  const sampleBadge = data.isSample ? renderSampleBadge(width - 144, 20, theme, tracker) : "";

  const calendar = data.contributionCalendar;
  const weeks = (calendar?.weeks ?? []).slice(-53);

  const levelMap = {
    NONE: 0,
    FIRST_QUARTILE: 1,
    SECOND_QUARTILE: 2,
    THIRD_QUARTILE: 3,
    FOURTH_QUARTILE: 4
  };

  const cell = 14.5;
  const gap = 6.5;
  const pitch = cell + gap;
  const gridW = Math.max(1, weeks.length) * pitch - gap;
  const gridX = (width - gridW) / 2;
  const gridY = 89;

  let emptyCount = 0;
  let activeCount = 0;
  const cellMarkup = [];
  const totalSteps = Math.max(1, weeks.length * 7);

  weeks.forEach((week, col) => {
    for (const day of week.contributionDays ?? []) {
      const row = day.weekday ?? 0;
      const x = gridX + col * pitch;
      const y = gridY + row * pitch;
      const count = day.contributionCount || 0;

      if (count > 0) {
        activeCount++;
        const lvl = levelMap[day.contributionLevel] ?? 2;
        cellMarkup.push(
          `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cell}" height="${cell}" rx="3" fill="${theme.squares[lvl]}"/>`
        );
      } else {
        emptyCount++;
        const snakeIdx =
          row % 2 === 0 ? row * weeks.length + col : row * weeks.length + (weeks.length - 1 - col);
        const bucket = Math.min(23, Math.floor((snakeIdx / totalSteps) * 24));
        const px = (x + cell / 2 - 3).toFixed(1);
        const py = (y + cell / 2 - 3).toFixed(1);

        cellMarkup.push(
          `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cell}" height="${cell}" rx="3" fill="${theme.card}" stroke="${theme.border}" stroke-width="0.9" opacity="0.6"/>`,
          `<rect class="sq p-eat-${bucket}" x="${px}" y="${py}" width="6" height="6" rx="1.6" fill="${theme.accent}" opacity="0.14"/>`
        );
      }
    }
  });

  const counterTxt = tracker.track(`${emptyCount} empty · ${activeCount} active days`, 700);

  // Build serpentine fish path across rows 0..6
  const leftEdgeX = gridX - 24;
  const rightEdgeX = gridX + gridW + 24;
  const rowCy = (r) => Number((gridY + r * pitch + cell / 2).toFixed(1));
  const parkX = Number((rightEdgeX - 4).toFixed(1));
  const parkY = rowCy(6);

  const stops = [`0% { transform: translate(${leftEdgeX.toFixed(1)}px, ${rowCy(0)}px) scaleX(1); }`];
  for (let r = 0; r < 7; r++) {
    const startPct = 1 + (r / 7) * 20;
    const endPct = 1 + ((r + 0.86) / 7) * 20;
    const even = r % 2 === 0;
    const sx = even ? leftEdgeX.toFixed(1) : rightEdgeX.toFixed(1);
    const ex = even ? rightEdgeX.toFixed(1) : leftEdgeX.toFixed(1);
    const dir = even ? 1 : -1;
    stops.push(`${startPct.toFixed(1)}% { transform: translate(${sx}px, ${rowCy(r)}px) scaleX(${dir}); }`);
    stops.push(`${endPct.toFixed(1)}% { transform: translate(${ex}px, ${rowCy(r)}px) scaleX(${dir}); }`);
  }
  stops.push(
    `23% { transform: translate(${parkX}px, ${parkY}px) scaleX(1); }`,
    `52% { transform: translate(${parkX}px, ${(parkY - 5).toFixed(1)}px) scaleX(1); }`,
    `84% { transform: translate(${parkX}px, ${parkY}px) scaleX(1); }`,
    `92% { transform: translate(${leftEdgeX.toFixed(1)}px, ${rowCy(0)}px) scaleX(-1); }`,
    `100% { transform: translate(${leftEdgeX.toFixed(1)}px, ${rowCy(0)}px) scaleX(1); }`
  );

  const pelletKeyframes = Array.from({ length: 24 }, (_, b) => {
    const eatAt = (1.2 + (b / 23) * 19.6).toFixed(1);
    const goneAt = (Number(eatAt) + 0.8).toFixed(1);
    return `
    @keyframes pEat${b} {
      0%, ${eatAt}% { opacity: 1; transform: scale(1); }
      ${goneAt}%, 85% { opacity: 0.14; transform: scale(0.35); }
      91%, 100% { opacity: 1; transform: scale(1); }
    }
    .p-eat-${b} { animation: pEat${b} ${CYCLE} infinite both; }`;
  }).join("");

  const extraCss = `
    ${pelletKeyframes}
    @keyframes fishSwim {
      ${stops.join("\n      ")}
    }
    .fish-mover {
      transform: translate(${parkX}px, ${parkY}px) scaleX(1);
      animation: fishSwim ${CYCLE} infinite linear;
    }
    @keyframes bubbleUp {
      0%, 15% { opacity: 0; transform: translateY(4px) scale(0.6); }
      35% { opacity: 0.85; transform: translateY(-10px) scale(1); }
      65% { opacity: 0.6; transform: translateY(-24px) scale(1.1); }
      84%, 100% { opacity: 0; transform: translateY(-32px) scale(0.7); }
    }
    .bubble { animation: bubbleUp 4s infinite ease-out; }
  `;

  const fishBodyColor = theme.accent;
  const fishFinColor = theme.squares[2];
  const fishEyeColor = theme.card;

  const body = `
    <rect x="36" y="25" width="12" height="12" rx="2.5" fill="${theme.accent}"/>
    <text x="56" y="36" class="mono" font-size="15" font-weight="700" fill="${theme.text}">${escXml(titleText)}</text>
    <text x="234" y="36" class="mono" font-size="12.5" font-weight="400" fill="${theme.secondaryText}">${escXml(subText)}</text>
    ${sampleBadge}
    <rect x="36" y="62" width="${width - 72}" height="196" rx="14" fill="${theme.tileBg}" stroke="${theme.border}" stroke-width="1.3"/>
    <path d="M 52 75 Q 240 71 440 75 T 840 75 T 1228 75" stroke="${theme.border}" stroke-width="1.2" opacity="0.55" fill="none"/>
    ${cellMarkup.join("\n    ")}
    <g class="fish-mover">
      <rect x="-14" y="-6" width="6" height="5" rx="1.5" fill="${fishFinColor}"/>
      <rect x="-14" y="1" width="6" height="5" rx="1.5" fill="${fishFinColor}"/>
      <rect x="-3" y="-10" width="7" height="4" rx="1.5" fill="${fishFinColor}"/>
      <rect x="-9" y="-7" width="19" height="14" rx="4.5" fill="${fishBodyColor}"/>
      <rect x="4" y="-4" width="3.5" height="3.5" rx="1" fill="${fishEyeColor}"/>
      <rect x="7" y="1" width="3" height="2" rx="0.8" fill="${fishEyeColor}" opacity="0.85"/>
    </g>
    <rect class="sq bubble" style="animation-delay:0.4s" x="${parkX - 4}" y="${parkY - 18}" width="5" height="5" rx="1.5" fill="${fishFinColor}"/>
    <rect class="sq bubble" style="animation-delay:1.8s" x="${parkX + 6}" y="${parkY - 26}" width="4" height="4" rx="1.2" fill="${theme.accent}"/>
    <text x="${width - 44}" y="282" text-anchor="end" class="mono" font-size="12" font-weight="700" fill="${theme.secondaryText}">${escXml(counterTxt)}</text>
  `;

  return wrapSvgCard({ width, height, theme, fontSubsetter, tracker, extraCss, body });
}
