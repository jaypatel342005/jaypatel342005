import fs from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const CARDS_DIR = path.join(__dirname, "cards");
const CONFIG_PATH = path.join(__dirname, "config.json");
const PORT = Number(process.env.PORT || 4321);

function buildColumnHtml(mode, config) {
  const projects = (config.projects || []).slice(0, 4);
  const links = (config.links || []).slice(0, 4);
  const isDark = mode === "dark";

  const projectRows = [];
  for (let i = 0; i < projects.length; i += 2) {
    const pair = projects
      .slice(i, i + 2)
      .map(
        (p, off) =>
          `<a href="${p.url}" target="_blank" rel="noreferrer" class="pair-item"><img src="/cards/project-${i + off + 1}-${mode}.svg" alt="${p.name}" style="width:100%" /></a>`
      )
      .join("");
    projectRows.push(`<div class="pair-row">${pair}</div>`);
  }

  const linkItems = links
    .map(
      (l, i) =>
        `<a href="${l.url}" target="_blank" rel="noreferrer" class="link-item"><img src="/cards/link-${i + 1}-${mode}.svg" alt="${l.label}" style="width:100%" /></a>`
    )
    .join("");

  return `
    <section class="gh-frame ${isDark ? "gh-dark" : "gh-light"}">
      <div class="gh-topbar">
        <span>${config.username} / README.md</span>
        <span class="badge">${mode.toUpperCase()} MODE · 896px GitHub README width</span>
      </div>
      <div class="gh-body">
        <img src="/cards/header-${mode}.svg" alt="Header" class="full" />
        <img src="/cards/about-${mode}.svg" alt="About" class="full" />
        <img src="/cards/stack-${mode}.svg" alt="Stack" class="full" />
        <div class="pair-row">
          <div class="pair-item"><img src="/cards/stats-${mode}.svg" alt="Stats" style="width:100%" /></div>
          <div class="pair-item"><img src="/cards/languages-${mode}.svg" alt="Languages" style="width:100%" /></div>
        </div>
        <img src="/cards/city-3d-${mode}.svg" alt="3D Contribution City" class="full" />
        <img src="/cards/streak-${mode}.svg" alt="Streak" class="full" />
        <img src="/cards/fish-${mode}.svg" alt="Contribution Fish Tank" class="full" />
        <img src="/cards/projects-heading-${mode}.svg" alt="Projects Heading" class="full" />
        ${projectRows.join("\n")}
        <div class="links-row">${linkItems}</div>
        <img src="/cards/footer-${mode}.svg" alt="Footer" class="full" />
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
  <title>${config.username} — Profile Cards Preview</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px;
      font-family: ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif;
      background: #1c1917;
      color: #f5f5f4;
    }
    .toolbar {
      max-width: 1840px;
      margin: 0 auto 20px;
      display: flex;
      gap: 10px;
      align-items: center;
      flex-wrap: wrap;
    }
    .toolbar h1 {
      font-size: 16px;
      margin: 0 auto 0 0;
      font-weight: 600;
    }
    .btn {
      border: 1px solid #44403c;
      background: #292524;
      color: #f5f5f4;
      padding: 8px 14px;
      border-radius: 8px;
      cursor: pointer;
      font-size: 13px;
      font-weight: 600;
    }
    .btn.active {
      background: #e1141a;
      border-color: #e1141a;
    }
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
      border: 1px solid #d0d7de;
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
    .gh-body {
      padding: 24px;
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .full { width: 100%; display: block; }
    .pair-row {
      display: flex;
      justify-content: space-between;
      gap: 2%;
    }
    .pair-item { width: 49%; display: block; }
    .links-row {
      display: flex;
      justify-content: space-between;
      gap: 2.66%;
    }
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
    <button class="btn active" onclick="setView('both', this)">Side by Side</button>
    <button class="btn" onclick="setView('light', this)">Light Only</button>
    <button class="btn" onclick="setView('dark', this)">Dark Only</button>
    <button class="btn" id="btn-phone" onclick="togglePhone(this)">Phone (390px)</button>
  </div>
  <div class="grid">
    <div id="col-light" class="col-wrap" style="width:100%;max-width:896px">${buildColumnHtml("light", config)}</div>
    <div id="col-dark" class="col-wrap" style="width:100%;max-width:896px">${buildColumnHtml("dark", config)}</div>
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
      const svgPath = path.join(CARDS_DIR, fileName);
      const svg = await fs.readFile(svgPath);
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
