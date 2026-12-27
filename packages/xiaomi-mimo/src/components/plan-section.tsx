import { Icon, List } from "@raycast/api";
import { TokenPlanInfo } from "../types/mimo-usage";
import { formatUtcTimestamp } from "../utils/format";

export default function PlanSection({ plan }: { plan: TokenPlanInfo }) {
  return (
    <List.Section title={`Token Plan (${plan.code})`}>
      <List.Item
        icon={Icon.Calendar}
        title="Resets"
        accessories={[
          {
            tag: formatUtcTimestamp(plan.periodEnd),
            tooltip: `Billing period: ${plan.periodStart} → ${plan.periodEnd} (UTC)`,
          },
        ]}
      />
      <List.Item
        icon={Icon.RotateClockwise}
        title="Auto Renew"
        accessories={[{ tag: plan.autoRenew ? "On" : "Off" }]}
      />
    </List.Section>
  );
}
