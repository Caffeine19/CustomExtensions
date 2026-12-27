// Yab's own files, read in place and never written. Everything lives in
// ~/Library/Application Support/Yab (Yab Dev for the dev build); a file that
// is missing or unreadable reads as empty.
import { readFileSync } from "fs";
import { homedir } from "os";
import { join } from "path";

/** Yab's bundle id. */
export const bundleID = "dev.serafim.fast";

export function dataDir(): string {
  const folder = bundleID === "dev.serafim.fast.dev" ? "Yab Dev" : "Yab";
  return join(homedir(), "Library", "Application Support", folder);
}

function readJSON<T>(name: string, fallback: T): T {
  try {
    return JSON.parse(readFileSync(join(dataDir(), name), "utf8")) as T;
  } catch {
    return fallback;
  }
}

// MARK: - spaces

export type SpaceInfo = {
  id: string;
  name: string;
  icon: string;
  color?: string;
};

type SpaceRecord = {
  id: string;
  name: string;
  icon: string;
  paint?: { color?: string };
};

/** Yab's own record of every space: name, emoji or SF Symbol, color. */
export function spaceInfos(): SpaceInfo[] {
  return readJSON<SpaceRecord[]>("spaces.json", []).map((s) => ({
    id: s.id,
    name: s.name,
    icon: s.icon,
    color: s.paint?.color,
  }));
}

/** An SF Symbol name ("folder.fill") rather than an emoji. */
export function isSymbol(icon: string): boolean {
  return /^[a-z0-9.]+$/.test(icon);
}
