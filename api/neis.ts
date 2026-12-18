import { clientAddress, createRateLimiter } from "./_lib/rate-limit";

const NEIS_BASE_URL = "https://open.neis.go.kr/hub";
const ALLOWED_ENDPOINTS = new Set<NeisEndpoint>([
  "schoolInfo",
  "mealServiceDietInfo",
  "hisTimetable"
]);

// Only the parameters Tile sends are forwarded; KEY, Type and paging stay server-controlled.
const ALLOWED_PARAMS: Record<NeisEndpoint, ReadonlySet<string>> = {
  schoolInfo: new Set(["SCHUL_NM", "ATPT_OFCDC_SC_CODE", "SD_SCHUL_CODE"]),
  mealServiceDietInfo: new Set([
    "ATPT_OFCDC_SC_CODE", "SD_SCHUL_CODE", "MLSV_YMD", "MLSV_FROM_YMD", "MLSV_TO_YMD"
  ]),
  hisTimetable: new Set([
    "ATPT_OFCDC_SC_CODE", "SD_SCHUL_CODE", "AY", "SEM", "GRADE", "CLASS_NM",
    "ALL_TI_YMD", "TI_FROM_YMD", "TI_TO_YMD"
  ])
};
const MAX_PARAM_LENGTH = 100;
const MAX_PAGE_SIZE = 100;
const MAX_PAGE_INDEX = 100;
const UPSTREAM_TIMEOUT_MS = 8_000;

// Identical requests are answered by the CDN cache (s-maxage) before this
// function runs, so these limits only count cache misses. Schools often share
// one IP, so the per-IP limit is generous; the daily cap protects the NEIS key.
let limiter: ReturnType<typeof createRateLimiter> | undefined;
const neisLimiter = () => limiter ??= createRateLimiter({
  namespace: "tile",
  env: process.env,
  rules: [
    { id: "neis-ip-minute", scope: "client", limit: 120, windowSeconds: 60 },
    { id: "neis-day", scope: "global", limit: 3_000, windowSeconds: 86_400, fallbackLimit: 600 }
  ]
});

const ALLOWED_ORIGINS = new Set([
  "https://justcallmelightt.github.io",
  "https://tile0.vercel.app",
  "http://localhost:5506",
  "http://127.0.0.1:5506"
]);

type RequestQueryValue = string | string[] | undefined;

interface ApiRequest {
  method?: string;
  headers: { origin?: string } & Record<string, string | string[] | undefined>;
  query: Record<string, RequestQueryValue>;
}

interface ApiResponse {
  setHeader(name: string, value: string): void;
  status(code: number): ApiResponse;
  json(body: { error: string }): ApiResponse;
  send(body: string): ApiResponse;
  end(): ApiResponse;
}

declare const process: {
  env: Record<string, string | undefined>;
};

function setCorsHeaders(request: ApiRequest, response: ApiResponse): void {
  const origin = request.headers.origin;
  const allowedOrigin = origin && ALLOWED_ORIGINS.has(origin)
    ? origin
    : "https://tile0.vercel.app";

  response.setHeader("Access-Control-Allow-Origin", allowedOrigin);
  response.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  response.setHeader("Access-Control-Allow-Headers", "Content-Type");
  response.setHeader("Vary", "Origin");
}

function firstQueryValue(value: RequestQueryValue): string | undefined {
  return Array.isArray(value) ? value[0] : value;
}

function pageNumber(value: RequestQueryValue, fallback: number, max: number): string {
  const parsed = Number(firstQueryValue(value));
  return String(Number.isInteger(parsed) && parsed >= 1 ? Math.min(parsed, max) : fallback);
}

function headerValue(request: ApiRequest, name: string): string | undefined {
  const value = request.headers[name];
  return Array.isArray(value) ? value[0] : value;
}

export default async function handler(
  request: ApiRequest,
  response: ApiResponse
): Promise<ApiResponse> {
  setCorsHeaders(request, response);

  if (request.method === "OPTIONS") {
    return response.status(204).end();
  }

  if (request.method !== "GET") {
    response.setHeader("Allow", "GET, OPTIONS");
    return response.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.NEIS_KEY;
  if (!apiKey) {
    return response.status(500).json({ error: "NEIS_KEY is not configured" });
  }

  const { endpoint: endpointValue, ...query } = request.query;
  const endpoint = firstQueryValue(endpointValue);
  if (!endpoint || !ALLOWED_ENDPOINTS.has(endpoint as NeisEndpoint)) {
    return response.status(400).json({ error: "Unsupported NEIS endpoint" });
  }

  const limit = await neisLimiter().check(clientAddress((name) => headerValue(request, name)));
  if (!limit.allowed) {
    response.setHeader("Cache-Control", "no-store");
    response.setHeader("Retry-After", String(limit.retryAfter));
    return response.status(429).json({ error: "NEIS 요청이 많습니다. 잠시 후 다시 시도해주세요." });
  }

  const url = new URL(`${NEIS_BASE_URL}/${endpoint}`);
  url.searchParams.set("KEY", apiKey);
  url.searchParams.set("Type", "json");
  url.searchParams.set("pIndex", pageNumber(query.pIndex, 1, MAX_PAGE_INDEX));
  url.searchParams.set("pSize", pageNumber(query.pSize, MAX_PAGE_SIZE, MAX_PAGE_SIZE));

  const allowedParams = ALLOWED_PARAMS[endpoint as NeisEndpoint];
  Object.entries(query).forEach(([key, value]) => {
    if (!allowedParams.has(key)) return;
    const normalizedValue = firstQueryValue(value)?.trim();
    if (normalizedValue && normalizedValue.length <= MAX_PARAM_LENGTH) {
      url.searchParams.set(key, normalizedValue);
    }
  });

  try {
    const neisResponse = await fetch(url, { signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS) });
    const body = await neisResponse.text();
    try {
      JSON.parse(body);
    } catch {
      console.error("NEIS proxy received a non-JSON response", neisResponse.status);
      return response.status(502).json({ error: "NEIS request failed" });
    }

    response.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");
    response.setHeader("Content-Type", "application/json; charset=utf-8");
    return response.status(neisResponse.status).send(body);
  } catch (error: unknown) {
    console.error("NEIS proxy request failed", error);
    return response.status(502).json({ error: "NEIS request failed" });
  }
}
