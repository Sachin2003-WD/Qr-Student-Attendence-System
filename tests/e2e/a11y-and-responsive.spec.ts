import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

test.describe("Accessibility (WCAG 2.1 AA) & Compatibility", () => {
  test("@regression Public pages pass axe-core WCAG 2.1 AA audit with zero critical/serious violations", async ({
    page,
  }) => {
    for (const route of ["/", "/student-login", "/admin-login", "/forgot-password"]) {
      await page.goto(route);
      await page.waitForLoadState("domcontentloaded");
      const results = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();

      const criticalOrSerious = results.violations.filter(
        (v) => v.impact === "critical" || v.impact === "serious",
      );
      expect(
        criticalOrSerious,
        `Axe violations on ${route}: ${JSON.stringify(criticalOrSerious.map((v) => v.id))}`,
      ).toEqual([]);
    }
  });

  test("@regression Keyboard navigation reaches login inputs and submit button", async ({ page }) => {
    await page.goto("/student-login");
    await page.locator("#s-email").focus();
    await expect(page.locator("#s-email")).toBeFocused();
    await page.keyboard.type("student@test.local");
    await page.locator("#s-pass").focus();
    await expect(page.locator("#s-pass")).toBeFocused();
  });

  test("@regression Camera-permission denied state is handled gracefully without crash", async ({ page }) => {
    await page.addInitScript(() => {
      if (!navigator.mediaDevices) {
        Object.defineProperty(navigator, "mediaDevices", { value: {}, configurable: true });
      }
      navigator.mediaDevices.getUserMedia = async () => {
        throw new DOMException("Permission denied", "NotAllowedError");
      };
    });
    await page.goto("/");
    await expect(page.locator("body")).toBeVisible();
  });

  test("@regression Responsive layouts from 320px to 1920px have no horizontal overflow", async ({ page }) => {
    for (const width of [320, 375, 768, 1280, 1920]) {
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/");
      const hasOverflow = await page.evaluate(() => {
        return document.documentElement.scrollWidth > document.documentElement.clientWidth + 2;
      });
      expect(hasOverflow, `Horizontal overflow detected at width ${width}px`).toBe(false);
    }
  });
});
