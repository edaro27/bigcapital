import { test, expect, type Page } from "@playwright/test";
import { faker } from "@faker-js/faker";
import { createCustomerViaApi, createItemViaApi, readApiAuth } from "./_api";
import {
  selectCustomer,
  selectEntryItem,
  waitForInvoiceForm,
  waitForInvoicesList,
} from "./_invoices";

const API_BASE = process.env.PLAYWRIGHT_TEST_API_URL || "http://localhost:3000";

/**
 * Selects a sales channel in the invoice form header popover.
 */
async function selectSalesChannel(page: Page, channelName: string) {
  const trigger = page.getByRole("button", {
    name: /Select a sales channel/i,
  });
  await trigger.click();

  const option = page.getByRole("menuitem", { name: channelName }).first();
  await expect(option).toBeVisible({ timeout: 10_000 });
  await option.click();
  await expect(page.getByRole("button", { name: channelName })).toBeVisible({
    timeout: 10_000,
  });
}

test.describe("sales channels & reporting", () => {
  test("should create, rename, archive, and restore a sales channel.", async ({
    page,
  }) => {
    const channelName = `E2E Channel ${faker.string.alphanumeric(6)}`;
    const renamedChannel = `${channelName} Updated`;

    await page.goto("/sales-channels");
    await expect(
      page.getByRole("heading", { name: "Sales Channels", level: 2 }),
    ).toBeVisible({ timeout: 30_000 });

    await page.getByPlaceholder("New sales channel").fill(channelName);
    await page.getByRole("button", { name: "Add channel" }).click();

    const row = page
      .locator("tbody tr")
      .filter({ has: page.locator(`input[value="${channelName}"]`) });
    await expect(row).toBeVisible({ timeout: 15_000 });
    await expect(row).toContainText("Active");

    const nameInput = row.locator("input");
    await nameInput.fill(renamedChannel);

    const renamedRow = page
      .locator("tbody tr")
      .filter({ has: page.locator(`input[value="${renamedChannel}"]`) });
    await expect(renamedRow).toBeVisible({ timeout: 15_000 });
    await renamedRow.getByRole("button", { name: "Save" }).click();

    await renamedRow.getByRole("button", { name: "Archive" }).click();
    await expect(renamedRow).toContainText("Archived", { timeout: 15_000 });

    await renamedRow.getByRole("button", { name: "Restore" }).click();
    await expect(renamedRow).toContainText("Active", { timeout: 15_000 });
  });

  test("should assign a sales channel, override line total, and report sales by channel.", async ({
    page,
  }) => {
    const auth = readApiAuth();
    const customerName = `E2E SC Customer ${faker.string.alphanumeric(6)}`;
    const itemName = `E2E SC Item ${faker.string.alphanumeric(6)}`;
    const channelName = `E2E SC Channel ${faker.string.alphanumeric(6)}`;
    const overriddenTotal = "120.00";

    await createCustomerViaApi(API_BASE, auth, { displayName: customerName });
    await createItemViaApi(API_BASE, auth, {
      name: itemName,
      type: "service",
      sellPrice: 25,
    });

    await page.goto("/sales-channels");
    await expect(
      page.getByRole("heading", { name: "Sales Channels", level: 2 }),
    ).toBeVisible({ timeout: 30_000 });
    await page.getByPlaceholder("New sales channel").fill(channelName);
    await page.getByRole("button", { name: "Add channel" }).click();
    await expect(
      page
        .locator("tbody tr")
        .filter({ has: page.locator(`input[value="${channelName}"]`) }),
    ).toBeVisible({ timeout: 15_000 });

    await page.goto("/invoices/new");
    await waitForInvoiceForm(page, "New Invoice");

    await selectCustomer(page, customerName);
    await selectSalesChannel(page, channelName);
    await selectEntryItem(page, itemName);

    const firstEntryRow = page.locator(".tbody .tr").first();
    const totalInput = firstEntryRow.locator("input").last();
    await totalInput.click();
    await totalInput.fill(overriddenTotal);
    await totalInput.blur();

    const createResponse = page.waitForResponse(
      (response) =>
        new URL(response.url()).pathname === "/api/sale-invoices" &&
        response.request().method() === "POST",
      { timeout: 20_000 },
    );

    await page.getByRole("button", { name: "Save & Deliver" }).click();
    const response = await createResponse;
    expect(response.ok()).toBe(true);
    await waitForInvoicesList(page);

    await page.goto("/financial-reports/sales-by-channel");
    await expect(
      page.getByRole("heading", { name: "Sales by Channel", level: 2 }),
    ).toBeVisible({ timeout: 30_000 });

    const channelSelect = page.locator("select").first();
    await channelSelect.selectOption({ label: channelName });
    await page.getByRole("button", { name: "Run report" }).click();

    const reportRow = page
      .locator("tbody tr")
      .filter({ hasText: channelName })
      .first();
    await expect(reportRow).toBeVisible({ timeout: 15_000 });
    await expect(reportRow).toContainText("1");
    await expect(reportRow).toContainText("120.00");

    const csvResponsePromise = page.waitForResponse(
      (res) =>
        new URL(res.url()).pathname === "/api/reports/sales-by-channel" &&
        res.request().headers()["accept"]?.includes("application/csv") === true,
      { timeout: 15_000 },
    );
    await page.getByRole("button", { name: "Export CSV" }).click();
    const csvResponse = await csvResponsePromise;
    expect(csvResponse.ok()).toBe(true);
    expect(csvResponse.headers()["content-type"]).toContain("text/csv");

    const xlsxResponsePromise = page.waitForResponse(
      (res) =>
        new URL(res.url()).pathname === "/api/reports/sales-by-channel" &&
        res.request().headers()["accept"]?.includes("application/xlsx") ===
          true,
      { timeout: 15_000 },
    );
    await page.getByRole("button", { name: "Export Excel" }).click();
    const xlsxResponse = await xlsxResponsePromise;
    expect(xlsxResponse.ok()).toBe(true);
    expect(xlsxResponse.headers()["content-type"]).toContain(
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    );
  });
});
