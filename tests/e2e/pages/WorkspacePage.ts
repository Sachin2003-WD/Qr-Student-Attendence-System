import { type Page, expect } from "@playwright/test";

export class WorkspacePage {
  readonly page: Page;

  constructor(page: Page) {
    this.page = page;
  }

  async expectRedirectedToLogin() {
    await this.page.waitForURL(/\/login|\/student-login|\/admin-login/, { timeout: 10000 });
    await expect(this.page).toHaveURL(/\/login|\/student-login|\/admin-login/);
  }

  async gotoProtected(path: string) {
    await this.page.goto(path);
  }

  async logoutViaStorageOrButton() {
    const logoutBtn = this.page.getByRole("button", { name: /logout|sign out/i }).first();
    if (await logoutBtn.isVisible().catch(() => false)) {
      await logoutBtn.click();
    } else {
      await this.page.evaluate(() => localStorage.clear());
      await this.page.goto("/login");
    }
  }
}
