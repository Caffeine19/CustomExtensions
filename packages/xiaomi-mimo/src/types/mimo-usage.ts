export interface TokenUsageItem {
  name: string;
  used: number;
  limit: number;
  percent: number;
}

export interface TokenUsageGroup {
  percent: number;
  items: TokenUsageItem[];
}

export interface TokenPlanInfo {
  code: string;
  periodStart: string;
  periodEnd: string;
  autoRenew: boolean;
  clawEnabled: boolean;
}

export interface MiMoUsageData {
  source: "api" | "cookie";
  usage: TokenUsageGroup;
  monthUsage?: TokenUsageGroup;
  plan?: TokenPlanInfo;
}

/** Raw payload of the console web endpoint (cookie-based fallback). */
export interface MiMoWebUsageData {
  monthUsage: TokenUsageGroup;
  usage: TokenUsageGroup;
}

export interface MiMoApiResponse {
  code: number;
  message: string;
  data: MiMoWebUsageData;
}

/** Response of GET /v1/platform/token_plan from the official Token Plan API. */
export interface MiMoTokenPlanResponse {
  object: string;
  plan_code: string;
  period: {
    start_at: string;
    end_at: string;
  };
  quota: {
    total_credits: number;
    used_credits: number;
    remaining_credits: number;
  };
  auto_renew: boolean;
  claw_enabled: boolean;
}
