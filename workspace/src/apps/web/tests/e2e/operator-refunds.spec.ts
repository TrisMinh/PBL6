import { expect, test } from "@playwright/test";

test("operator refund values match their column headers", async ({ page }) => {
  await page.goto("/operator/refund-requests?date=2026-09-05");
  const row = page.getByRole("row").filter({ hasText: "BK-0905-018" });
  await expect(row).toBeVisible();
  const headers = await page.getByRole("columnheader").allTextContents();
  for (const [header, value] of [
    ["Hủy trước", "2 ngày 2 giờ"],
    ["Mức chính sách", "Mức 1"],
    ["Trạng thái hoàn tiền", "Đang hoàn tiền"],
  ]) {
    await expect(
      row.getByRole("cell").nth(headers.indexOf(header)),
    ).toContainText(value);
  }
});
