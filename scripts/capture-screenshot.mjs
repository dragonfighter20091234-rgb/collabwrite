import { chromium } from "playwright-core";
import { mkdir } from "node:fs/promises";
import { dirname, resolve } from "node:path";

const target = resolve("docs/screenshots/collabwrite-editor.png");
await mkdir(dirname(target), { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  await page.goto(process.env.SCREENSHOT_URL ?? "http://localhost:3000/", { waitUntil: "networkidle" });
  await page.locator(".editor-canvas").waitFor({ state: "visible", timeout: 15000 });
  await page.screenshot({ path: target, fullPage: true });
  process.stdout.write(`Saved ${target}\n`);
} finally {
  await browser.close();
}
