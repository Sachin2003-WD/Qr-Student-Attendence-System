import { describe, it, expect } from "vitest";
import {
  validateEmail,
  validateUsn,
  validatePassword,
  validatePhone,
  hashPassword,
  verifyPassword,
  createSessionToken,
  verifySessionToken,
  hasRole,
  canAccessEndpoint,
  generateQrToken,
  validateAndRecordQrScan,
  calculateAttendanceSummary,
  detectTimetableClash,
  filterAttendanceByDateRange,
  type TimetableSlot,
  type AttendanceRecord,
} from "../../src/lib/attendance-domain";

describe("Input Validation", () => {
  it("validates valid and invalid emails", () => {
    expect(validateEmail("student@college.edu")).toBe(true);
    expect(validateEmail("  alice.bob+1@uni.ac.in  ")).toBe(true);
    expect(validateEmail("bad-email")).toBe(false);
    expect(validateEmail("user@domain")).toBe(false);
    expect(validateEmail("")).toBe(false);
    expect(validateEmail(null)).toBe(false);
  });

  it("validates USN formats", () => {
    expect(validateUsn("1MS21CS001")).toBe(true);
    expect(validateUsn("22CS045")).toBe(true);
    expect(validateUsn("12345678")).toBe(false); // digits only
    expect(validateUsn("ABCDEF")).toBe(false); // letters only
    expect(validateUsn("1A")).toBe(false); // too short
    expect(validateUsn(undefined)).toBe(false);
  });

  it("enforces password complexity", () => {
    expect(validatePassword("Secure@2026")).toBe(true);
    expect(validatePassword("weak")).toBe(false);
    expect(validatePassword("nouppercase@1")).toBe(false);
    expect(validatePassword("NOLOWERCASE@1")).toBe(false);
    expect(validatePassword("NoDigits@abc")).toBe(false);
    expect(validatePassword("NoSpecial123")).toBe(false);
    expect(validatePassword("A".repeat(101) + "a1@")).toBe(false);
    expect(validatePassword(null)).toBe(false);
  });

  it("validates Indian 10-digit phone numbers", () => {
    expect(validatePhone("9876543210")).toBe(true);
    expect(validatePhone("5876543210")).toBe(false);
    expect(validatePhone("98765")).toBe(false);
    expect(validatePhone(null)).toBe(false);
  });
});

describe("Password Hashing", () => {
  it("hashes and verifies matching password", () => {
    const hash = hashPassword("Secure@2026");
    expect(hash).toContain(":");
    expect(verifyPassword("Secure@2026", hash)).toBe(true);
    expect(verifyPassword("Wrong@2026", hash)).toBe(false);
  });

  it("rejects weak password on hash and malformed hashes on verify", () => {
    expect(() => hashPassword("weak")).toThrow();
    expect(verifyPassword("Secure@2026", "invalid-hash")).toBe(false);
    expect(verifyPassword("Secure@2026", "abc:def")).toBe(false);
  });
});

describe("Token & Session Creation / Expiry", () => {
  const secret = "test-secret-key-at-least-32-chars-long";

  it("creates and verifies a valid token before expiry", () => {
    const now = 1_700_000_000_000;
    const token = createSessionToken("Student@Uni.edu", "STUDENT", secret, 60_000, now);
    const res = verifySessionToken(token, secret, now + 30_000);
    expect(res.valid).toBe(true);
    if (res.valid) {
      expect(res.payload.sub).toBe("student@uni.edu");
      expect(res.payload.role).toBe("STUDENT");
    }
  });

  it("rejects expired, tampered, or malformed tokens", () => {
    const now = 1_700_000_000_000;
    const token = createSessionToken("a@b.com", "ADMIN", secret, 60_000, now);
    expect(verifySessionToken(token, secret, now + 60_000)).toEqual({
      valid: false,
      reason: "Token expired",
    });
    expect(verifySessionToken(token + "x", secret, now + 1000)).toEqual({
      valid: false,
      reason: "Invalid signature",
    });
    expect(verifySessionToken("badtoken", secret, now)).toEqual({
      valid: false,
      reason: "Malformed token",
    });
    expect(() => createSessionToken("", secret)).toThrow();
  });
});

describe("Role Checks", () => {
  it("enforces role membership and endpoint authorization", () => {
    expect(hasRole("ADMIN", ["ADMIN"])).toBe(true);
    expect(hasRole("STUDENT", ["ADMIN"])).toBe(false);
    expect(hasRole(null, ["STUDENT"])).toBe(false);

    expect(canAccessEndpoint("STUDENT", "/api/v1/admin/dashboard")).toBe(false);
    expect(canAccessEndpoint("ADMIN", "/api/v1/admin/dashboard")).toBe(true);
    expect(canAccessEndpoint("FACULTY", "/api/v1/faculty/sessions")).toBe(true);
    expect(canAccessEndpoint("STUDENT", "/api/v1/student/profile")).toBe(true);
    expect(canAccessEndpoint(null, "/api/v1/student/profile")).toBe(false);
  });
});

describe("QR Token Generation, Expiry & One-Scan-Per-Session", () => {
  it("accepts valid first scan and rejects replay/expired/closed/wrong token", () => {
    const now = 1_700_000_000_000;
    const session = generateQrToken("SESS-101", 60_000, now);
    const scans = new Set<string>();

    expect(validateAndRecordQrScan(session, session.qrToken, "STU-1", scans, now + 10_000)).toEqual(
      {
        accepted: true,
        scanKey: "STU-1::SESS-101",
      },
    );

    // Duplicate scan in same session
    expect(validateAndRecordQrScan(session, session.qrToken, "STU-1", scans, now + 11_000)).toEqual(
      {
        accepted: false,
        reason: "Duplicate scan for student in this session",
      },
    );

    // Wrong token
    expect(validateAndRecordQrScan(session, "WRONG", "STU-2", scans, now + 11_000)).toEqual({
      accepted: false,
      reason: "Invalid QR token",
    });

    // Expired QR
    expect(validateAndRecordQrScan(session, session.qrToken, "STU-2", scans, now + 60_001)).toEqual(
      {
        accepted: false,
        reason: "QR token expired",
      },
    );

    // Closed session
    expect(
      validateAndRecordQrScan(
        { ...session, status: "CLOSED" },
        session.qrToken,
        "STU-3",
        scans,
        now + 1000,
      ),
    ).toEqual({
      accepted: false,
      reason: "Session is not active",
    });
  });
});

describe("Attendance Percentage Maths", () => {
  it("handles zero lectures safely", () => {
    expect(calculateAttendanceSummary([])).toEqual({
      totalCountedLectures: 0,
      attendedLectures: 0,
      percentage: 0,
      meets75Threshold: false,
    });
  });

  it("handles exact 75% boundary and just below 75%", () => {
    const exact75: AttendanceRecord[] = [
      { date: "2026-01-01", status: "PRESENT" },
      { date: "2026-01-02", status: "LATE" },
      { date: "2026-01-03", status: "EXCUSED" },
      { date: "2026-01-04", status: "ABSENT" },
    ];
    expect(calculateAttendanceSummary(exact75)).toEqual({
      totalCountedLectures: 4,
      attendedLectures: 3,
      percentage: 75,
      meets75Threshold: true,
    });

    const below75: AttendanceRecord[] = [...exact75, { date: "2026-01-05", status: "LEAVE" }];
    expect(calculateAttendanceSummary(below75)).toEqual({
      totalCountedLectures: 5,
      attendedLectures: 3,
      percentage: 60,
      meets75Threshold: false,
    });
  });

  it("excludes HOLIDAY from denominator and counts OD as attended", () => {
    const records: AttendanceRecord[] = [
      { date: "2026-01-01", status: "OD" },
      { date: "2026-01-02", status: "HOLIDAY" },
    ];
    expect(calculateAttendanceSummary(records)).toEqual({
      totalCountedLectures: 1,
      attendedLectures: 1,
      percentage: 100,
      meets75Threshold: true,
    });
  });
});

describe("Timetable Clash Detection", () => {
  const existing: TimetableSlot[] = [
    {
      id: "T1",
      dayOfWeek: 1,
      startMinutes: 540,
      endMinutes: 600,
      batchId: "B1",
      facultyId: "F1",
      room: "R101",
    },
  ];

  it("detects batch, faculty, and room clashes on overlapping times", () => {
    expect(
      detectTimetableClash(
        {
          id: "T2",
          dayOfWeek: 1,
          startMinutes: 570,
          endMinutes: 630,
          batchId: "B1",
          facultyId: "F2",
          room: "R102",
        },
        existing,
      ),
    ).toHaveLength(1);

    expect(
      detectTimetableClash(
        {
          id: "T3",
          dayOfWeek: 1,
          startMinutes: 570,
          endMinutes: 630,
          batchId: "B2",
          facultyId: "F1",
          room: "R102",
        },
        existing,
      ),
    ).toHaveLength(1);

    expect(
      detectTimetableClash(
        {
          id: "T4",
          dayOfWeek: 1,
          startMinutes: 600,
          endMinutes: 660,
          batchId: "B1",
          facultyId: "F1",
          room: "R101",
        },
        existing,
      ),
    ).toHaveLength(0); // adjacent, no overlap
  });

  it("throws when endMinutes <= startMinutes", () => {
    expect(() =>
      detectTimetableClash(
        {
          id: "T5",
          dayOfWeek: 1,
          startMinutes: 600,
          endMinutes: 540,
          batchId: "B1",
          facultyId: "F1",
          room: "R101",
        },
        existing,
      ),
    ).toThrow();
  });
});

describe("Report Date-Range Filters", () => {
  const records: AttendanceRecord[] = [
    { date: "2026-01-01", status: "PRESENT" },
    { date: "2026-01-15", status: "ABSENT" },
    { date: "2026-02-01", status: "PRESENT" },
  ];

  it("filters inclusive date ranges and rejects inverted ranges", () => {
    expect(filterAttendanceByDateRange(records, "2026-01-10", "2026-01-31")).toEqual([
      { date: "2026-01-15", status: "ABSENT" },
    ]);
    expect(filterAttendanceByDateRange(records)).toHaveLength(3);
    expect(() => filterAttendanceByDateRange(records, "2026-02-01", "2026-01-01")).toThrow();
  });
});

