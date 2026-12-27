import { getPreferenceValues, LocalStorage } from "@raycast/api";
import {
  MiMoApiResponse,
  MiMoTokenPlanResponse,
  MiMoUsageData,
} from "../types/mimo-usage";
import { AuthenticationError, MiMoApiError } from "../types/errors";

// The console API moved to mimo.mi.com/platform; the old
// platform.xiaomimimo.com URL no longer serves these endpoints.
const CONSOLE_API_URL = "https://mimo.mi.com/platform/api/v1/tokenPlan/usage";
const TOKEN_PLAN_PATH = "/v1/platform/token_plan";
const DEFAULT_TOKEN_PLAN_BASE_URL = "https://token-plan-cn.xiaomimimo.com";

export type AuthSource = "api" | "cookie";

/** A configured Token Plan API key wins; otherwise fall back to the console cookie. */
export function getAuthSource(): AuthSource {
  return getPreferenceValues().apiKey?.trim() ? "api" : "cookie";
}

async function getCookie(): Promise<string> {
  const stored = await LocalStorage.getItem<string>("cookie");
  const raw = stored ?? getPreferenceValues().cookie ?? "";
  // Strip "Cookie: " prefix if user copied the full header line
  return raw.replace(/^Cookie:\s*/i, "").trim();
}

function tokenPlanUrl(): string {
  const raw =
    getPreferenceValues().apiBaseUrl?.trim() || DEFAULT_TOKEN_PLAN_BASE_URL;
  const base = raw
    .replace(/\/+$/, "")
    .replace(/\/v1\/platform\/token_plan$/, "");
  return `${base}${TOKEN_PLAN_PATH}`;
}

export async function fetchMiMoUsage(): Promise<MiMoUsageData> {
  return getAuthSource() === "api"
    ? fetchTokenPlanUsage()
    : fetchConsoleUsage();
}

/**
 * Official Token Plan API — API-key auth, no browser cookie:
 * https://mimo.mi.com/docs/en-US/api/asset/credits-get
 */
async function fetchTokenPlanUsage(): Promise<MiMoUsageData> {
  const response = await fetch(tokenPlanUrl(), {
    method: "GET",
    headers: {
      accept: "application/json",
      "api-key": getPreferenceValues().apiKey?.trim() ?? "",
    },
  });

  if (response.status === 401 || response.status === 403) {
    throw new AuthenticationError({
      message:
        "Token Plan API key was rejected. Check the API key and Base URL in extension preferences.",
    });
  }

  if (!response.ok) {
    throw new MiMoApiError({
      message: `API error: ${response.status}`,
      status: response.status,
    });
  }

  const json = (await response.json()) as MiMoTokenPlanResponse;

  if (json.object !== "token_plan" || !json.quota || !json.period) {
    throw new MiMoApiError({
      message: "Unexpected response from the Token Plan API",
      status: 0,
    });
  }

  const total = json.quota.total_credits;
  const used = json.quota.used_credits;
  const percent = total > 0 ? used / total : 0;

  return {
    source: "api",
    usage: {
      percent,
      items: [{ name: "plan_credits", used, limit: total, percent }],
    },
    plan: {
      code: json.plan_code,
      periodStart: json.period.start_at,
      periodEnd: json.period.end_at,
      autoRenew: json.auto_renew,
      clawEnabled: json.claw_enabled,
    },
  };
}

/** Console web endpoint (cookie fallback when no API key is configured). */
async function fetchConsoleUsage(): Promise<MiMoUsageData> {
  const cookie = await getCookie();

  if (!cookie) {
    throw new AuthenticationError({
      message:
        "No credentials configured. Set a Token Plan API key (recommended) or a cookie in extension preferences.",
    });
  }

  const response = await fetch(CONSOLE_API_URL, {
    method: "GET",
    headers: {
      accept: "*/*",
      "content-type": "application/json",
      cookie,
      "user-agent":
        "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36 Edg/148.0.0.0",
    },
  });

  if (response.status === 401 || response.status === 403) {
    throw new AuthenticationError({
      message:
        "Authentication failed. Please update your cookie in extension preferences.",
    });
  }

  if (!response.ok) {
    throw new MiMoApiError({
      message: `API error: ${response.status}`,
      status: response.status,
    });
  }

  const json = (await response.json()) as MiMoApiResponse;

  if (json.code !== 0) {
    throw new MiMoApiError({
      message: json.message || "Unknown API error",
      status: json.code,
    });
  }

  return {
    source: "cookie",
    usage: json.data.usage,
    monthUsage: json.data.monthUsage,
  };
}
