// Captures real screenshots of every DPCMS page into presentation/screenshots/*.png
// Uses the installed Google Chrome via puppeteer-core. Sets the mock auth session
// in localStorage so admin (protected) routes render.
import puppeteer from "puppeteer-core";
import { mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const __dirname = dirname(fileURLToPath(import.meta.url));
const OUT = join(__dirname, "..", "presentation", "screenshots");
mkdirSync(OUT, { recursive: true });

const CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
const BASE = "http://localhost:3000";
const SESSION = JSON.stringify({ email: "admin@kscb.org", username: "admin", role: "ADMIN" });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// [filename, route, optional tabLabel to click before shooting]
const PAGES = [
  ["01-dashboard", "/dashboard"],
  ["02-consent-overview", "/consent"],
  ["03-consent-records", "/consent/list"],
  ["04-consent-purposes", "/consent/purposes"],
  ["05-consent-collect", "/consent/collect"],
  ["06-notices-list", "/notices"],
  ["07-notice-editor", "/notices/new"],
  ["08-notice-templates", "/notices/templates"],
  ["09-notification-templates", "/notifications/templates"],
  ["10-rights", "/rights"],
  ["11-grievances", "/grievances"],
  ["12-breach-dashboard", "/breach"],
  ["13-breach-list", "/breach/list"],
  ["14-breach-detail", "/breach/br-010"],
  ["15-breach-report", "/breach/br-010/reports/new"],
  ["16-cookies-list", "/cookies"],
  ["17-cookie-builder", "/cookies/new"],
  ["18-cookie-logs", "/cookies/logs"],
  ["19-audit-log", "/audit"],
  ["20-settings-org", "/settings"],
  ["21-settings-security", "/settings", "Security"],
  ["22-settings-roles", "/settings", "Roles"],
];

async function shoot(page, name) {
  await page.screenshot({ path: join(OUT, `${name}.png`) });
  console.log("captured", name);
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: "new",
  args: ["--no-sandbox", "--window-size=1440,900"],
});
const page = await browser.newPage();
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 2 });

// 1) Login page (no session yet)
await page.goto(`${BASE}/`, { waitUntil: "networkidle2" });
await sleep(800);
await shoot(page, "00-login");

// 2) Seed auth session, then capture protected routes
await page.evaluate((s) => localStorage.setItem("dpcms_session", s), SESSION);

for (const [name, route, tab] of PAGES) {
  await page.goto(`${BASE}${route}`, { waitUntil: "networkidle2" });
  await sleep(1100);
  if (tab) {
    await page.evaluate((label) => {
      const btn = [...document.querySelectorAll("button,[role=tab]")].find(
        (b) => b.innerText.trim() === label || b.innerText.trim().endsWith(label)
      );
      if (btn) btn.click();
    }, tab);
    await sleep(700);
  }
  await shoot(page, name);
}

// 3) Public consent page (renders regardless of auth)
await page.goto(`${BASE}/consent/grant`, { waitUntil: "networkidle2" });
await sleep(900);
await shoot(page, "23-public-consent");

await browser.close();
console.log("DONE");
