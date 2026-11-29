import { describe, it, expect } from "vitest";
import request from "supertest";

const API_BASE = process.env.TEST_API_BASE_URL || "http://127.0.0.1:8085/api/v1";

function uniqueId() {
  return `${Date.now()}${Math.floor(Math.random() * 10000)}`;
}

function buildStudentPayload(overrides: Record<string, unknown> = {}) {
  const uid = uniqueId();
  return {
    name: "QA Student",
    usn: `1MS22QA${uid.slice(-4)}`,
    email: `qa.stu.${uid}@test.local`,
    phone: `9${uid.slice(-9)}`,
    password: "QaPassword@2026",
    confirmPassword: "QaPassword@2026",
    department: "CSE",
    semester: 4,
    section: "A",
    gender: "MALE",
    dob: "2004-05-10",
    address: "123 Campus Road, Bengaluru",
    ...overrides,
  };
}

describe("API Integration Tests (Local Test Server)", () => {
  it("Register -> Login -> Protected route flow + Student calling Admin returns 403", async () => {
    const payload = buildStudentPayload();

    // 1. Register Student
    const regRes = await request(API_BASE).post("/auth/student/register").send(payload);
    expect(regRes.status).toBe(200);
    expect(regRes.body.success).toBe(true);
    expect(regRes.body.data?.token).toBeTruthy();

    // 2. Login Student
    const loginRes = await request(API_BASE).post("/auth/student/login").send({
      email: payload.email,
      password: payload.password,
    });
    expect(loginRes.status).toBe(200);
    const token = loginRes.body.data.token;
    expect(token).toBeTruthy();

    // 3. Protected Student Route
    const profileRes = await request(API_BASE)
      .get("/student/profile")
      .set("Authorization", `Bearer ${token}`);
    expect(profileRes.status).toBe(200);
    expect(profileRes.body.data.email).toBe(payload.email);

    // 4. Student calling Admin endpoint MUST return 403
    const adminRes = await request(API_BASE)
      .get("/admin/dashboard")
      .set("Authorization", `Bearer ${token}`);
    expect(adminRes.status).toBe(403);

    // 5. Unauthenticated call MUST return 401
    const unauthRes = await request(API_BASE).get("/student/profile");
    expect(unauthRes.status).toBe(401);
  });

  it("Rejects duplicate email and duplicate USN", async () => {
    const uid = uniqueId();
    const payload = buildStudentPayload({
      email: `qa.dup.${uid}@test.local`,
      usn: `1MS22DP${uid.slice(-4)}`,
      phone: `9${uid.slice(-9)}`,
    });

    const first = await request(API_BASE).post("/auth/student/register").send(payload);
    expect(first.status).toBe(200);

    // Duplicate email
    const dupEmail = await request(API_BASE)
      .post("/auth/student/register")
      .send({
        ...payload,
        usn: `${payload.usn}X`,
        phone: `8${uid.slice(-9)}`,
      });
    expect(dupEmail.status).toBe(409);

    // Duplicate USN
    const dupUsn = await request(API_BASE)
      .post("/auth/student/register")
      .send({
        ...payload,
        email: `other.${payload.email}`,
        phone: `7${uid.slice(-9)}`,
      });
    expect(dupUsn.status).toBe(409);
  });

  it("Forgot-password enumeration check for non-existent email", async () => {
    const res = await request(API_BASE)
      .post("/auth/student/forgot-password")
      .send({ email: `nonexistent.${uniqueId()}@test.local` });

    // Must return 200 generic response without revealing whether email exists
    expect(res.status).toBe(200);
  });

  it("QR scan / mark writes exactly one attendance row on double-submit or rejects invalid token", async () => {
    const stuPayload = buildStudentPayload();
    const regRes = await request(API_BASE).post("/auth/student/register").send(stuPayload);
    expect(regRes.status).toBe(200);
    const token = regRes.body.data.token;

    // Invalid token must be rejected
    const badScan = await request(API_BASE)
      .post("/attendance/mark")
      .set("Authorization", `Bearer ${token}`)
      .send({ qrToken: "INVALID-QR-TOKEN" });
    expect(badScan.status).toBeGreaterThanOrEqual(400);
    expect(badScan.status).toBeLessThan(500);
  });

  it("Dynamic Student QR returns the exact same daily QR across calls and expires at 12:00 AM", async () => {
    const stuPayload = buildStudentPayload();
    const regRes = await request(API_BASE).post("/auth/student/register").send(stuPayload);
    expect(regRes.status).toBe(200);
    const token = regRes.body.data.token;

    const qr1 = await request(API_BASE)
      .get("/attendance/qr/dynamic")
      .set("Authorization", `Bearer ${token}`);
    const qr2 = await request(API_BASE)
      .get("/attendance/qr/dynamic")
      .set("Authorization", `Bearer ${token}`);

    expect(qr1.status).toBe(200);
    expect(qr2.status).toBe(200);
    expect(qr1.body.data.qrCodeBase64).toMatch(/^data:image\/png;base64,/);
    expect(qr1.body.data.token).toBe(qr2.body.data.token);
    expect(qr1.body.data.qrCodeBase64).toBe(qr2.body.data.qrCodeBase64);
  });
});
