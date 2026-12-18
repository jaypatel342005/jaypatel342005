/**
 * Deterministic sample GitHub dataset used ONLY when profile/data/github.json is absent.
 * Cards rendering from this data display a visible "Sample data" badge.
 */
export function buildSampleData(username = "developer") {
  const weeks = [];
  const endDate = new Date(Date.UTC(2026, 11, 18));
  // Start on the Sunday 52 weeks earlier (53 columns total)
  const startDate = new Date(endDate);
  startDate.setUTCDate(startDate.getUTCDate() - (52 * 7 + startDate.getUTCDay()));

  let totalContributions = 0;
  const cursor = new Date(startDate);
  let dayIdx = 0;

  while (cursor <= endDate) {
    const weekDays = [];
    for (let w = 0; w < 7 && cursor <= endDate; w++) {
      const iso = cursor.toISOString().slice(0, 10);
      // Craft a natural-looking pattern with a clean 19-day streak around Aug-Sep
      const hash = Math.abs(Math.sin(dayIdx * 19.37) * 10000);
      const frac = hash - Math.floor(hash);
      let count = 0;

      if (dayIdx >= 225 && dayIdx <= 243) {
        count = 2 + Math.floor(frac * 7);
      } else if (dayIdx >= 361) {
        count = 2 + Math.floor(frac * 5);
      } else if (frac > 0.34) {
        count = frac > 0.88 ? 8 : frac > 0.72 ? 5 : frac > 0.52 ? 3 : 1;
      }

      const level =
        count === 0
          ? "NONE"
          : count <= 2
            ? "FIRST_QUARTILE"
            : count <= 4
              ? "SECOND_QUARTILE"
              : count <= 6
                ? "THIRD_QUARTILE"
                : "FOURTH_QUARTILE";

      weekDays.push({
        contributionCount: count,
        date: iso,
        weekday: w,
        contributionLevel: level
      });
      totalContributions += count;
      cursor.setUTCDate(cursor.getUTCDate() + 1);
      dayIdx++;
    }
    weeks.push({ contributionDays: weekDays });
  }

  return {
    isSample: true,
    username,
    stats: {
      commits: 642,
      pullRequests: 28,
      issues: 14,
      stars: 19,
      repos: 24,
      followers: 13
    },
    languages: [
      { name: "Python", size: 48000 },
      { name: "TypeScript", size: 22000 },
      { name: "JavaScript", size: 15000 },
      { name: "Jupyter Notebook", size: 9000 },
      { name: "Java", size: 6000 }
    ],
    contributionCalendar: {
      totalContributions,
      weeks
    }
  };
}

/**
 * Compute total contributions, current streak, and longest streak (with exact dates)
 * from a GitHub GraphQL contributionCalendar object.
 */
export function computeStreaks(calendar) {
  const days = (calendar?.weeks ?? [])
    .flatMap((w) => w.contributionDays ?? [])
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date));

  if (days.length === 0) {
    return {
      total: 0,
      rangeStart: "",
      rangeEnd: "",
      current: { length: 0, start: "", end: "" },
      longest: { length: 0, start: "", end: "", dates: new Set() }
    };
  }

  let bestLen = 0;
  let bestStart = "";
  let bestEnd = "";
  let runLen = 0;
  let runStart = "";

  for (const d of days) {
    if (d.contributionCount > 0) {
      if (runLen === 0) runStart = d.date;
      runLen++;
      if (runLen >= bestLen) {
        bestLen = runLen;
        bestStart = runStart;
        bestEnd = d.date;
      }
    } else {
      runLen = 0;
      runStart = "";
    }
  }

  const longestDates = new Set();
  if (bestLen > 0) {
    for (const d of days) {
      if (d.date >= bestStart && d.date <= bestEnd) {
        longestDates.add(d.date);
      }
    }
  }

  // Current streak: include today if >0, or start counting from yesterday if today is 0
  let curLen = 0;
  let curEnd = "";
  let curStart = "";
  let idx = days.length - 1;
  if (idx >= 0 && days[idx].contributionCount === 0) {
    idx--;
  }
  while (idx >= 0 && days[idx].contributionCount > 0) {
    if (curLen === 0) curEnd = days[idx].date;
    curStart = days[idx].date;
    curLen++;
    idx--;
  }

  const total =
    calendar?.totalContributions ??
    days.reduce((sum, d) => sum + (d.contributionCount || 0), 0);

  return {
    total,
    rangeStart: days[0].date,
    rangeEnd: days[days.length - 1].date,
    current: { length: curLen, start: curStart, end: curEnd },
    longest: { length: bestLen, start: bestStart, end: bestEnd, dates: longestDates }
  };
}

/**
 * Normalize language sizes into top entries + "Other" whose integer percentages sum to exactly 100.
 */
export function computeLanguageGrid(languages = [], maxEntries = 5) {
  const clean = languages.filter((l) => (l.size ?? 0) > 0);
  if (clean.length === 0) {
    return [{ name: "Unknown", percent: 100 }];
  }

  const sorted = [...clean].sort((a, b) => b.size - a.size);
  const top = sorted.slice(0, maxEntries);
  const restSize = sorted.slice(maxEntries).reduce((sum, l) => sum + l.size, 0);
  if (restSize > 0) {
    top.push({ name: "Other", size: restSize });
  }

  const totalSize = top.reduce((sum, l) => sum + l.size, 0);
  const exact = top.map((l) => ({
    name: l.name,
    raw: (l.size / totalSize) * 100
  }));

  const floors = exact.map((e) => ({
    name: e.name,
    percent: Math.floor(e.raw),
    rem: e.raw - Math.floor(e.raw)
  }));

  let remainder = 100 - floors.reduce((sum, f) => sum + f.percent, 0);
  const byRem = floors
    .map((f, idx) => ({ idx, rem: f.rem }))
    .sort((a, b) => b.rem - a.rem);

  for (let i = 0; i < remainder; i++) {
    floors[byRem[i % byRem.length].idx].percent += 1;
  }

  return floors.filter((f) => f.percent > 0).map(({ name, percent }) => ({ name, percent }));
}
