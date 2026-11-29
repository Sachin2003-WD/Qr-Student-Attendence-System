import { type Page, type Locator, expect } from "@playwright/test";

export class LoginPage {
  readonly page: Page;
  readonly studentEmailInput: Locator;
  readonly studentPasswordInput: Locator;
  readonly submitButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.studentEmailInput = page.locator("#s-email");
    this.studentPasswordInput = page.locator("#s-pass");
    this.submitButton = page.locator('button[type="submit"]');
  }

  async gotoStudentLogin() {
    await this.page.goto("/student-login", { waitUntil: "networkidle" });
    await expect(this.studentEmailInput).toBeVisible();
  }

  async gotoAdminLogin() {
    await this.page.goto("/admin-login", { waitUntil: "networkidle" });
    await expect(this.submitButton).toBeVisible();
  }

  async loginStudent(emailOrUsn: string, password: string) {
    await this.studentEmailInput.fill(emailOrUsn);
    await this.studentPasswordInput.fill(password);
    await this.submitButton.click();
  }

  async loginAdmin(email: string, password: string) {
    const emailInput = this.page.locator('input[type="email"], input[id*="email"]').first();
    const passInput = this.page.locator('input[type="password"]').first();
    await emailInput.fill(email);
    await passInput.fill(password);
    await this.submitButton.click();
  }
}
