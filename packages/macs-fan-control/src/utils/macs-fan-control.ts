import { execFile } from "child_process";
import { homedir } from "os";
import { join } from "path";
import { promisify } from "util";
import { Icon } from "@raycast/api";

const execFileAsync = promisify(execFile);

export const BUNDLE_ID = "com.crystalidea.macsfancontrol";
const PREFS_DOMAIN = BUNDLE_ID;
const PLIST_PATH = join(homedir(), "Library/Preferences", `${BUNDLE_ID}.plist`);

const KILL_TIMEOUT_MS = 3_000;
const POLL_INTERVAL_MS = 200;
const KILL_SETTLE_MS = 200;

export interface FanPreset {
  name: string;
  /** Raw `ActivePreset` value as stored in the app's preferences. */
  value: string;
  detail?: string;
  icon: Icon;
}

/** Fixed RPM: `1,<rpm>`. Sensor-based: `2,<sensor>,<min>,<max>`. */
function describeFanSpec(spec: string): string {
  const parts = spec.split(",");
  if (parts[0] === "1") return `Fixed ${parts[1]} RPM`;
  if (parts[0] === "2") return `${parts[1]} ${parts[2]}–${parts[3]}°C`;
  return spec;
}

/** Profile body: `<name>|<fan spec>|<fan spec>…`, one fan spec per fan in order. */
function describeProfileBody(body: string): string {
  const specs = body.split("|").slice(1).filter(Boolean);
  if (specs.length === 0) return "";
  const described = specs.map(describeFanSpec);
  if (described.length === 1) return described[0];
  if (described.every((item) => item === described[0]))
    return `All fans: ${described[0]}`;
  return described
    .map((item, index) => `Fan ${index + 1}: ${item}`)
    .join(" · ");
}

/** Profile body: `<name>|<fan spec>|<fan spec>…`, one fan spec per fan in order. */
function decodeProfile(body: string): { name: string; detail: string } {
  const name = body.split("|")[0];
  return {
    name: name && name.toUpperCase() !== "UNSAVED" ? name : "Unsaved",
    detail: describeProfileBody(body),
  };
}

/** A `CustomPresets` entry: bare base64 of a profile string, or the plain profile string. */
function decodeCustomEntry(
  entry: string,
): { name: string; detail: string } | undefined {
  if (/^[A-Za-z0-9+/=]+$/.test(entry)) {
    const body = Buffer.from(entry, "base64").toString("utf8");
    if (/^[\x20-\x7E]+$/.test(body)) return decodeProfile(body);
  }
  if (entry.includes("|")) return decodeProfile(entry);
  return undefined;
}

export function decodePresetValue(
  value: string,
  customPresets: string[] = [],
): FanPreset {
  const sep = value.indexOf(":");
  const head = sep === -1 ? "" : value.slice(0, sep);
  const tail = sep === -1 ? value : value.slice(sep + 1);

  if (head === "Predefined") {
    const fullBlast = tail === "1";
    return {
      value,
      name: fullBlast ? "Full Blast" : "Automatic",
      icon: fullBlast ? Icon.Bolt : Icon.Cog,
    };
  }

  // A saved custom preset is referenced by its index into CustomPresets.
  if (head === "Custom") {
    const entry = customPresets[Number(tail)];
    const decoded = entry === undefined ? undefined : decodeCustomEntry(entry);
    return {
      value,
      name: decoded?.name ?? "Unknown preset",
      detail: decoded?.detail,
      icon: Icon.Wind,
    };
  }

  // `Unsaved:<base64>` carries the profile inline (a bare base64 or plain profile works too).
  const inline = decodeCustomEntry(sep === -1 ? value : tail);
  if (inline) {
    return {
      value,
      name: inline.name,
      detail: inline.detail,
      icon: Icon.Wind,
    };
  }
  return {
    value,
    name: head.toLowerCase() === "unsaved" ? "Unsaved" : head || value,
    icon: Icon.Wind,
  };
}

function unquoteDefaultsOutput(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith('"') && trimmed.endsWith('"')) {
    return trimmed.slice(1, -1).replace(/\\"/g, '"').replace(/\\\\/g, "\\");
  }
  return trimmed;
}

async function readDefault(key: string): Promise<string> {
  try {
    const { stdout } = await execFileAsync("defaults", [
      "read",
      PREFS_DOMAIN,
      key,
    ]);
    return unquoteDefaultsOutput(stdout);
  } catch {
    // Key not set yet — treat as empty.
    return "";
  }
}

function parseOpenStepStringArray(raw: string): string[] {
  const body = raw.trim();
  if (!body.startsWith("(") || !body.endsWith(")")) return [];
  const inner = body.slice(1, -1);
  // Dict-shaped entries are handled by the JSON fallback instead.
  if (inner.includes("=")) return [];
  const entries: string[] = [];
  for (const match of inner.matchAll(/"((?:[^"\\]|\\.)*)"|([^\s(),]+)/g)) {
    const quoted = match[1];
    entries.push(
      quoted === undefined
        ? match[2]
        : quoted.replace(/\\"/g, '"').replace(/\\\\/g, "\\"),
    );
  }
  return entries;
}

function jsonEntryToValue(entry: unknown): string | undefined {
  if (typeof entry === "string") return entry;
  if (entry && typeof entry === "object") {
    const record = entry as Record<string, unknown>;
    for (const key of ["value", "preset", "activePreset", "data"]) {
      const candidate = record[key];
      if (typeof candidate === "string" && candidate) return candidate;
    }
  }
  return undefined;
}

async function readCustomPresets(): Promise<string[]> {
  try {
    const { stdout } = await execFileAsync("defaults", [
      "read",
      PREFS_DOMAIN,
      "CustomPresets",
    ]);
    const entries = parseOpenStepStringArray(stdout);
    if (entries.length > 0) return entries;
    if (!stdout.includes("=")) return [];
  } catch {
    // Key missing (free version or no presets saved) — try the file-based fallback.
  }
  try {
    const { stdout } = await execFileAsync("plutil", [
      "-extract",
      "CustomPresets",
      "json",
      "-o",
      "-",
      PLIST_PATH,
    ]);
    const parsed = JSON.parse(stdout) as unknown;
    if (Array.isArray(parsed)) {
      return parsed
        .map(jsonEntryToValue)
        .filter((entry): entry is string => entry !== undefined);
    }
  } catch {
    // Unreadable or unsupported shape — only the built-in presets will be listed.
  }
  return [];
}

export async function loadPresets(): Promise<{
  active?: FanPreset;
  presets: FanPreset[];
}> {
  const [activeValue, customValues] = await Promise.all([
    readDefault("ActivePreset"),
    readCustomPresets(),
  ]);

  const presets = [
    decodePresetValue("Predefined:0", customValues),
    decodePresetValue("Predefined:1", customValues),
    // Keep every index so `Custom:<index>` stays aligned with the app's own references.
    ...customValues.map((_, index) =>
      decodePresetValue(`Custom:${index}`, customValues),
    ),
  ];

  return {
    active: activeValue
      ? decodePresetValue(activeValue, customValues)
      : undefined,
    presets,
  };
}

/** PID of the running app, resolved through LaunchServices by bundle id. */
async function findAppPid(): Promise<number | undefined> {
  try {
    const { stdout: asnOut } = await execFileAsync("lsappinfo", [
      "find",
      `bundleid=${BUNDLE_ID}`,
    ]);
    const asn = asnOut.trim();
    if (!asn) return undefined;
    const { stdout: info } = await execFileAsync("lsappinfo", ["info", asn]);
    const match = info.match(/pid = (\d+)/);
    return match ? Number(match[1]) : undefined;
  } catch {
    // Not registered with LaunchServices — treat as not running.
    return undefined;
  }
}

/** Signal 0 probe: EPERM means "exists but is not ours". */
function isAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return (error as NodeJS.ErrnoException).code === "EPERM";
  }
}

async function stopApp(): Promise<void> {
  const pid = await findAppPid();
  if (!pid) return;
  try {
    process.kill(pid, "SIGTERM");
  } catch {
    // Already gone.
    return;
  }
  const deadline = Date.now() + KILL_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (!isAlive(pid)) {
      await new Promise((resolve) => setTimeout(resolve, KILL_SETTLE_MS));
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
  }
  try {
    process.kill(pid, "SIGKILL");
  } catch {
    // Already gone after all.
  }
  await new Promise((resolve) => setTimeout(resolve, KILL_SETTLE_MS));
}

export async function applyPreset(value: string): Promise<void> {
  // Quit first: a quitting app can overwrite ActivePreset with its in-memory copy.
  await stopApp();
  await execFileAsync("defaults", [
    "write",
    PREFS_DOMAIN,
    "ActivePreset",
    value,
  ]);
  await execFileAsync("open", ["-g", "-b", BUNDLE_ID, "--args", "/minimized"]);
}
