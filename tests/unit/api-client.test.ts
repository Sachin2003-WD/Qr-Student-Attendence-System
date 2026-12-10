import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  api,
  decodeJwtPayload,
  getRoleFromToken,
  isTokenExpired,
  canonicalDepartmentKey,
  matchesStudentDepartment,
} from "@/lib/api-client";

function makeJwt(payload: Record<string, unknown>): string {
  const header = Buffer.from(JSON.stringify({ alg: "HS256", typ: "JWT" })).toString("base64url");
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${header}.${body}.fakesig`;
}

describe("JWT helpers", () => {
  it("decodes a valid JWT payload and extracts normalized role", () => {
    const token = makeJwt({
      sub: "student@example.com",
      role: "STUDENT",
      exp: Math.floor(Date.now() / 1000) + 3600,
    });

    expect(decodeJwtPayload(token)?.sub).toBe("student@example.com");
    expect(getRoleFromToken(token)).toBe("student");
    expect(isTokenExpired(token)).toBe(false);
  });

  it("extracts admin role and detects expired tokens", () => {
    const expiredAdmin = makeJwt({
      sub: "admin@example.com",
      role: "ADMIN",
      exp: Math.floor(Date.now() / 1000) - 60,
    });

    expect(getRoleFromToken(expiredAdmin)).toBe("admin");
    expect(isTokenExpired(expiredAdmin)).toBe(true);
  });

  it("returns null / expired for malformed or missing tokens", () => {
    expect(decodeJwtPayload("not-a-jwt")).toBeNull();
    expect(getRoleFromToken(null)).toBeNull();
    expect(getRoleFromToken(makeJwt({ sub: "x", role: "GUEST" }))).toBeNull();
    expect(isTokenExpired("bad")).toBe(true);
  });
});

describe("Department normalization & matching", () => {
  it("treats Computer Science, Computer Science and Eng, CS, and CSE as the same department", () => {
    expect(canonicalDepartmentKey("Computer Science")).toBe("CSE");
    expect(canonicalDepartmentKey("Computer Science and Eng")).toBe("CSE");
    expect(canonicalDepartmentKey("Computer Science & Engineering")).toBe("CSE");
    expect(canonicalDepartmentKey("CS")).toBe("CSE");
    expect(canonicalDepartmentKey("CSE")).toBe("CSE");

    expect(
      matchesStudentDepartment({ departmentName: "Computer Science and Eng" }, "Computer Science"),
    ).toBe(true);
    expect(matchesStudentDepartment({ departmentCode: "CS" }, "CSE")).toBe(true);
    expect(matchesStudentDepartment({ departmentName: "Mechanical Eng" }, "Computer Science")).toBe(
      false,
    );
  });
});

describe("Fail-closed auth & password reset", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.restoreAllMocks();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("checkHealth returns success: false when backend is unreachable", async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error("Connection refused"));
    const res = await api.checkHealth();
    expect(res.success).toBe(false);
  });

  it("forgotPassword throws when backend fails instead of generating a fake OTP", async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error("Network error"));
    await expect(api.forgotPassword("user@example.com", "student")).rejects.toThrow();
  });

  it("resetPassword throws when backend rejects OTP and does not fake success", async () => {
    globalThis.fetch = vi.fn().mockResolvedValue({
      ok: false,
      status: 400,
      json: async () => ({ message: "Invalid or expired OTP" }),
    } as Response);

    await expect(
      api.resetPassword(
        {
          email: "user@example.com",
          otp: "000000",
          newPassword: "Password@123",
          confirmPassword: "Password@123",
        },
        "student",
      ),
    ).rejects.toThrow("Invalid or expired OTP");
  });

  it("updatePassword throws when backend is unreachable", async () => {
    globalThis.fetch = vi.fn().mockRejectedValue(new Error("Network error"));
    await expect(
      api.updatePassword({ currentPassword: "Old@123", newPassword: "New@123" }),
    ).rejects.toThrow();
  });
});
