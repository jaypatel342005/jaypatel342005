import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CARDS_DIR = path.join(__dirname, "cards");
const CONFIG_PATH = path.join(__dirname, "config.json");
const PORT = Number(process.env.PORT || 4321);

function buildColumnHtml(bgMode, config) {
  const projects = (config.projects || []).slice(0, 4);
  const links = (config.links || []).slice(0, 4);
  const isDark = bgMode === "dark";

  const linkItems = links
    .map(
      (l, i) =>
        `<a href="${l.url}" target="_blank" rel="noreferrer" class="link-item"><img src="/cards/link-${i + 1}.svg" alt="${l.label}" style="width:100%" /></a>`
    )
    .join("");

  const projectItems = projects
    .map(
      (p, i) =>
        `<a href="${p.url}" target="_blank" rel="noreferrer" class="pair-item"><img src="/cards/project-${i + 1}.svg" alt="${p.name}" style="width:100%" /></a>`
    )
    .join("");

  return `
    <section class="gh-frame ${isDark ? "gh-dark" : "gh-light"}">
      <div class="gh-topbar">
        <span>${config.username} / README.md</span>
        <span class="badge">GitHub ${bgMode.toUpperCase()} · 896px</span>
      </div>
      <div class="gh-body">
        <img src="/cards/hero.svg" alt="Hero" class="full" />
        <img src="/cards/about.svg" alt="About" class="full" />
        <div class="links-row">${linkItems}</div>
        <img src="/cards/header-work.svg" alt="Featured Work" class="full" />
        <div class="pair-grid">${projectItems}</div>
        <img src="/cards/tools.svg" alt="Tools" class="full" />
        <img src="/cards/city-3d.svg" alt="3D Contribution City" class="full" />
        <img src="/cards/fish.svg" alt="Contribution Fish Tank" class="full" />
      </div>
    </section>
  `;
}

function buildHtml(config) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${config.username} — Profile README Preview</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
      background: #060913;
      color: #f8fafc;
    }
    .toolbar {
      max-width: 1840px;
      margin: 0 auto 20px;
      display: flex;
      gap: 10px;
      align-items: center;
      flex-wrap: wrap;
    }
    .toolbar h1 { font-size: 16px; margin: 0 auto 0 0; font-weight: 600; }
    .btn {
      border: 1px solid #334155;
      background: #0f172a;
      color: #e2e8f0;
      padding: 8px 14px;
      border-radius: 8px;
      cursor: pointer;
      font-size: 13px;
      font-weight: 600;
    }
    .btn.active { background: #d7ff3c; border-color: #d7ff3c; color: #080c1a; }
    .grid {
      display: flex;
      gap: 28px;
      justify-content: center;
      flex-wrap: wrap;
      align-items: flex-start;
    }
    .gh-frame {
      width: 100%;
      max-width: 896px;
      border-radius: 12px;
      overflow: hidden;
      border: 1px solid #30363d;
    }
    .gh-light { background: #ffffff; color: #1f2328; border-color: #d0d7de; }
    .gh-dark { background: #0d1117; color: #e6edf3; border-color: #30363d; }
    .gh-topbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 10px 18px;
      font-size: 12px;
      font-family: ui-monospace, monospace;
      border-bottom: 1px solid rgba(127,127,127,0.22);
    }
    .badge { opacity: 0.75; }
    .gh-body { padding: 24px; display: flex; flex-direction: column; gap: 14px; }
    .full { width: 100%; display: block; }
    .pair-grid { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 12px 2%; }
    .pair-item { width: 49%; display: block; }
    .links-row { display: flex; justify-content: space-between; gap: 2.66%; }
    .link-item { width: 23%; display: block; }
    img { display: block; height: auto; }
    .hidden { display: none !important; }
    .phone-wrap { max-width: 390px !important; }
    .phone-wrap .gh-body { padding: 12px; gap: 8px; }
  </style>
</head>
<body>
  <div class="toolbar">
    <h1>GitHub Profile README Preview (${config.username})</h1>
    <button class="btn active" onclick="setView('dark', this)">GitHub Dark</button>
    <button class="btn" onclick="setView('light', this)">GitHub Light</button>
    <button class="btn" onclick="setView('both', this)">Side by Side</button>
    <button class="btn" id="btn-phone" onclick="togglePhone(this)">Phone (390px)</button>
  </div>
  <div class="grid">
    <div id="col-dark" class="col-wrap" style="width:100%;max-width:896px">${buildColumnHtml("dark", config)}</div>
    <div id="col-light" class="col-wrap hidden" style="width:100%;max-width:896px">${buildColumnHtml("light", config)}</div>
  </div>
  <script>
    function setView(mode, btn) {
      document.querySelectorAll('.toolbar .btn').forEach(b => {
        if (b.id !== 'btn-phone') b.classList.remove('active');
      });
      btn.classList.add('active');
      document.getElementById('col-light').classList.toggle('hidden', mode === 'dark');
      document.getElementById('col-dark').classList.toggle('hidden', mode === 'light');
    }
    function togglePhone(btn) {
      const active = btn.classList.toggle('active');
      document.querySelectorAll('.col-wrap').forEach(el => el.classList.toggle('phone-wrap', active));
    }
  </script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  try {
    const urlPath = (req.url || "/").split("?")[0];
    if (urlPath === "/") {
      const config = JSON.parse(await fs.readFile(CONFIG_PATH, "utf8"));
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      res.end(buildHtml(config));
      return;
    }

    if (urlPath.startsWith("/cards/") && urlPath.endsWith(".svg")) {
      const fileName = path.basename(urlPath);
      const svg = await fs.readFile(path.join(CARDS_DIR, fileName));
      res.writeHead(200, { "Content-Type": "image/svg+xml; charset=utf-8", "Cache-Control": "no-store" });
      res.end(svg);
      return;
    }

    res.writeHead(404);
    res.end("Not found");
  } catch (err) {
    res.writeHead(500);
    res.end(String(err));
  }
});

server.listen(PORT, "127.0.0.1", () => {
  console.log(`Preview server running at http://localhost:${PORT}`);
});
