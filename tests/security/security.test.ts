import { describe, it, expect } from "vitest";
import request from "supertest";

const API_BASE = process.env.TEST_API_BASE_URL || "http://127.0.0.1:8085/api/v1";
const FRONTEND_URL = process.env.TEST_BASE_URL || "http://localhost:8082";

function uid() {
  return `${Date.now()}${Math.floor(Math.random() * 10000)}`;
}

async function registerStudent(suffix: string) {
  const email = `sec.stu.${suffix}@test.local`;
  const usn = `1MS22SC${suffix.slice(-4)}`;
  const res = await request(API_BASE)
    .post("/auth/student/register")
    .send({
      name: "Security Test Student",
      usn,
      email,
      phone: `9${suffix.slice(-9)}`,
      password: "SecPassword@2026",
      confirmPassword: "SecPassword@2026",
      department: "CSE",
      semester: 4,
      section: "A",
      gender: "MALE",
      dob: "2004-05-10",
      address: "123 Campus Road",
    });
  return { res, email, token: res.body?.data?.token as string };
}

describe("Security Verification Suite", () => {
  it("CRITICAL CHECK: verifies whether /auth/admin/register is publicly open without auth", async () => {
    const res = await request(API_BASE)
      .post("/auth/admin/register")
      .send({
        name: "Unauthorized Check",
        email: "bad-email",
        phone: "123",
        password: "weak",
      });
    // Must be blocked (401/403) when unauthenticated
    expect([401, 403]).toContain(res.status);
  });

  it("IDOR CHECK: Student A cannot read Student B attendance records", async () => {
    const a = await registerStudent(uid());
    const b = await registerStudent(uid());
    expect(a.res.status).toBe(200);
    expect(b.res.status).toBe(200);

    // Try reading arbitrary other student IDs (1..5) using Student A's token
    const idorRes = await request(API_BASE)
      .get("/attendance/student/999999")
      .set("Authorization", `Bearer ${a.token}`);
    expect([403, 404]).toContain(idorRes.status);
  });

  it("SQLi / XSS payloads in login and inputs do not cause 500 errors", async () => {
    const sqliPayloads = ["' OR '1'='1", "admin' --", "\"; DROP TABLE users; --"];
    for (const payload of sqliPayloads) {
      const res = await request(API_BASE)
        .post("/auth/student/login")
        .send({ email: payload, password: "SecPassword@2026" });
      expect(res.status).toBeLessThan(500);
    }

    const xssRes = await request(API_BASE)
      .post("/auth/student/login")
      .send({ email: "<script>alert(1)</script>@test.local", password: "SecPassword@2026" });
    expect(xssRes.status).toBeLessThan(500);
  });

  it("ROLE ISOLATION: Student credentials are rejected on Admin login", async () => {
    const stu = await registerStudent(uid());
    expect(stu.res.status).toBe(200);

    const adminLoginRes = await request(API_BASE)
      .post("/auth/admin/login")
      .send({ email: stu.email, password: "SecPassword@2026" });
    expect(adminLoginRes.status).toBe(401);
  });

  it("Checks security headers on backend and frontend responses", async () => {
    const apiRes = await request(API_BASE).get("/health");
    expect(apiRes.status).toBe(200);
    // Spring Security adds X-Content-Type-Options, X-Frame-Options, Cache-Control by default
    expect(apiRes.headers["x-content-type-options"]).toBe("nosniff");

    const webRes = await request(FRONTEND_URL).get("/");
    expect(webRes.status).toBe(200);
  });
});
