import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "crypto";

export type UserRole = "STUDENT" | "ADMIN" | "FACULTY";
export type AttendanceStatus = "PRESENT" | "LATE" | "EXCUSED" | "OD" | "LEAVE" | "ABSENT" | "HOLIDAY";

// Matches backend AppConstants.java
export const EMAIL_REGEX = /^[A-Za-z0-9+_.-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
export const PHONE_REGEX = /^[6-9]\d{9}$/;
export const PASSWORD_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&#])[A-Za-z\d@$!%*?&#]{8,}$/;
// Standard university USN format e.g. 1MS21CS001 or 22CS045 (alphanumeric 5-20 chars, at least 1 digit & 1 letter)
export const USN_REGEX = /^(?=.*[A-Za-z])(?=.*\d)[A-Za-z0-9_-]{5,20}$/;

export function validateEmail(email: string | null | undefined): boolean {
  if (!email || typeof email !== "string") return false;
  return EMAIL_REGEX.test(email.trim());
}

export function validateUsn(usn: string | null | undefined): boolean {
  if (!usn || typeof usn !== "string") return false;
  return USN_REGEX.test(usn.trim());
}

export function validatePassword(password: string | null | undefined): boolean {
  if (!password || typeof password !== "string") return false;
  if (password.length < 8 || password.length > 100) return false;
  return PASSWORD_REGEX.test(password);
}

export function validatePhone(phone: string | null | undefined): boolean {
  if (!phone || typeof phone !== "string") return false;
  return PHONE_REGEX.test(phone.trim());
}

// --- Password Hashing ---
export function hashPassword(password: string): string {
  if (!validatePassword(password)) {
    throw new Error("Password does not meet complexity requirements");
  }
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (!password || !storedHash || !storedHash.includes(":")) return false;
  const [salt, expectedHex] = storedHash.split(":");
  if (!salt || !expectedHex) return false;
  const derived = scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) return false;
  return timingSafeEqual(derived, expected);
}

// --- Session / Token Creation & Expiry ---
export interface SessionTokenPayload {
  sub: string;
  role: UserRole;
  iat: number;
  exp: number;
}

export function createSessionToken(
  subject: string,
  role: UserRole,
  secret: string,
  ttlMs = 900_000,
  nowMs = Date.now(),
): string {
  if (!subject || !secret || secret.length < 16) {
    throw new Error("Invalid token parameters");
  }
  const payload: SessionTokenPayload = {
    sub: subject.trim().toLowerCase(),
    role,
    iat: nowMs,
    exp: nowMs + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", secret).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

export function verifySessionToken(
  token: string,
  secret: string,
  nowMs = Date.now(),
): { valid: true; payload: SessionTokenPayload } | { valid: false; reason: string } {
  if (!token || !token.includes(".")) {
    return { valid: false, reason: "Malformed token" };
  }
  const [encoded, sig] = token.split(".");
  if (!encoded || !sig) {
    return { valid: false, reason: "Malformed token" };
  }
  const expectedSig = createHmac("sha256", secret).update(encoded).digest("base64url");
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !timingSafeEqual(sigBuf, expBuf)) {
    return { valid: false, reason: "Invalid signature" };
  }
  const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionTokenPayload;
  if (nowMs >= payload.exp) {
    return { valid: false, reason: "Token expired" };
  }
  return { valid: true, payload };
}

// --- Role Checks ---
export function hasRole(userRole: UserRole | null | undefined, allowedRoles: UserRole[]): boolean {
  if (!userRole) return false;
  return allowedRoles.includes(userRole);
}

export function canAccessEndpoint(userRole: UserRole | null | undefined, path: string): boolean {
  if (!userRole) return false;
  if (path.startsWith("/api/v1/admin")) return userRole === "ADMIN";
  if (path.startsWith("/api/v1/faculty")) return userRole === "FACULTY" || userRole === "ADMIN";
  if (path.startsWith("/api/v1/student")) return userRole === "STUDENT" || userRole === "ADMIN";
  return true;
}

// --- QR Token Generation, Expiry & One-Scan-Per-Student-Per-Session ---
export interface QrSession {
  sessionId: string;
  qrToken: string;
  expiresAtMs: number;
  status: "ACTIVE" | "CLOSED" | "CANCELLED";
}

export function generateQrToken(sessionId: string, ttlMs = 300_000, nowMs = Date.now()): QrSession {
  if (!sessionId) throw new Error("sessionId is required");
  return {
    sessionId,
    qrToken: `QR-${sessionId}-${randomBytes(8).toString("hex")}`,
    expiresAtMs: nowMs + ttlMs,
    status: "ACTIVE",
  };
}

export function validateAndRecordQrScan(
  session: QrSession,
  providedToken: string,
  studentId: string,
  existingScans: Set<string>,
  nowMs = Date.now(),
): { accepted: true; scanKey: string } | { accepted: false; reason: string } {
  if (session.status !== "ACTIVE") {
    return { accepted: false, reason: "Session is not active" };
  }
  if (providedToken !== session.qrToken) {
    return { accepted: false, reason: "Invalid QR token" };
  }
  if (nowMs > session.expiresAtMs) {
    return { accepted: false, reason: "QR token expired" };
  }
  const scanKey = `${studentId}::${session.sessionId}`;
  if (existingScans.has(scanKey)) {
    return { accepted: false, reason: "Duplicate scan for student in this session" };
  }
  existingScans.add(scanKey);
  return { accepted: true, scanKey };
}

// --- Attendance Percentage Maths ---
export interface AttendanceRecord {
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
}

export interface AttendanceSummary {
  totalCountedLectures: number;
  attendedLectures: number;
  percentage: number;
  meets75Threshold: boolean;
}

export function calculateAttendanceSummary(records: AttendanceRecord[]): AttendanceSummary {
  let totalCountedLectures = 0;
  let attendedLectures = 0;

  for (const r of records) {
    if (r.status === "HOLIDAY") continue;
    totalCountedLectures += 1;
    // PRESENT, LATE, EXCUSED, OD count as attended; ABSENT and LEAVE do not
    if (r.status === "PRESENT" || r.status === "LATE" || r.status === "EXCUSED" || r.status === "OD") {
      attendedLectures += 1;
    }
  }

  if (totalCountedLectures === 0) {
    return {
      totalCountedLectures: 0,
      attendedLectures: 0,
      percentage: 0,
      meets75Threshold: false,
    };
  }

  const percentage = Math.round((attendedLectures / totalCountedLectures) * 10000) / 100;
  return {
    totalCountedLectures,
    attendedLectures,
    percentage,
    meets75Threshold: percentage >= 75,
  };
}

// --- Timetable Clash Detection ---
export interface TimetableSlot {
  id: string;
  dayOfWeek: number; // 1 (Mon) .. 7 (Sun)
  startMinutes: number; // minutes from midnight e.g. 540 = 09:00
  endMinutes: number;
  batchId: string;
  facultyId: string;
  room: string;
}

export function detectTimetableClash(candidate: TimetableSlot, existing: TimetableSlot[]): TimetableSlot[] {
  if (candidate.endMinutes <= candidate.startMinutes) {
    throw new Error("End time must be after start time");
  }
  return existing.filter((slot) => {
    if (slot.id === candidate.id) return false;
    if (slot.dayOfWeek !== candidate.dayOfWeek) return false;
    const overlaps = candidate.startMinutes < slot.endMinutes && candidate.endMinutes > slot.startMinutes;
    if (!overlaps) return false;
    return (
      slot.batchId === candidate.batchId ||
      slot.facultyId === candidate.facultyId ||
      slot.room === candidate.room
    );
  });
}

// --- Report Date-Range Filters ---
export function filterAttendanceByDateRange(
  records: AttendanceRecord[],
  fromDate?: string,
  toDate?: string,
): AttendanceRecord[] {
  if (fromDate && toDate && fromDate > toDate) {
    throw new Error("fromDate cannot be after toDate");
  }
  return records.filter((r) => {
    if (fromDate && r.date < fromDate) return false;
    if (toDate && r.date > toDate) return false;
    return true;
  });
}
