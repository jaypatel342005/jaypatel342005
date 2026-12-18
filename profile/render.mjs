import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  renderAboutCard,
  renderFooterCard,
  renderHeaderCard,
  renderLanguagesCard,
  renderLinkCard,
  renderProjectCard,
  renderProjectsHeadingCard,
  renderStackCard,
  renderStatsCard,
  renderStreakCard
} from "./lib/cards.mjs";
import { renderCity3DCard, renderFishCard } from "./lib/cards-scene.mjs";
import { FontSubsetter } from "./lib/font.mjs";
import { buildPortraitMatrix } from "./lib/portrait.mjs";
import { buildSampleData } from "./lib/sample-data.mjs";
import { resolveTheme } from "./lib/theme.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const CONFIG_PATH = path.join(__dirname, "config.json");
const DATA_PATH = path.join(__dirname, "data", "github.json");
const CARDS_DIR = path.join(__dirname, "cards");
const FONTS_DIR = path.join(__dirname, "fonts");
const README_PATH = path.join(ROOT_DIR, "README.md");

/**
 * Load fetched GitHub data if available, otherwise return clearly marked sample data.
 */
async function loadGitHubData(username) {
  try {
    const raw = await fs.readFile(DATA_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return { ...parsed, isSample: false };
  } catch (err) {
    if (err.code !== "ENOENT") {
      throw err;
    }
    console.log("No profile/data/github.json found; rendering with Sample data.");
    return buildSampleData(username);
  }
}

/**
 * Build a <picture> block switching between dark and light SVG cards via prefers-color-scheme.
 */
function pictureTag(baseName, width, alt) {
  const safeAlt = String(alt).replace(/"/g, "&quot;");
  return [
    `<picture>`,
    `  <source media="(prefers-color-scheme: dark)" srcset="profile/cards/${baseName}-dark.svg" />`,
    `  <source media="(prefers-color-scheme: light)" srcset="profile/cards/${baseName}-light.svg" />`,
    `  <img src="profile/cards/${baseName}-light.svg" alt="${safeAlt}" width="${width}" />`,
    `</picture>`
  ].join("\n");
}

function linkedPictureTag(url, baseName, width, alt) {
  const pic = pictureTag(baseName, width, alt)
    .split("\n")
    .map((line) => `  ${line}`)
    .join("\n");
  return `<a href="${url}">\n${pic}\n</a>`;
}

/**
 * Generate root README.md embedding all cards with GitHub-compatible <picture> blocks.
 */
function buildReadme(config) {
  const projects = (config.projects || []).slice(0, 4);
  const links = (config.links || []).slice(0, 4);

  const projectRows = [];
  for (let i = 0; i < projects.length; i += 2) {
    const pair = projects.slice(i, i + 2).map((proj, offset) => {
      const idx = i + offset + 1;
      return linkedPictureTag(
        proj.url,
        `project-${idx}`,
        "49%",
        `${proj.name} — ${proj.description}`
      );
    });
    projectRows.push(`<div align="center">\n${pair.join("\n")}\n</div>`);
  }

  const linkItems = links.map((link, idx) =>
    linkedPictureTag(link.url, `link-${idx + 1}`, "23%", `${link.label}: ${link.handle}`)
  );

  return `<div align="center">

${pictureTag("header", "100%", `${config.shortName} — ${config.role}`)}

<br/>

${pictureTag("about", "100%", `About ${config.username} git log`)}

<br/>

${pictureTag("stack", "100%", `Tech stack: ${(config.stack || []).join(", ")}`)}

<br/>

<div align="center">
${pictureTag("stats", "49%", `${config.username} GitHub stats`)}
${pictureTag("languages", "49%", `${config.username} top languages`)}
</div>

<br/>

${pictureTag("city-3d", "100%", `${config.username} 3D isometric contribution city`)}

<br/>

${pictureTag("streak", "100%", `${config.username} contribution streak`)}

<br/>

${pictureTag("fish", "100%", `${config.username} contribution tank — fish eats empty days only`)}

<br/>

${pictureTag("projects-heading", "100%", "Featured projects")}

${projectRows.join("\n\n")}

<br/>

<div align="center">
${linkItems.join("\n")}
</div>

<br/>

${pictureTag("footer", "100%", "git push origin main — Everything up-to-date")}

</div>
`;
}

async function main() {
  const config = JSON.parse(await fs.readFile(CONFIG_PATH, "utf8"));
  const data = await loadGitHubData(config.username);
  const photoPath = path.resolve(ROOT_DIR, config.photo || "profile/avatar.png");
  const portrait = await buildPortraitMatrix(photoPath, config.photoCrop);
  const fontSubsetter = new FontSubsetter(FONTS_DIR);

  await fs.mkdir(CARDS_DIR, { recursive: true });
  const generatedFiles = new Set();

  const writeCard = async (name, svg) => {
    const filePath = path.join(CARDS_DIR, name);
    await fs.writeFile(filePath, svg, "utf8");
    generatedFiles.add(name);
  };

  for (const mode of ["light", "dark"]) {
    const theme = resolveTheme(config.theme, mode);

    await writeCard(`header-${mode}.svg`, await renderHeaderCard({ config, portrait, theme, fontSubsetter }));
    await writeCard(`about-${mode}.svg`, await renderAboutCard({ config, theme, fontSubsetter }));
    await writeCard(`stack-${mode}.svg`, await renderStackCard({ config, theme, fontSubsetter }));
    await writeCard(`stats-${mode}.svg`, await renderStatsCard({ data, theme, fontSubsetter }));
    await writeCard(`languages-${mode}.svg`, await renderLanguagesCard({ data, theme, fontSubsetter }));
    await writeCard(`city-3d-${mode}.svg`, await renderCity3DCard({ data, theme, fontSubsetter }));
    await writeCard(`streak-${mode}.svg`, await renderStreakCard({ data, theme, fontSubsetter }));
    await writeCard(`fish-${mode}.svg`, await renderFishCard({ data, theme, fontSubsetter }));
    await writeCard(
      `projects-heading-${mode}.svg`,
      await renderProjectsHeadingCard({ config, theme, fontSubsetter })
    );

    const projects = (config.projects || []).slice(0, 4);
    for (let i = 0; i < projects.length; i++) {
      await writeCard(
        `project-${i + 1}-${mode}.svg`,
        await renderProjectCard({ project: projects[i], index: i, theme, fontSubsetter })
      );
    }

    const links = (config.links || []).slice(0, 4);
    for (let i = 0; i < links.length; i++) {
      await writeCard(
        `link-${i + 1}-${mode}.svg`,
        await renderLinkCard({ link: links[i], index: i, theme, fontSubsetter })
      );
    }

    await writeCard(`footer-${mode}.svg`, await renderFooterCard({ theme, fontSubsetter }));
  }

  // Remove stale SVGs if config item count shrank
  const existing = await fs.readdir(CARDS_DIR);
  for (const file of existing) {
    if (file.endsWith(".svg") && !generatedFiles.has(file)) {
      await fs.unlink(path.join(CARDS_DIR, file));
    }
  }

  const readmeContent = buildReadme(config);
  await fs.writeFile(README_PATH, readmeContent, "utf8");
  console.log(`Rendered ${generatedFiles.size} SVG cards into profile/cards/ and updated README.md.`);
}

main().catch((err) => {
  console.error("Render failed:", err);
  process.exit(1);
});
