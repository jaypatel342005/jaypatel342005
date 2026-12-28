import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  renderAboutCard,
  renderCity3DCard,
  renderFishCard,
  renderHeroCard,
  renderLinkCard,
  renderProjectCard,
  renderToolsCard,
  renderWorkHeadingCard
} from "./lib/aurora-cards.mjs";
import { FontSubsetter } from "./lib/font.mjs";
import { buildSampleData } from "./lib/sample-data.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const CONFIG_PATH = path.join(__dirname, "config.json");
const DATA_PATH = path.join(__dirname, "data", "github.json");
const CARDS_DIR = path.join(__dirname, "cards");
const FONTS_DIR = path.join(__dirname, "fonts");
const README_PATH = path.join(ROOT_DIR, "README.md");

async function loadGitHubData(username) {
  try {
    const raw = await fs.readFile(DATA_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return { ...parsed, isSample: false };
  } catch (err) {
    if (err.code !== "ENOENT") throw err;
    console.log("No profile/data/github.json found; rendering with Sample data.");
    return buildSampleData(username);
  }
}

function imgTag(fileName, width, alt) {
  const safeAlt = String(alt).replace(/"/g, "&quot;");
  return `<img src="profile/cards/${fileName}" width="${width}" alt="${safeAlt}">`;
}

function buildReadme(config) {
  const projects = (config.projects || []).slice(0, 4);
  const links = (config.links || []).slice(0, 4);

  const linkHtml = links
    .map((l, i) => `  <a href="${l.url}">${imgTag(`link-${i + 1}.svg`, "23%", `${l.label} ${l.handle}`)}</a>`)
    .join("\n");

  const projectHtml = projects
    .map((p, i) => `  <a href="${p.url}">${imgTag(`project-${i + 1}.svg`, "49%", `${p.name}: ${p.description}`)}</a>`)
    .join("\n");

  return `<p align="center">
  ${imgTag("hero.svg", "100%", `${config.name} — ${config.role}. Animated black hole accretion disk drawn from the last 12 months of daily GitHub contributions.`)}
</p>

<p align="center">
  ${imgTag("about.svg", "100%", (config.aboutSummary || []).join(" "))}
</p>

<p align="center">
${linkHtml}
</p>

<p align="center">
  ${imgTag("header-work.svg", "100%", "Featured work")}
</p>

<p align="center">
${projectHtml}
</p>

<p align="center">
  ${imgTag("tools.svg", "100%", `Tools I use: ${(config.stack || []).join(", ")}`)}
</p>

<p align="center">
  ${imgTag("city-3d.svg", "100%", `${config.username} 3D contribution city with stats and languages`)}
</p>

<p align="center">
  ${imgTag("fish.svg", "100%", `${config.username} fish tank — fish eats only empty days`)}
</p>
`;
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, "utf8"));
  const data = await loadGitHubData(config.username);
  const fontSubsetter = new FontSubsetter(FONTS_DIR);

  await fs.mkdir(CARDS_DIR, { recursive: true });
  const generated = new Set();

  const writeCard = async (name, svg) => {
    await fs.writeFile(path.join(CARDS_DIR, name), svg, "utf8");
    generated.add(name);
  };

  await writeCard("hero.svg", await renderHeroCard({ config, data, fontSubsetter }));
  await writeCard("about.svg", await renderAboutCard({ config, fontSubsetter }));

  const links = (config.links || []).slice(0, 4);
  for (let i = 0; i < links.length; i++) {
    await writeCard(`link-${i + 1}.svg`, await renderLinkCard({ link: links[i], index: i, fontSubsetter }));
  }

  await writeCard("header-work.svg", await renderWorkHeadingCard({ fontSubsetter }));

  const projects = (config.projects || []).slice(0, 4);
  for (let i = 0; i < projects.length; i++) {
    await writeCard(
      `project-${i + 1}.svg`,
      await renderProjectCard({ project: projects[i], index: i, fontSubsetter })
    );
  }

  await writeCard("tools.svg", await renderToolsCard({ config, fontSubsetter }));
  await writeCard("city-3d.svg", await renderCity3DCard({ data, fontSubsetter }));
  await writeCard("fish.svg", await renderFishCard({ data, fontSubsetter }));

  // Clean up any stale SVG files from older layouts
  const existing = await fs.readdir(CARDS_DIR);
  for (const file of existing) {
    if (file.endsWith(".svg") && !generated.has(file)) {
      await fs.unlink(path.join(CARDS_DIR, file));
    }
  }

  await fs.writeFile(README_PATH, buildReadme(config), "utf8");
  console.log(`Rendered ${generated.size} SVG cards into profile/cards/ and updated README.md.`);
}

main().catch((err) => {
  console.error("Render failed:", err);
  process.exit(1);
});
