import { mkdir, readFile, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";

const origin = process.env.APP_ORIGIN ?? "http://localhost:3000";
const credentials = JSON.parse(await readFile(".local/demo-credentials.json", "utf8"));
const e2e = JSON.parse(await readFile(".local/demo-e2e.json", "utf8"));
await mkdir(".local/ui-audit", { recursive: true });
const findings: unknown[] = [];

for (const viewport of [
  { name: "desktop", width: 1440, height: 1000 },
  { name: "tablet", width: 820, height: 1000 },
  { name: "phone", width: 390, height: 844 },
]) {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({
    viewport: { width: viewport.width, height: viewport.height },
    reducedMotion: "reduce",
  });
  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });
  await page.goto(`${origin}/sign-in`, { waitUntil: "networkidle" });
  await page.getByLabel(/email/i).fill(credentials.operator.email);
  await page.getByLabel(/password/i).fill(credentials.operator.password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await page.waitForURL(/\/o\/demo/, { timeout: 10000 });
  await page.goto(`${origin}/o/demo/batches`, { waitUntil: "networkidle" });
  await page.screenshot({ path: `.local/ui-audit/${viewport.name}-batches.png`, fullPage: true });
  await page.goto(`${origin}/o/demo/batches/${e2e.batch_id}`, { waitUntil: "networkidle" });
  await page.screenshot({ path: `.local/ui-audit/${viewport.name}-detail.png`, fullPage: true });
  const detailMetrics = await page.evaluate(() => {
    const scrollWidth = document.documentElement.scrollWidth;
    const innerWidth = window.innerWidth;
    const buttons = Array.from(document.querySelectorAll("button,a,input"))
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          text: element.textContent?.trim().slice(0, 40) ?? element.tagName,
          width: rect.width,
          height: rect.height,
          visible: rect.width > 0 && rect.height > 0,
        };
      })
      .filter((item) => item.visible);
    return {
      scrollWidth,
      innerWidth,
      horizontalOverflow: scrollWidth > innerWidth + 1,
      smallTargets: buttons.filter((item) => item.height < 40).slice(0, 10),
    };
  });
  findings.push({
    viewport: viewport.name,
    url: page.url(),
    consoleErrors: [...consoleErrors],
    metrics: detailMetrics,
  });
  await page.getByRole("link", { name: "payout-001" }).click();
  await page.waitForURL(/\/rows\//, { timeout: 10000 });
  await page.screenshot({ path: `.local/ui-audit/${viewport.name}-row.png`, fullPage: true });
  const metrics = await page.evaluate(() => {
    const scrollWidth = document.documentElement.scrollWidth;
    const innerWidth = window.innerWidth;
    const buttons = Array.from(document.querySelectorAll("button,a,input"))
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          text: element.textContent?.trim().slice(0, 40) ?? element.tagName,
          width: rect.width,
          height: rect.height,
          visible: rect.width > 0 && rect.height > 0,
        };
      })
      .filter((item) => item.visible);
    return {
      scrollWidth,
      innerWidth,
      horizontalOverflow: scrollWidth > innerWidth + 1,
      smallTargets: buttons.filter((item) => item.height < 40).slice(0, 10),
    };
  });
  findings.push({ viewport: viewport.name, url: page.url(), consoleErrors, metrics });
  await browser.close();
}
await writeFile(".local/ui-audit/findings.json", JSON.stringify(findings, null, 2));
console.log(JSON.stringify(findings, null, 2));
