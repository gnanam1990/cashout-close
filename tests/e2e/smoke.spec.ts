import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

test("operator can sign in and inspect a closed reconciliation", async ({ page }) => {
  const credentials = JSON.parse(await readFile(".local/demo-credentials.json", "utf8"));
  const evidence = JSON.parse(await readFile(".local/demo-e2e.json", "utf8"));
  await page.goto("/sign-in");
  await page.getByLabel(/email/i).fill(credentials.operator.email);
  await page.getByLabel(/password/i).fill(credentials.operator.password);
  await page.getByRole("button", { name: /sign in/i }).click();
  await expect(page).toHaveURL(/\/o\/demo/);
  await page.goto(`/o/demo/batches/${evidence.batch_id}`);
  await expect(page.getByRole("heading", { name: evidence.batch_ref })).toBeVisible();
  await expect(page.getByText(/CMC/).first()).toBeVisible();
  await page.getByRole("link", { name: "payout-001" }).click();
  await expect(page.getByText("Row drill-down")).toBeVisible();
  await expect(page.getByText("Approval → benchmark")).toBeVisible();
  await expect(page.getByText("Residual gross − fee − net")).toBeVisible();
  await page.goto(`/o/demo/batches/${evidence.batch_id}`);
  await page.getByRole("link", { name: "payout-002" }).click();
  await expect(page.getByText("RESIDUAL_OVER_TOLERANCE")).toBeVisible();
  await page.goto(`/o/demo/batches/${evidence.batch_id}`);
  await expect(page.getByRole("link", { name: /download redacted csv/i })).toBeVisible();
});
