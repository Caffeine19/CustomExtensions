import { execSync } from "child_process";

/** Returns whether the Dia process is running. */
export function isDiaRunning(): boolean {
  try {
    execSync("pgrep -x Dia", { stdio: "pipe" });
    return true;
  } catch {
    return false;
  }
}

/**
 * Ensures Dia is running, cold-launching it when it is not. Dia must be running
 * for its AppleScript interface and Window menu to expose profiles.
 */
export async function ensureDiaLaunched(): Promise<void> {
  if (isDiaRunning()) {
    return;
  }

  execSync("open -a Dia");

  // Give Dia a moment to start up before scripting it
  await new Promise((resolve) => setTimeout(resolve, 1000));
}
