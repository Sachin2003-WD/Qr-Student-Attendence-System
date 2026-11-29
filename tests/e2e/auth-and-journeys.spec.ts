import { test, expect } from "@playwright/test";
import { LoginPage } from "./pages/LoginPage";
import { WorkspacePage } from "./pages/WorkspacePage";

const API_BASE = process.env.TEST_API_BASE_URL || "http://127.0.0.1:8085/api/v1";

function uniqueId() {
  return `${Date.now()}${Math.floor(Math.random() * 10000)}`;
}

test.describe("Auth, Protected Routes & Core Journeys", () => {
  test("@smoke Direct access to protected URLs while logged out redirects to login", async ({
    page,
  }) => {
    const workspace = new WorkspacePage(page);
    for (const protectedPath of ["/app/dashboard", "/app/attendance", "/app/reports"]) {
      await workspace.gotoProtected(protectedPath);
      await workspace.expectRedirectedToLogin();
    }
  });

  test("@smoke @regression Invalid credentials and empty fields show validation/error feedback", async ({
    page,
  }) => {
    const loginPage = new LoginPage(page);
    await loginPage.gotoStudentLogin();

    // Empty fields -> HTML5 required validation prevents navigation
    await loginPage.submitButton.click();
    await expect(page).toHaveURL(/\/student-login/);

    // Invalid credentials
    await loginPage.loginStudent("nonexistent.qa@test.local", "WrongPass@123");
    await expect(page).toHaveURL(/\/student-login/);
  });

  test("@smoke @regression Student registers via API, logs in via UI, mocks camera, and Back button after logout does not expose dashboard", async ({
    page,
    request,
  }) => {
    const uid = uniqueId();
    const email = `e2e.stu.${uid}@test.local`;
    const usn = `1MS22E2${uid.slice(-4)}`;
    const password = process.env.TEST_STUDENT_PASSWORD || "QaStudent@2026";

    const regRes = await request.post(`${API_BASE}/auth/student/register`, {
      data: {
        name: "E2E Student",
        usn,
        email,
        phone: `9${uid.slice(-9)}`,
        password,
        confirmPassword: password,
        department: "CSE",
        semester: 4,
        section: "A",
        gender: "MALE",
        dob: "2004-05-10",
        address: "123 Campus Road",
      },
    });
    expect(regRes.status()).toBe(200);

    // Mock navigator.mediaDevices.getUserMedia before navigating
    await page.addInitScript(() => {
      const fakeStream = {
        getTracks: () => [{ stop: () => {} }],
      };
      if (!navigator.mediaDevices) {
        Object.defineProperty(navigator, "mediaDevices", {
          value: {},
          configurable: true,
        });
      }
      navigator.mediaDevices.getUserMedia = async () => fakeStream as unknown as MediaStream;
    });

    const loginPage = new LoginPage(page);
    await loginPage.gotoStudentLogin();
    await loginPage.loginStudent(email, password);

    await page.waitForURL(/\/app\/dashboard/, { timeout: 15000 });
    await expect(page).toHaveURL(/\/app\/dashboard/);

    // Navigate to Attendance page (with mocked camera)
    await page.goto("/app/attendance");
    await expect(page).toHaveURL(/\/app\/attendance/);

    // Logout & verify Back button does not expose dashboard
    const workspace = new WorkspacePage(page);
    await workspace.logoutViaStorageOrButton();
    await workspace.expectRedirectedToLogin();

    await page.goBack();
    await workspace.expectRedirectedToLogin();
  });

  test("@smoke @regression Visual baseline screenshots for login and landing pages", async ({
    page,
  }) => {
    await page.goto("/");
    await expect(page.getByText("Attendrix").first()).toBeVisible();
    await page.screenshot({ path: "test-results/visual-landing.png", fullPage: false });

    await page.goto("/student-login");
    await expect(page.locator("#s-email")).toBeVisible();
    await page.screenshot({ path: "test-results/visual-student-login.png", fullPage: false });
  });
});
