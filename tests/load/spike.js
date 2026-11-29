import http from "k6/http";
import { check } from "k6";

// Spike Test: 200 students scanning the same QR within 10 seconds (LOCAL ONLY)
const BASE_URL = __ENV.K6_BASE_URL || "http://127.0.0.1:8085/api/v1";
const QR_TOKEN = __ENV.K6_QR_TOKEN || "TEST-SESSION-QR";
const JWT_TOKEN = __ENV.K6_JWT_TOKEN || "";

export const options = {
  scenarios: {
    qr_spike: {
      executor: "ramping-vus",
      startVUs: 0,
      stages: [
        { duration: "2s", target: 200 },
        { duration: "8s", target: 200 },
        { duration: "5s", target: 0 },
      ],
    },
  },
  thresholds: {
    http_req_duration: ["p(95)<800"],
    http_req_failed: ["rate<0.01"],
  },
};

export default function () {
  const payload = JSON.stringify({ qrToken: QR_TOKEN });
  const params = {
    headers: {
      "Content-Type": "application/json",
      ...(JWT_TOKEN ? { Authorization: `Bearer ${JWT_TOKEN}` } : {}),
    },
  };
  const res = http.post(`${BASE_URL}/attendance/mark`, payload, params);
  check(res, {
    "no 5xx server errors": (r) => r.status < 500,
  });
}
