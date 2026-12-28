import { createCharTracker } from "./font.mjs";
import { getIconInfo, renderIconSvg } from "./icons.mjs";
import { computeLanguageGrid, computeStreaks } from "./sample-data.mjs";
import { REDUCED_MOTION_CSS, escXml, formatNum, wrapText } from "./svg-utils.mjs";

const CYCLE = "12s";
const ACCENT = "#D7FF3C";

/**
 * Shared midnight-navy aurora canvas with radial ambient glows, subtle dot matrix, and subsetted static fonts.
 */
async function wrapAuroraCard({
  width,
  height,
  fontSubsetter,
  tracker,
  idPrefix,
  glows = [],
  extraCss = "",
  body
}) {
  const fontCss = await fontSubsetter.buildFontFaceCss(tracker.getChars());

  const defaultGlows =
    glows.length > 0
      ? glows
      : [
          { cx: "16%", cy: "18%", r: "44%", color: "#4F46E5", opacity: 0.24 },
          { cx: "86%", cy: "82%", r: "42%", color: "#06B6D4", opacity: 0.18 }
        ];

  const glowDefs = defaultGlows
    .map(
      (g, i) => `
      <radialGradient id="${idPrefix}-glow-${i}" cx="${g.cx}" cy="${g.cy}" r="${g.r}">
        <stop offset="0%" stop-color="${g.color}" stop-opacity="${g.opacity}"/>
        <stop offset="100%" stop-color="${g.color}" stop-opacity="0"/>
      </radialGradient>`
    )
    .join("");

  const glowRects = defaultGlows
    .map((_, i) => `<rect width="${width}" height="${height}" rx="18" fill="url(#${idPrefix}-glow-${i})"/>`)
    .join("\n  ");

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" fill="none" role="img">
  <defs>
    <linearGradient id="${idPrefix}-bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#0B1128"/>
      <stop offset="55%" stop-color="#080D20"/>
      <stop offset="100%" stop-color="#060916"/>
    </linearGradient>
    <pattern id="${idPrefix}-dots" width="24" height="24" patternUnits="userSpaceOnUse">
      <circle cx="12" cy="12" r="1" fill="#94A3B8" fill-opacity="0.13"/>
    </pattern>
    <linearGradient id="${idPrefix}-border" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" stop-color="#E2E8F0" stop-opacity="0.24"/>
      <stop offset="45%" stop-color="#94A3B8" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="#94A3B8" stop-opacity="0.08"/>
    </linearGradient>
    ${glowDefs}
  </defs>
  <style>
    ${fontCss}
    .sp { font-family: 'Space Grotesk', ui-sans-serif, system-ui, sans-serif; }
    .ui { font-family: 'Inter', ui-sans-serif, system-ui, sans-serif; }
    .mono { font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, monospace; }
    .sq { transform-box: fill-box; transform-origin: center; }
    ${extraCss}
    ${REDUCED_MOTION_CSS}
  </style>
  <rect width="${width}" height="${height}" rx="18" fill="url(#${idPrefix}-bg)"/>
  ${glowRects}
  <rect width="${width}" height="${height}" rx="18" fill="url(#${idPrefix}-dots)"/>
  <rect x="0.75" y="0.75" width="${width - 1.5}" height="${height - 1.5}" rx="18" stroke="url(#${idPrefix}-border)" stroke-width="1.25"/>
  ${body}
</svg>
`;
}

function renderSamplePill(x, y, tracker) {
  const txt = tracker.track("Sample data", 700);
  return `
    <g transform="translate(${x}, ${y})">
      <rect width="106" height="24" rx="12" fill="#0F172A" stroke="#D7FF3C" stroke-opacity="0.35" stroke-width="1"/>
      <circle cx="13" cy="12" r="3.5" fill="${ACCENT}"/>
      <text x="23" y="16" class="mono" font-size="11" font-weight="700" fill="#CBD5E1">${escXml(txt)}</text>
    </g>
  `;
}

/**
 * Deterministic pseudo-random in [0, 1) from integer seed.
 */
function seededRand(seed) {
  const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

/**
 * Build animated SVG black hole markup where each day of the last year is one accretion-disk particle.
 * Busier days orbit closer to the event horizon and glow brighter/hotter; inner rings spin faster.
 */
function buildBlackHoleMarkup({ cx, cy, calendar, isSample, tracker }) {
  const days = (calendar?.weeks ?? [])
    .flatMap((w) => w.contributionDays ?? [])
    .slice(-365);

  const totalContribs =
    calendar?.totalContributions ?? days.reduce((sum, d) => sum + (d.contributionCount || 0), 0);

  let maxCount = 1;
  for (const d of days) {
    if ((d.contributionCount || 0) > maxCount) maxCount = d.contributionCount;
  }

  // 4 Keplerian rings: inner = busiest/hottest/fastest, outer = quietest/coolest/slowest
  const rings = [
    { name: "inner", rMin: 74, rMax: 94, speed: "8s", items: [] },
    { name: "mid1", rMin: 96, rMax: 124, speed: "13s", items: [] },
    { name: "mid2", rMin: 126, rMax: 158, speed: "20s", items: [] },
    { name: "outer", rMin: 160, rMax: 196, speed: "30s", items: [] }
  ];

  const hotColors = ["#FFFBEB", "#FEF08A", "#D7FF3C", "#FBBF24"];
  const warmColors = ["#FB923C", "#F97316", "#F43F5E", "#FBBF24"];
  const coolColors = ["#EC4899", "#A855F7", "#38BDF8", "#818CF8"];
  const dustColors = ["#4F46E5", "#38BDF8", "#6366F1", "#64748B"];

  days.forEach((day, idx) => {
    const count = day.contributionCount || 0;
    const norm = count <= 0 ? 0 : Math.min(1, Math.sqrt(count / maxCount));
    const u1 = seededRand(idx * 3 + 1);
    const u2 = seededRand(idx * 3 + 2);
    const u3 = seededRand(idx * 3 + 3);

    let ringIdx = 3;
    let color = dustColors[Math.floor(u3 * dustColors.length)];
    let radius = 1.15 + u2 * 0.45;
    let opacity = 0.36 + u1 * 0.24;

    if (norm >= 0.72) {
      ringIdx = 0;
      color = hotColors[Math.floor(u3 * hotColors.length)];
      radius = 2.3 + u2 * 1.1;
      opacity = 0.92 + u1 * 0.08;
    } else if (norm >= 0.42) {
      ringIdx = 1;
      color = warmColors[Math.floor(u3 * warmColors.length)];
      radius = 1.9 + u2 * 0.85;
      opacity = 0.82 + u1 * 0.16;
    } else if (count > 0) {
      ringIdx = 2;
      color = coolColors[Math.floor(u3 * coolColors.length)];
      radius = 1.5 + u2 * 0.7;
      opacity = 0.66 + u1 * 0.24;
    }

    const ring = rings[ringIdx];
    const r = ring.rMin + u1 * (ring.rMax - ring.rMin);
    const angle = u2 * Math.PI * 2;
    const px = (Math.cos(angle) * r).toFixed(1);
    const py = (Math.sin(angle) * r).toFixed(1);

    // Pre-compensate vertical squash (scaleY = 0.30) slightly with rx/ry ellipses so particles look crisp
    rings[ringIdx].items.push(
      `<ellipse cx="${px}" cy="${py}" rx="${radius.toFixed(2)}" ry="${(radius * 2.1).toFixed(2)}" fill="${color}" fill-opacity="${opacity.toFixed(2)}"/>`
    );
  });

  // Render subtle background field stars around the black hole (keep bottom caption strip clear)
  const stars = Array.from({ length: 28 }, (_, i) => {
    const sx = (720 + seededRand(i * 7 + 11) * 530).toFixed(1);
    const sy = (20 + seededRand(i * 7 + 19) * 315).toFixed(1);
    const sr = (0.7 + seededRand(i * 7 + 23) * 1.1).toFixed(2);
    const op = (0.25 + seededRand(i * 7 + 29) * 0.55).toFixed(2);
    return `<circle cx="${sx}" cy="${sy}" r="${sr}" fill="#E2E8F0" opacity="${op}"/>`;
  }).join("");

  const renderRings = (layerPrefix) =>
    rings
      .map(
        (ring, idx) => `
          <g class="bh-spin-${idx}" style="animation-duration:${ring.speed}">
            ${ring.items.join("")}
          </g>`
      )
      .join("");

  const captionTxt = tracker.track(
    `${formatNum(totalContribs)} contribs · ${days.length} day particles${isSample ? " (sample)" : ""}`,
    400
  );

  const defs = `
    <radialGradient id="bh-halo" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#FEF08A" stop-opacity="0.55"/>
      <stop offset="28%" stop-color="#F97316" stop-opacity="0.34"/>
      <stop offset="56%" stop-color="#EC4899" stop-opacity="0.18"/>
      <stop offset="78%" stop-color="#6366F1" stop-opacity="0.1"/>
      <stop offset="100%" stop-color="#060916" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="bh-lens-top" x1="0%" y1="50%" x2="100%" y2="50%">
      <stop offset="0%" stop-color="#38BDF8" stop-opacity="0.25"/>
      <stop offset="24%" stop-color="#EC4899" stop-opacity="0.88"/>
      <stop offset="48%" stop-color="#FEF08A" stop-opacity="1"/>
      <stop offset="74%" stop-color="#F97316" stop-opacity="0.9"/>
      <stop offset="100%" stop-color="#818CF8" stop-opacity="0.25"/>
    </linearGradient>
    <linearGradient id="bh-lens-bot" x1="0%" y1="50%" x2="100%" y2="50%">
      <stop offset="0%" stop-color="#6366F1" stop-opacity="0.2"/>
      <stop offset="30%" stop-color="#A855F7" stop-opacity="0.68"/>
      <stop offset="52%" stop-color="#FB923C" stop-opacity="0.85"/>
      <stop offset="78%" stop-color="#EC4899" stop-opacity="0.65"/>
      <stop offset="100%" stop-color="#38BDF8" stop-opacity="0.2"/>
    </linearGradient>
    <linearGradient id="bh-disk-front" x1="0%" y1="50%" x2="100%" y2="50%">
      <stop offset="0%" stop-color="#38BDF8" stop-opacity="0"/>
      <stop offset="18%" stop-color="#EC4899" stop-opacity="0.72"/>
      <stop offset="38%" stop-color="#FEF08A" stop-opacity="0.95"/>
      <stop offset="50%" stop-color="#FFFFFF" stop-opacity="1"/>
      <stop offset="65%" stop-color="#F97316" stop-opacity="0.92"/>
      <stop offset="84%" stop-color="#A855F7" stop-opacity="0.65"/>
      <stop offset="100%" stop-color="#38BDF8" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="bh-photon" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="#FEF08A"/>
      <stop offset="40%" stop-color="#F97316"/>
      <stop offset="72%" stop-color="#EC4899"/>
      <stop offset="100%" stop-color="#38BDF8"/>
    </linearGradient>
    <radialGradient id="bh-void" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="#010205"/>
      <stop offset="84%" stop-color="#02030A"/>
      <stop offset="100%" stop-color="#0B0514"/>
    </radialGradient>
    <clipPath id="bh-front-clip">
      <rect x="-240" y="0" width="480" height="240"/>
    </clipPath>
    <clipPath id="bh-back-clip">
      <rect x="-240" y="-240" width="480" height="240"/>
    </clipPath>
  `;

  const markup = `
    <g>
      ${stars}
      <!-- Soft multi-color accretion corona -->
      <circle cx="${cx}" cy="${cy}" r="176" fill="url(#bh-halo)"/>

      <!-- Subtle polar relativistic micro-jets -->
      <g transform="translate(${cx}, ${cy}) rotate(-13)">
        <polygon points="-14,-54 14,-54 3,-156 -3,-156" fill="url(#bh-lens-top)" opacity="0.16"/>
        <polygon points="-12,54 12,54 2.5,142 -2.5,142" fill="url(#bh-lens-bot)" opacity="0.12"/>
      </g>

      <!-- Gravitational lensing arcs (back side bent over top and under bottom of event horizon) -->
      <g transform="translate(${cx}, ${cy}) rotate(-13)">
        <path d="M -94 6 A 94 80 0 0 1 94 6" stroke="url(#bh-lens-top)" stroke-width="12" stroke-linecap="round" opacity="0.24"/>
        <path d="M -86 4 A 86 72 0 0 1 86 4" stroke="url(#bh-lens-top)" stroke-width="4.5" stroke-linecap="round" opacity="0.86"/>
        <path d="M -80 2 A 80 66 0 0 1 80 2" stroke="#FEF9C3" stroke-width="1.5" stroke-linecap="round" opacity="0.92"/>

        <path d="M -88 -4 A 88 66 0 0 0 88 -4" stroke="url(#bh-lens-bot)" stroke-width="9" stroke-linecap="round" opacity="0.22"/>
        <path d="M -82 -2 A 82 60 0 0 0 82 -2" stroke="url(#bh-lens-bot)" stroke-width="3.2" stroke-linecap="round" opacity="0.78"/>
      </g>

      <!-- Back half of tilted Keplerian accretion disk (passes behind event horizon) -->
      <g transform="translate(${cx}, ${cy}) rotate(-13) scale(1, 0.30)">
        <g clip-path="url(#bh-back-clip)">
          <ellipse cx="0" cy="0" rx="188" ry="188" stroke="#6366F1" stroke-opacity="0.18" stroke-width="1.5"/>
          <ellipse cx="0" cy="0" rx="140" ry="140" stroke="#EC4899" stroke-opacity="0.24" stroke-width="2.5"/>
          <ellipse cx="0" cy="0" rx="104" ry="104" stroke="#F97316" stroke-opacity="0.38" stroke-width="5"/>
          ${renderRings("back")}
        </g>
      </g>

      <!-- Event horizon shadow + crisp double multi-color photon ring -->
      <circle cx="${cx}" cy="${cy}" r="58" fill="url(#bh-void)"/>
      <circle class="bh-photon" cx="${cx}" cy="${cy}" r="58.5" stroke="url(#bh-photon)" stroke-width="2.4" fill="none" opacity="0.95"/>
      <circle cx="${cx}" cy="${cy}" r="62" stroke="#FEF08A" stroke-width="0.9" fill="none" opacity="0.5"/>

      <!-- Front half of tilted Keplerian accretion disk (passes in front of event horizon) -->
      <g transform="translate(${cx}, ${cy}) rotate(-13) scale(1, 0.30)">
        <g clip-path="url(#bh-front-clip)">
          <ellipse cx="0" cy="0" rx="166" ry="166" stroke="url(#bh-disk-front)" stroke-width="3" opacity="0.42"/>
          <ellipse cx="0" cy="0" rx="116" ry="116" stroke="url(#bh-disk-front)" stroke-width="8" opacity="0.48"/>
          <ellipse cx="0" cy="0" rx="88" ry="88" stroke="url(#bh-disk-front)" stroke-width="12" opacity="0.68"/>
          ${renderRings("front")}
        </g>
      </g>

      <!-- Asymmetric relativistic Doppler beam (approaching left limb brighter/hotter) -->
      <g transform="translate(${cx}, ${cy}) rotate(-13)">
        <ellipse cx="-6" cy="18" rx="152" ry="5.4" fill="url(#bh-disk-front)" opacity="0.52"/>
        <ellipse cx="-32" cy="16" rx="76" ry="2.4" fill="#FFFBEB" opacity="0.82"/>
      </g>

      <text x="${cx}" y="${heightHint(cy)}" text-anchor="middle" class="mono" font-size="11" font-weight="400" fill="#94A3B8" opacity="0.9">${escXml(captionTxt)}</text>
      <g transform="translate(${cx - 88}, ${heightHint(cy) + 12})">
        <circle cx="4" cy="4" r="2.8" fill="#FEF08A"/>
        <text x="12" y="7" class="mono" font-size="9.5" fill="#94A3B8">${escXml(tracker.track("peak", 400))}</text>
        <circle cx="62" cy="4" r="2.8" fill="#EC4899"/>
        <text x="70" y="7" class="mono" font-size="9.5" fill="#94A3B8">${escXml(tracker.track("active", 400))}</text>
        <circle cx="130" cy="4" r="2.8" fill="#6366F1"/>
        <text x="138" y="7" class="mono" font-size="9.5" fill="#94A3B8">${escXml(tracker.track("quiet", 400))}</text>
      </g>
    </g>
  `;

  return { defs, markup };
}

function heightHint(cy) {
  return cy + 166;
}

/**
 * 1. Hero Card (1280 x 400) — midnight aurora, static Space Grotesk name, roles, status pills & colorful black hole
 */
export async function renderHeroCard({ config, data, fontSubsetter }) {
  const width = 1280;
  const height = 420;
  const tracker = createCharTracker();

  const fullName = config.name || "Jay Patel";
  const parts = fullName.trim().split(/\s+/);
  const firstName = tracker.trackSpace(parts[0] || "Jay");
  const lastInitial = tracker.trackSpace(parts[1]?.[0] || "");
  const lastRest = tracker.trackSpace(parts[1]?.slice(1) || "");
  tracker.trackSpace(" ");

  const promptPrefix = tracker.track("~ $ jaypatel --profile", 700);
  const roles = config.roles || [config.role || "Developer"];
  const handle = tracker.track(`@${config.username}`, 700);
  const statusTxt = tracker.trackInter(config.status || "open to AI/ML & Full-Stack roles");
  const metaLine = tracker.track(
    `${config.location || "Morbi, Gujarat, India"}  ·  ${config.university || "Darshan University"}`,
    400
  );

  roles.forEach((r) => tracker.trackInter(r));
  tracker.trackInter(" / ");

  const roleSegments = [];
  roles.forEach((r, idx) => {
    roleSegments.push(`<tspan fill="#CBD5E1">${escXml(r)}</tspan>`);
    if (idx < roles.length - 1) {
      roleSegments.push(`<tspan fill="${ACCENT}"> / </tspan>`);
    }
  });

  const handleW = Math.max(158, handle.length * 9.5 + 34);
  const statusW = Math.max(200, statusTxt.length * 8.1 + 48);

  const blackHole = buildBlackHoleMarkup({
    cx: 1005,
    cy: 196,
    calendar: data?.contributionCalendar,
    isSample: Boolean(data?.isSample),
    tracker
  });

  const extraCss = `
    @keyframes blink {
      0%, 49% { opacity: 1; }
      50%, 100% { opacity: 0.15; }
    }
    .cursor { animation: blink 1.1s infinite; }
    @keyframes bhSpin {
      from { transform: rotate(0deg); }
      to { transform: rotate(360deg); }
    }
    .bh-spin-0, .bh-spin-1, .bh-spin-2, .bh-spin-3 {
      transform-origin: 0px 0px;
      animation-name: bhSpin;
      animation-timing-function: linear;
      animation-iteration-count: infinite;
    }
    @keyframes photonPulse {
      0%, 100% { opacity: 0.85; stroke-width: 2.2px; }
      50% { opacity: 1; stroke-width: 3px; }
    }
    .bh-photon { animation: photonPulse 4s infinite ease-in-out; }
    @keyframes pulseStatus {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.45; transform: scale(0.82); }
    }
    .status-dot { transform-box: fill-box; transform-origin: center; animation: pulseStatus 2.6s infinite ease-in-out; }
  `;

  const glowConfig = [
    { cx: "16%", cy: "22%", r: "42%", color: "#4F46E5", opacity: 0.34 },
    { cx: "48%", cy: "90%", r: "34%", color: "#84CC16", opacity: 0.12 },
    { cx: "78%", cy: "50%", r: "42%", color: "#F97316", opacity: 0.18 },
    { cx: "88%", cy: "40%", r: "36%", color: "#EC4899", opacity: 0.16 }
  ];

  const body = `
    <defs>
      <linearGradient id="hero-lime-cyan" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#D7FF3C"/>
        <stop offset="100%" stop-color="#38BDF8"/>
      </linearGradient>
      ${blackHole.defs}
    </defs>

    ${blackHole.markup}

    <g transform="translate(58, 52)">
      <rect width="234" height="32" rx="16" fill="#0F172A" fill-opacity="0.72" stroke="#94A3B8" stroke-opacity="0.2" stroke-width="1"/>
      <text x="16" y="21" class="mono" font-size="13" font-weight="700" fill="${ACCENT}">${escXml(promptPrefix)}</text>
      <rect class="cursor" x="206" y="9" width="9" height="15" rx="1.5" fill="${ACCENT}"/>
    </g>

    <g>
      <text x="58" y="176" class="sp" font-size="76" font-weight="700" letter-spacing="-1.5" xml:space="preserve"><tspan fill="#F8FAFC">${escXml(firstName)} </tspan><tspan fill="url(#hero-lime-cyan)">${escXml(lastInitial)}</tspan><tspan fill="#F8FAFC">${escXml(lastRest)}</tspan></text>
      <text x="58" y="226" class="ui" font-size="21" font-weight="400">${roleSegments.join("")}</text>

      <g transform="translate(58, 268)">
        <rect width="${handleW}" height="42" rx="21" fill="${ACCENT}"/>
        <text x="${handleW / 2}" y="26" text-anchor="middle" class="mono" font-size="13.5" font-weight="700" fill="#080C1A">${escXml(handle)}</text>
      </g>

      <g transform="translate(${58 + handleW + 12}, 268)">
        <rect width="${statusW}" height="42" rx="21" fill="#0F172A" fill-opacity="0.72" stroke="#94A3B8" stroke-opacity="0.28" stroke-width="1.1"/>
        <circle class="status-dot" cx="18" cy="21" r="4.5" fill="#22C55E"/>
        <text x="32" y="26" class="ui" font-size="13.5" font-weight="400" fill="#E2E8F0">${escXml(statusTxt)}</text>
      </g>

      <text x="60" y="346" class="mono" font-size="12.5" font-weight="400" fill="#94A3B8">${escXml(metaLine)}</text>
    </g>
  `;

  return wrapAuroraCard({
    width,
    height,
    fontSubsetter,
    tracker,
    idPrefix: "hero",
    glows: glowConfig,
    extraCss,
    body
  });
}

/**
 * 2. About Card (1280 x 332) — ~/about with glowing accent bar and wrapped engineering bio
 */
export async function renderAboutCard({ config, fontSubsetter }) {
  const width = 1280;
  const height = 308;
  const tracker = createCharTracker();

  const headerTag = tracker.track("~/about", 700);
  const rawLines = (config.aboutSummary || []).flatMap((p) => wrapText(p, 74, 2));
  const lines = rawLines.slice(0, 4).map((l) => tracker.trackInter(l));
  const rightNowPrefix = tracker.trackInter("Right now:", 700);
  const rightNowBody = config.rightNow || "";
  const highlights = config.rightNowHighlights || [];
  tracker.trackInter(rightNowBody);

  let rightNowMarkup = escXml(rightNowBody);
  for (const kw of highlights) {
    const escapedKw = escXml(kw);
    rightNowMarkup = rightNowMarkup.replace(escapedKw, `<tspan fill="${ACCENT}">${escapedKw}</tspan>`);
  }

  const linesSvg = lines
    .map((line, i) => {
      const y = 116 + i * 28;
      return `<text class="ui" x="48" y="${y}" font-size="17" font-weight="400" fill="#CBD5E1">${escXml(line)}</text>`;
    })
    .join("\n");

  const quickStats = (config.quickStats || []).slice(0, 3);
  const statsSvg = quickStats
    .map((qs, idx) => {
      const sy = 56 + idx * 72;
      const valTxt = tracker.trackSpace(qs.value);
      const lblTxt = tracker.track(qs.label, 400);
      return `
        <g transform="translate(894, ${sy})">
          <rect width="338" height="60" rx="12" fill="#0F172A" fill-opacity="0.72" stroke="#94A3B8" stroke-opacity="0.16" stroke-width="1"/>
          <rect x="0" y="14" width="3.5" height="32" rx="1.75" fill="${qs.color || ACCENT}"/>
          <text x="18" y="31" class="sp" font-size="22" font-weight="700" fill="#F8FAFC">${escXml(valTxt)}</text>
          <text x="18" y="49" class="mono" font-size="11" font-weight="400" fill="#94A3B8">${escXml(lblTxt)}</text>
        </g>
      `;
    })
    .join("\n");

  const extraCss = `
    @keyframes livePulse {
      0%, 100% { opacity: 1; transform: scale(1); }
      50% { opacity: 0.45; transform: scale(0.84); }
    }
    .live-dot { transform-box: fill-box; transform-origin: center; animation: livePulse 2.6s infinite ease-in-out; }
    @keyframes accentGlow {
      0%, 100% { opacity: 0.85; }
      50% { opacity: 1; }
    }
    .accent-rule { animation: accentGlow 4s infinite ease-in-out; }
  `;

  const body = `
    <defs>
      <linearGradient id="about-rule" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="${ACCENT}"/>
        <stop offset="100%" stop-color="#38BDF8"/>
      </linearGradient>
    </defs>
    <text x="48" y="46" class="mono" font-size="15.5" font-weight="700" fill="${ACCENT}">${escXml(headerTag)}</text>
    <rect class="accent-rule" x="48" y="70" width="76" height="4" rx="2" fill="url(#about-rule)"/>
    ${linesSvg}
    <line x1="48" y1="236" x2="854" y2="236" stroke="#94A3B8" stroke-opacity="0.14" stroke-width="1"/>
    <g>
      <circle class="live-dot" cx="55" cy="264" r="5" fill="#22C55E"/>
      <text x="72" y="270" class="ui" font-size="16.5"><tspan font-weight="700" fill="#F8FAFC">${escXml(rightNowPrefix)}</tspan><tspan dx="7" fill="#CBD5E1">${rightNowMarkup}</tspan></text>
    </g>
    ${statsSvg}
  `;

  return wrapAuroraCard({
    width,
    height,
    fontSubsetter,
    tracker,
    idPrefix: "about",
    glows: [
      { cx: "88%", cy: "28%", r: "38%", color: "#4F46E5", opacity: 0.28 },
      { cx: "90%", cy: "82%", r: "32%", color: "#06B6D4", opacity: 0.2 }
    ],
    extraCss,
    body
  });
}

/**
 * 3. Link Button Card (300 x 108) — full handle auto-fitted so zero truncation occurs
 */
export async function renderLinkCard({ link, index, fontSubsetter }) {
  const width = 300;
  const height = 108;
  const tracker = createCharTracker();

  const accent = link.accent || ACCENT;
  const label = tracker.trackInter(link.label);
  const rawHandle = String(link.handle || "");
  const handle = tracker.trackSpace(rawHandle);
  const handleFontSize = rawHandle.length > 20 ? 12.2 : rawHandle.length > 15 ? 14 : 17.5;
  const arrow = tracker.track("->", 700);
  const delay = (index * 0.12).toFixed(2);

  const extraCss = `
    @keyframes arrowBreath {
      0%, 100% { opacity: 0.72; }
      50% { opacity: 1; }
    }
    .lnk-arrow { animation: arrowBreath 3.2s ${(index * 0.4).toFixed(1)}s infinite ease-in-out; }
  `;

  const body = `
    <rect x="28" y="0" width="64" height="2.5" rx="1.25" fill="${accent}" opacity="0.85"/>
    <g>
      <circle cx="44" cy="54" r="22" fill="${accent}" fill-opacity="0.14"/>
      <circle cx="44" cy="54" r="22" stroke="${accent}" stroke-opacity="0.24" stroke-width="1"/>
      ${renderIconSvg(link.icon || link.label, { x: 31, y: 41, size: 26, color: accent })}
      <text x="78" y="43" class="ui" font-size="13" font-weight="400" fill="#94A3B8">${escXml(label)}</text>
      <text x="78" y="67" class="sp" font-size="${handleFontSize}" font-weight="700" fill="#F8FAFC">${escXml(handle)}</text>
      <text class="mono lnk-arrow" x="${width - 20}" y="58" text-anchor="end" font-size="14.5" font-weight="700" fill="${accent}">${escXml(arrow)}</text>
    </g>
  `;

  return wrapAuroraCard({
    width,
    height,
    fontSubsetter,
    tracker,
    idPrefix: `link-${index + 1}`,
    glows: [{ cx: "16%", cy: "50%", r: "45%", color: accent, opacity: 0.16 }],
    extraCss,
    body
  });
}

/**
 * 4. Featured Work Heading Card (1280 x 80)
 */
export async function renderWorkHeadingCard({ fontSubsetter }) {
  const width = 1280;
  const height = 72;
  const tracker = createCharTracker();

  const title = tracker.track("~/featured-work", 700);
  const sub = tracker.trackInter("things I built and ship");

  const extraCss = ``;

  const body = `
    <defs>
      <linearGradient id="hdr-rule" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="${ACCENT}" stop-opacity="0.95"/>
        <stop offset="55%" stop-color="#38BDF8" stop-opacity="0.45"/>
        <stop offset="100%" stop-color="#38BDF8" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <text x="48" y="43" class="mono" font-size="16" font-weight="700" fill="${ACCENT}">${escXml(title)}</text>
    <text x="${width - 44}" y="43" text-anchor="end" class="ui" font-size="15.5" font-weight="400" fill="#94A3B8">${escXml(sub)}</text>
    <line x1="20" y1="${height - 1.5}" x2="${width - 20}" y2="${height - 1.5}" stroke="#94A3B8" stroke-opacity="0.12" stroke-width="1"/>
    <rect x="20" y="${height - 3.5}" width="420" height="3" rx="1.5" fill="url(#hdr-rule)"/>
  `;

  return wrapAuroraCard({
    width,
    height,
    fontSubsetter,
    tracker,
    idPrefix: "hdr-work",
    glows: [{ cx: "15%", cy: "50%", r: "40%", color: "#4F46E5", opacity: 0.22 }],
    extraCss,
    body
  });
}

const LANG_COLORS = {
  Python: "#3572A5",
  TypeScript: "#3178C6",
  JavaScript: "#F1E05A",
  "C#": "#178600",
  "Jupyter Notebook": "#DA5B0B",
  Java: "#B07219"
};

/**
 * 5. Project Card (630 x 220)
 */
export async function renderProjectCard({ project, index, fontSubsetter }) {
  const width = 630;
  const height = 238;
  const tracker = createCharTracker();

  const name = tracker.trackSpace(project.name);
  const titleFontSize = project.name.length > 26 ? 21 : 25.5;
  const descLines = wrapText(project.description, 56, 2).map((l) => tracker.trackInter(l));
  const lang = tracker.trackInter(project.language || "Code");
  const cta = tracker.track("open repo ->", 700);
  const badge = project.badge ? tracker.track(project.badge, 700) : "";
  const tags = (project.tags || []).slice(0, 3).map((t) => tracker.track(t, 400));
  const langColor = LANG_COLORS[project.language] || ACCENT;
  const cornerGlowColor = ["#22C55E", "#38BDF8", "#A78BFA", "#F59E0B"][index % 4];

  const badgeW = badge ? Math.max(88, badge.length * 6.9 + 22) : 0;
  const badgeSvg = badge
    ? `<g transform="translate(${width - 34 - badgeW}, 31)">
         <rect width="${badgeW}" height="24" rx="12" fill="${cornerGlowColor}" fill-opacity="0.14" stroke="${cornerGlowColor}" stroke-opacity="0.38" stroke-width="1"/>
         <text x="${badgeW / 2}" y="16" text-anchor="middle" class="mono" font-size="10.5" font-weight="700" fill="${cornerGlowColor}">${escXml(badge)}</text>
       </g>`
    : "";

  let tagX = 34;
  const tagsSvg = tags
    .map((t) => {
      const tw = Math.max(54, t.length * 6.8 + 18);
      const x = tagX;
      tagX += tw + 8;
      return `<g transform="translate(${x}, 140)">
        <rect width="${tw}" height="22" rx="6" fill="#0F172A" fill-opacity="0.72" stroke="#94A3B8" stroke-opacity="0.18" stroke-width="0.9"/>
        <text x="${tw / 2}" y="14.5" text-anchor="middle" class="mono" font-size="10" font-weight="400" fill="#CBD5E1">${escXml(t)}</text>
      </g>`;
    })
    .join("\n");

  const descSvg = descLines
    .map((line, lIdx) => `<text x="34" y="${92 + lIdx * 24}" class="ui" font-size="15.5" font-weight="400" fill="#94A3B8">${escXml(line)}</text>`)
    .join("\n");

  const extraCss = `
    @keyframes ctaGlow {
      0%, 100% { opacity: 0.78; }
      50% { opacity: 1; }
    }
    .proj-cta { animation: ctaGlow 3.6s ${(index * 0.45).toFixed(1)}s infinite ease-in-out; }
  `;

  const body = `
    <circle cx="${width - 28}" cy="12" r="118" fill="${cornerGlowColor}" fill-opacity="0.09"/>
    <rect x="28" y="0" width="96" height="3" rx="1.5" fill="${cornerGlowColor}" opacity="0.9"/>
    <g>
      <text x="34" y="51" class="sp" font-size="${titleFontSize}" font-weight="700" fill="#F8FAFC">${escXml(name)}</text>
      ${badgeSvg}
      ${descSvg}
      ${tagsSvg}
      <line x1="34" y1="${height - 54}" x2="${width - 34}" y2="${height - 54}" stroke="#94A3B8" stroke-opacity="0.12" stroke-width="1"/>
      <circle cx="42" cy="${height - 29}" r="6" fill="${langColor}"/>
      <text x="58" y="${height - 24}" class="ui" font-size="15" font-weight="400" fill="#CBD5E1">${escXml(lang)}</text>
      <text class="mono proj-cta" x="${width - 34}" y="${height - 24}" text-anchor="end" font-size="14.5" font-weight="700" fill="${ACCENT}">${escXml(cta)}</text>
    </g>
  `;

  return wrapAuroraCard({
    width,
    height,
    fontSubsetter,
    tracker,
    idPrefix: `proj-${index + 1}`,
    glows: [{ cx: "85%", cy: "18%", r: "48%", color: cornerGlowColor, opacity: 0.16 }],
    extraCss,
    body
  });
}

/**
 * 6. Tools Card (1280 x 436) — 2x2 categorized tech stack with official icons + focus domain tags
 */
export async function renderToolsCard({ config, fontSubsetter }) {
  const width = 1280;
  const height = 436;
  const tracker = createCharTracker();

  const title = tracker.track("~/tools", 700);
  const sub = tracker.trackInter("ML · Deep Learning · Computer Vision · GenAI · Full-Stack");

  const categories = config.toolCategories || [
    { label: "Core Stack", color: ACCENT, tools: (config.stack || []).slice(0, 12) }
  ];

  const cardW = 588;
  const cardH = 156;
  const gapX = 24;
  const gapY = 20;
  const startX = (width - (2 * cardW + gapX)) / 2;
  const startY = 76;

  let tileIdx = 0;
  const catSvg = categories
    .slice(0, 4)
    .map((cat, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const cx = startX + col * (cardW + gapX);
      const cy = startY + row * (cardH + gapY);
      const catLabel = tracker.track(cat.label, 700);

      const tools = cat.tools || [];
      const tileSize = tools.length >= 9 ? 46 : 50;
      const tileGap = tools.length >= 9 ? 14 : 16;
      const totalRowW = tools.length * tileSize + Math.max(0, tools.length - 1) * tileGap;
      const rowStartX = (cardW - totalRowW) / 2;

      const itemsSvg = tools
        .map((tool, tIdx) => {
          const tx = rowStartX + tIdx * (tileSize + tileGap);
          const ty = 52;
          const info = getIconInfo(tool);
          const delay = (tileIdx++ * 0.045).toFixed(3);
          const shortName =
            tool === "Scikit-learn"
              ? "Sklearn"
              : tool === "Tailwind CSS"
                ? "Tailwind"
                : tool === "Google Colab"
                  ? "Colab"
                  : tool === "JavaScript"
                    ? "JS"
                    : tool === "TypeScript"
                      ? "TS"
                      : tool;
          const lbl = tracker.track(shortName, 400);

          const solidBrand = new Set(["typescript", "docker", "mongodb", "pytorch"]);
          const isSolid = solidBrand.has(tool.toLowerCase());
          const bg = isSolid ? info.hex : "#141B31";
          const iconFill = isSolid ? "#FFFFFF" : info.hex;
          const iconSz = Math.round(tileSize * 0.56);

          return `
            <g transform="translate(${tx.toFixed(1)}, ${ty})">
              <g>
                <rect width="${tileSize}" height="${tileSize}" rx="12" fill="${bg}" stroke="#94A3B8" stroke-opacity="0.2" stroke-width="1"/>
                ${renderIconSvg(tool, {
                  x: (tileSize - iconSz) / 2,
                  y: (tileSize - iconSz) / 2,
                  size: iconSz,
                  color: iconFill
                })}
              </g>
              <text x="${tileSize / 2}" y="${tileSize + 21}" text-anchor="middle" class="mono" font-size="10.5" font-weight="400" fill="#94A3B8">${escXml(lbl)}</text>
            </g>
          `;
        })
        .join("\n");

      return `
        <g transform="translate(${cx}, ${cy})">
          <rect width="${cardW}" height="${cardH}" rx="14" fill="#0D142B" fill-opacity="0.72" stroke="#94A3B8" stroke-opacity="0.14"/>
          <circle cx="22" cy="24" r="4.5" fill="${cat.color}"/>
          <text x="35" y="28" class="mono" font-size="12.5" font-weight="700" fill="#E2E8F0">${escXml(catLabel)}</text>
          ${itemsSvg}
        </g>
      `;
    })
    .join("\n");

  const extraCss = ``;

  const domainPills = [
    { label: "ML", color: "#D7FF3C", w: 42 },
    { label: "Deep Learning", color: "#38BDF8", w: 112 },
    { label: "Computer Vision", color: "#A78BFA", w: 126 },
    { label: "GenAI", color: "#FB7185", w: 62 },
    { label: "Full-Stack", color: "#22C55E", w: 92 }
  ];
  let dpX = width - 44;
  const domainSvg = domainPills
    .slice()
    .reverse()
    .map((dp) => {
      dpX -= dp.w + 8;
      const txt = tracker.track(dp.label, 700);
      return `<g transform="translate(${dpX + 8}, 29)">
        <rect width="${dp.w}" height="24" rx="12" fill="${dp.color}" fill-opacity="0.12" stroke="${dp.color}" stroke-opacity="0.32" stroke-width="0.9"/>
        <text x="${dp.w / 2}" y="15.5" text-anchor="middle" class="mono" font-size="10.5" font-weight="700" fill="${dp.color}">${escXml(txt)}</text>
      </g>`;
    })
    .join("");

  const body = `
    <text x="48" y="46" class="mono" font-size="15.5" font-weight="700" fill="${ACCENT}">${escXml(title)}</text>
    ${domainSvg}
    ${catSvg}
  `;

  return wrapAuroraCard({
    width,
    height,
    fontSubsetter,
    tracker,
    idPrefix: "tools",
    glows: [
      { cx: "25%", cy: "55%", r: "45%", color: "#4F46E5", opacity: 0.2 },
      { cx: "78%", cy: "60%", r: "42%", color: "#06B6D4", opacity: 0.16 }
    ],
    extraCss,
    body
  });
}

function hslToHex(h, s, l) {
  const sNorm = s / 100;
  const lNorm = l / 100;
  const a = sNorm * Math.min(lNorm, 1 - lNorm);
  const f = (n) => {
    const k = (n + h / 30) % 12;
    const color = lNorm - a * Math.max(Math.min(k - 3, 9 - k, 1), -1);
    return Math.round(255 * color)
      .toString(16)
      .padStart(2, "0");
  };
  return `#${f(0)}${f(8)}${f(4)}`;
}

/**
 * 7. 3D Isometric Contribution City (1280 x 560) — starry midnight sky + rainbow 3D skyline + stats + language bars
 */
export async function renderCity3DCard({ data, fontSubsetter }) {
  const width = 1280;
  const height = 560;
  const tracker = createCharTracker();

  const headerTag = tracker.track("~/year-in-code", 700);
  const samplePill = data.isSample ? renderSamplePill(width - 144, 24, tracker) : "";

  const calendar = data.contributionCalendar;
  const streaks = computeStreaks(calendar);
  const weeks = (calendar?.weeks ?? []).slice(-53);
  const allDays = weeks.flatMap((w) => w.contributionDays ?? []);

  let maxCount = 1;
  for (const d of allDays) {
    if ((d.contributionCount || 0) > maxCount) maxCount = d.contributionCount;
  }

  const starClusters = [
    [300, 60], [595, 80], [905, 95], [1145, 118],
    [195, 118], [520, 148], [760, 170], [1025, 185],
    [130, 195], [375, 225], [685, 248], [955, 260]
  ];
  const starsSvg = starClusters
    .map(([sx, sy], i) => {
      const d = (i * 0.35).toFixed(2);
      return `
        <g class="star" style="animation-delay:${d}s" fill="#CBD5E1">
          <circle cx="${sx}" cy="${sy}" r="1.2" opacity="0.45"/>
          <circle cx="${sx + 10}" cy="${sy + 2}" r="1.7" opacity="0.7"/>
          <circle cx="${sx + 20}" cy="${sy + 4}" r="1.1" opacity="0.4"/>
        </g>
      `;
    })
    .join("");

  const dx = 13.6;
  const dy = 6.2;
  const wx = Number((dx * 0.9).toFixed(2));
  const wy = Number((dy * 0.9).toFixed(2));
  const originX = 164;
  const originY = 178;

  const buildings = [];
  const totalCols = Math.max(1, weeks.length - 1);

  weeks.forEach((week, col) => {
    const daysByRow = new Map();
    for (const d of week.contributionDays ?? []) {
      daysByRow.set(d.weekday ?? 0, d);
    }

    const t = col / totalCols;
    const hue = (92 - t * 252 + 360) % 360;

    for (let row = 0; row < 7; row++) {
      const day = daysByRow.get(row);
      if (!day) continue;

      const count = day.contributionCount || 0;
      const intensity = count === 0 ? 0 : Math.sqrt(count / maxCount);
      const h = count === 0 ? 3 : Math.round(14 + intensity * 68);

      const topL = count === 0 ? 14 : Math.round(44 + intensity * 20);
      const leftL = count === 0 ? 11 : Math.round(30 + intensity * 16);
      const rightL = count === 0 ? 8 : Math.round(20 + intensity * 12);
      const sat = count === 0 ? 32 : 84;

      const topCol = hslToHex(hue, sat, topL);
      const leftCol = hslToHex(hue, sat, leftL);
      const rightCol = hslToHex(hue, sat, rightL);

      const bx = (originX + (col - row) * dx).toFixed(1);
      const by = (originY + (col + row) * dy).toFixed(1);
      const delay = (col * 0.022 + row * 0.015).toFixed(3);

      const topPath = `M 0 ${-h - wy} L ${wx} ${-h} L 0 ${-h + wy} L ${-wx} ${-h} Z`;
      const leftPath = `M ${-wx} ${-h} L 0 ${-h + wy} L 0 ${wy} L ${-wx} 0 Z`;
      const rightPath = `M 0 ${-h + wy} L ${wx} ${-h} L ${wx} 0 L 0 ${wy} Z`;

      const beacon =
        intensity >= 0.78
          ? `<rect x="-2" y="${-h - 2}" width="4" height="4" rx="1" fill="#FFFBEB" opacity="0.92"/>`
          : "";

      buildings.push(`
        <g transform="translate(${bx}, ${by})">
          <path d="${leftPath}" fill="${leftCol}"/>
          <path d="${rightPath}" fill="${rightCol}"/>
          <path d="${topPath}" fill="${topCol}"/>
          ${beacon}
        </g>
      `);
    }
  });

  const stats = data.stats || {};
  const statPairs = [
    { label: "Total Contribs", val: formatNum(streaks.total), color: "#D7FF3C" },
    { label: "Commits", val: formatNum(stats.commits ?? 0), color: "#38BDF8" },
    { label: "Pull Requests", val: formatNum(stats.pullRequests ?? 0), color: "#A78BFA" },
    { label: "Stars · Repos", val: `${formatNum(stats.stars ?? 0)} · ${formatNum(stats.repos ?? 0)}`, color: "#FB7185" },
    { label: "Best Streak", val: `${streaks.longest.length} days`, color: "#22C55E" }
  ];

  const statsHud = statPairs
    .map((sp, i) => {
      const sy = 126 + i * 52;
      const lbl = tracker.track(sp.label, 400);
      const val = tracker.trackSpace(sp.val);
      return `
        <g transform="translate(944, ${sy})">
          <rect width="290" height="44" rx="10" fill="#0F172A" fill-opacity="0.74" stroke="#94A3B8" stroke-opacity="0.16"/>
          <circle cx="18" cy="22" r="4.5" fill="${sp.color}"/>
          <text x="32" y="26" class="mono" font-size="11.5" font-weight="400" fill="#94A3B8">${escXml(lbl)}</text>
          <text x="274" y="27" text-anchor="end" class="sp" font-size="15.5" font-weight="700" fill="#F8FAFC">${escXml(val)}</text>
        </g>
      `;
    })
    .join("\n");

  const langs = computeLanguageGrid(data.languages, 4).slice(0, 3);
  const langBarColors = ["#D7FF3C", "#38BDF8", "#A78BFA"];
  const langRows = langs
    .map((l, i) => {
      const ly = 26 + i * 24;
      const nameTxt = tracker.track(l.name.length > 14 ? `${l.name.slice(0, 12)}..` : l.name, 400);
      const pctTxt = tracker.track(`${l.percent}%`, 700);
      const barW = Math.max(8, Math.round((l.percent / 100) * 116));
      return `
        <text x="14" y="${ly}" class="mono" font-size="10.5" font-weight="400" fill="#CBD5E1">${escXml(nameTxt)}</text>
        <rect x="118" y="${ly - 8}" width="116" height="7" rx="3.5" fill="#1E293B"/>
        <rect x="118" y="${ly - 8}" width="${barW}" height="7" rx="3.5" fill="${langBarColors[i]}"/>
        <text x="276" y="${ly}" text-anchor="end" class="mono" font-size="10.5" font-weight="700" fill="#F8FAFC">${escXml(pctTxt)}</text>
      `;
    })
    .join("");

  const footerTxt = tracker.track(
    "one building per day  ·  taller = more contributions  ·  updated daily",
    400
  );

  const extraCss = `
    @keyframes twinkle {
      0%, 100% { opacity: 0.45; }
      50% { opacity: 1; }
    }
    .star { animation: twinkle 4.2s infinite ease-in-out; }
  `;

  const body = `
    <text x="48" y="46" class="mono" font-size="15.5" font-weight="700" fill="${ACCENT}">${escXml(headerTag)}</text>
    ${samplePill}
    ${starsSvg}
    ${buildings.join("")}
    ${statsHud}
    <g transform="translate(944, 392)">
      <rect width="290" height="88" rx="10" fill="#0F172A" fill-opacity="0.74" stroke="#94A3B8" stroke-opacity="0.16"/>
      ${langRows}
    </g>
    <text x="48" y="${height - 26}" class="mono" font-size="12" font-weight="400" fill="#64748B">${escXml(footerTxt)}</text>
    <g transform="translate(944, ${height - 30})">
      <text x="0" y="4" class="mono" font-size="10.5" font-weight="400" fill="#64748B">${escXml(tracker.track("12 mo ago", 400))}</text>
      <line x1="72" y1="0" x2="232" y2="0" stroke="#64748B" stroke-opacity="0.55" stroke-width="1.2"/>
      <path d="M 228 -3.5 L 234 0 L 228 3.5" stroke="#64748B" stroke-opacity="0.7" stroke-width="1.2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
      <text x="246" y="4" class="mono" font-size="10.5" font-weight="400" fill="#94A3B8">${escXml(tracker.track("today", 400))}</text>
    </g>
  `;

  return wrapAuroraCard({
    width,
    height,
    fontSubsetter,
    tracker,
    idPrefix: "city3d",
    glows: [
      { cx: "36%", cy: "54%", r: "52%", color: "#312E81", opacity: 0.28 },
      { cx: "82%", cy: "50%", r: "42%", color: "#0891B2", opacity: 0.16 }
    ],
    extraCss,
    body
  });
}

/**
 * 8. Empty-Day Fish Tank (1280 x 300) — clean off-screen wrap so fish never swims backwards over commits
 */
export async function renderFishCard({ data, fontSubsetter }) {
  const width = 1280;
  const height = 300;
  const tracker = createCharTracker();

  const titleTxt = tracker.track("~/fish-tank", 700);
  const subTxt = tracker.track("the fish only eats empty days. the commits stay.", 400);
  const samplePill = data.isSample ? renderSamplePill(width - 144, 24, tracker) : "";

  const calendar = data.contributionCalendar;
  const weeks = (calendar?.weeks ?? []).slice(-53);

  const cell = 15.5;
  const gap = 6.0;
  const pitch = cell + gap;
  const gridW = Math.max(1, weeks.length) * pitch - gap;
  const gridX = (width - gridW) / 2;
  const gridY = 82;

  const commitShades = ["#1F4718", "#3B7A21", "#6EC425", "#D7FF3C"];
  const levelMap = {
    NONE: 0,
    FIRST_QUARTILE: 0,
    SECOND_QUARTILE: 1,
    THIRD_QUARTILE: 2,
    FOURTH_QUARTILE: 3
  };

  let emptyCount = 0;
  let activeCount = 0;
  let totalContribs = 0;
  const totalSteps = Math.max(1, weeks.length * 7);
  const cells = [];

  weeks.forEach((week, col) => {
    for (const day of week.contributionDays ?? []) {
      const row = day.weekday ?? 0;
      const x = gridX + col * pitch;
      const y = gridY + row * pitch;
      const count = day.contributionCount || 0;

      if (count > 0) {
        activeCount++;
        totalContribs += count;
        const idx = levelMap[day.contributionLevel] ?? 1;
        cells.push(
          `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cell}" height="${cell}" rx="3.4" fill="${commitShades[idx]}"/>`
        );
      } else {
        emptyCount++;
        const snakeIdx =
          row % 2 === 0 ? row * weeks.length + col : row * weeks.length + (weeks.length - 1 - col);
        const bucket = Math.min(23, Math.floor((snakeIdx / totalSteps) * 24));
        const cx = (x + cell / 2).toFixed(1);
        const cy = (y + cell / 2).toFixed(1);

        cells.push(
          `<rect x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${cell}" height="${cell}" rx="3.4" fill="#0F172A" fill-opacity="0.7" stroke="#334155" stroke-opacity="0.28" stroke-width="0.8"/>`,
          `<circle class="sq p-eat-${bucket}" cx="${cx}" cy="${cy}" r="2.7" fill="#7DD3FC" opacity="0"/>`
        );
      }
    }
  });

  const leftStats = tracker.track(
    `${activeCount} active days  ·  ${formatNum(totalContribs)} contributions  ·  ${emptyCount} empty days of fish food`,
    400
  );
  const rightStats = tracker.track("refilled daily", 400);

  const leftEdgeX = gridX - 20;
  const rightEdgeX = gridX + gridW + 20;
  const rowCy = (r) => Number((gridY + r * pitch + cell / 2).toFixed(1));
  const parkX = Number((rightEdgeX - 2).toFixed(1));
  const parkY = rowCy(6);

  const stops = [
    `0% { opacity: 1; transform: translate(${leftEdgeX.toFixed(1)}px, ${rowCy(0)}px) scaleX(1); }`
  ];
  for (let r = 0; r < 7; r++) {
    const startPct = 1 + (r / 7) * 20;
    const endPct = 1 + ((r + 0.86) / 7) * 20;
    const even = r % 2 === 0;
    const sx = even ? leftEdgeX.toFixed(1) : rightEdgeX.toFixed(1);
    const ex = even ? rightEdgeX.toFixed(1) : leftEdgeX.toFixed(1);
    const dir = even ? 1 : -1;
    stops.push(`${startPct.toFixed(1)}% { opacity: 1; transform: translate(${sx}px, ${rowCy(r)}px) scaleX(${dir}); }`);
    stops.push(`${endPct.toFixed(1)}% { opacity: 1; transform: translate(${ex}px, ${rowCy(r)}px) scaleX(${dir}); }`);
  }
  stops.push(
    `23% { opacity: 1; transform: translate(${parkX}px, ${parkY}px) scaleX(1); }`,
    `52% { opacity: 1; transform: translate(${parkX}px, ${(parkY - 5).toFixed(1)}px) scaleX(1); }`,
    `84% { opacity: 1; transform: translate(${parkX}px, ${parkY}px) scaleX(1); }`,
    `87% { opacity: 0; transform: translate(${(width + 30).toFixed(1)}px, ${parkY}px) scaleX(1); }`,
    `95% { opacity: 0; transform: translate(${(leftEdgeX - 30).toFixed(1)}px, ${rowCy(0)}px) scaleX(1); }`,
    `100% { opacity: 1; transform: translate(${leftEdgeX.toFixed(1)}px, ${rowCy(0)}px) scaleX(1); }`
  );

  const pelletKeyframes = Array.from({ length: 24 }, (_, b) => {
    const eatAt = (1.2 + (b / 23) * 19.6).toFixed(1);
    const goneAt = (Number(eatAt) + 1.4).toFixed(1);
    return `
    @keyframes pEat${b} {
      0%, ${eatAt}% { opacity: 0.92; transform: scale(1); }
      ${goneAt}%, 88% { opacity: 0.12; transform: scale(0.45); }
      95%, 100% { opacity: 0.92; transform: scale(1); }
    }
    .p-eat-${b} { animation: pEat${b} ${CYCLE} infinite ease-in-out; }`;
  }).join("");

  const extraCss = `
    ${pelletKeyframes}
    @keyframes fishSwim { ${stops.join("\n      ")} }
    .fish-mover {
      transform: translate(${parkX}px, ${parkY}px) scaleX(1);
      animation: fishSwim ${CYCLE} infinite linear;
    }
    @keyframes bubbleUp {
      0%, 15% { opacity: 0; transform: translateY(4px) scale(0.6); }
      40% { opacity: 0.85; transform: translateY(-10px) scale(1); }
      84%, 100% { opacity: 0; transform: translateY(-28px) scale(0.7); }
    }
    .bubble { animation: bubbleUp 4s infinite ease-out; }
  `;

  const body = `
    <polygon points="160,0 290,0 380,300 220,300" fill="#38BDF8" fill-opacity="0.045"/>
    <polygon points="560,0 710,0 820,300 630,300" fill="#38BDF8" fill-opacity="0.055"/>
    <polygon points="940,0 1070,0 1160,300 1000,300" fill="#38BDF8" fill-opacity="0.04"/>

    <text x="48" y="42" class="mono" font-size="16" font-weight="700" fill="${ACCENT}">${escXml(titleTxt)}</text>
    <text x="${data.isSample ? width - 166 : width - 48}" y="42" text-anchor="end" class="mono" font-size="13" font-weight="400" fill="#94A3B8">${escXml(subTxt)}</text>
    ${samplePill}

    ${cells.join("\n    ")}

    <g class="fish-mover">
      <path d="M -15 -6 L -7 0 L -15 6 Z" fill="#38BDF8"/>
      <ellipse cx="0" cy="0" rx="10" ry="6.5" fill="${ACCENT}"/>
      <path d="M -3 -6 Q 1 -11 5 -6 Z" fill="#38BDF8"/>
      <circle cx="5.5" cy="-1.5" r="1.8" fill="#080C1A"/>
    </g>
    <circle class="sq bubble" style="animation-delay:0.4s" cx="${parkX - 4}" cy="${parkY - 16}" r="2.6" fill="#7DD3FC"/>
    <circle class="sq bubble" style="animation-delay:1.8s" cx="${parkX + 5}" cy="${parkY - 24}" r="2" fill="#38BDF8"/>

    <text x="48" y="${height - 22}" class="mono" font-size="12.5" font-weight="400" fill="#94A3B8">${escXml(leftStats)}</text>
    <text x="${width - 48}" y="${height - 22}" text-anchor="end" class="mono" font-size="12.5" font-weight="400" fill="#64748B">${escXml(rightStats)}</text>
  `;

  return wrapAuroraCard({
    width,
    height,
    fontSubsetter,
    tracker,
    idPrefix: "fish",
    glows: [
      { cx: "50%", cy: "5%", r: "55%", color: "#0284C7", opacity: 0.2 },
      { cx: "80%", cy: "90%", r: "40%", color: "#4F46E5", opacity: 0.16 }
    ],
    extraCss,
    body
  });
}
