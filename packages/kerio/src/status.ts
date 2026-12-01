import {
  environment,
  LaunchType,
  showHUD,
  updateCommandMetadata,
} from "@raycast/api";
import { tryit } from "radash";
import { listServices, statusSubtitle } from "./kerio";

function withStatusSymbol(subtitle: string): string {
  if (subtitle === "Connected") return `✓ ${subtitle}`;
  if (subtitle === "Connecting") return `✲ ${subtitle}`;
  if (subtitle === "Disconnected") return `# ${subtitle}`;
  return subtitle;
}

export default async function Command() {
  const [, subtitle] = await tryit(async () =>
    statusSubtitle(await listServices()),
  )();
  const text = withStatusSymbol(subtitle ?? "Status unavailable");
  await updateCommandMetadata({ subtitle: text });
  if (environment.launchType === LaunchType.UserInitiated) {
    await showHUD(text);
  }
}
