import http from "k6/http";
import { check, sleep } from "k6";

const BASE_URL = __ENV.K6_BASE_URL || "http://127.0.0.1:8085/api/v1";
const FRONTEND_URL = __ENV.K6_FRONTEND_URL || "http://localhost:8082";

export const options = {
  stages: [
    { duration: "30s", target: 20 },
    { duration: "1m", target: 20 },
    { duration: "15s", target: 0 },
  ],
  thresholds: {
    "http_req_duration{type:page}": ["p(95)<500"],
    "http_req_duration{type:api}": ["p(95)<800"],
    http_req_failed: ["rate<0.01"],
  },
};

export default function () {
  const pageRes = http.get(`${FRONTEND_URL}/`, { tags: { type: "page" } });
  check(pageRes, { "landing page 200": (r) => r.status === 200 });

  const healthRes = http.get(`${BASE_URL}/health`, { tags: { type: "api" } });
  check(healthRes, { "health 200": (r) => r.status === 200 });
  sleep(1);
}
