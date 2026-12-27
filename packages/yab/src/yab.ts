// Talking to the running Yab: AppleScript for live windows, spaces and tabs.
// Yab's dictionary (Resources/Yab.sdef) is shaped as Arc's — windows hold tabs
// and spaces, a tab is selected, a space focused.
import { runAppleScript } from "@raycast/utils";
import { bundleID, spaceInfos } from "./data";
import { Space, SpaceWindow, Tab, TabLocation, WindowState } from "./types";

/** An AppleScript string literal. */
export function lit(text: string): string {
  return `"${text.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
}

function tellYab(body: string): string {
  return `tell application id ${lit(bundleID)}\n${body}\nend tell`;
}

export async function isRunning(): Promise<boolean> {
  // `is running` asks without launching, as a `tell` would.
  return (
    (await runAppleScript(
      `return application id ${lit(bundleID)} is running`,
    )) === "true"
  );
}

/** Yab running with a window, opened if it isn't. */
export async function ensureWindow(): Promise<void> {
  await runAppleScript(`
    set yab to ${lit(bundleID)}
    if application id yab is not running then
      tell application id yab to activate
      repeat 50 times
        delay 0.1
        try
          if (count of windows of application id yab) > 0 then exit repeat
        end try
      end repeat
    else
      tell application id yab
        if (count of windows) is 0 then make new window
      end tell
    end if
  `);
}

// MARK: - reading

/** Fields and rows of readWindow's answer: ASCII's unit and record separators, never in a title. */
const US = String.fromCharCode(31);
const RS = String.fromCharCode(30);

/**
 * Every space of the front window and its tabs, the space on screen, and each
 * real window with the space it shows, in one round trip. Space colors come
 * from spaces.json, so the script compiles against a Yab of any age. Answers
 * undefined rather than opening Yab.
 */
export async function readWindow(): Promise<WindowState | undefined> {
  if (!(await isRunning())) {
    return undefined;
  }
  const out = await runAppleScript(
    `
    set US to (ASCII character 31)
    set RS to (ASCII character 30)
    tell application id ${lit(bundleID)}
      if (count of windows) is 0 then return ""
      set onScreen to ""
      try
        set onScreen to id of active space of front window
      end try
      set out to "W" & US & onScreen
      repeat with _window in windows
        try
          if (visible of _window) or (minimized of _window) then
            set _name to ""
            try
              set _name to name of _window
            end try
            if _name is missing value then set _name to ""
            set out to out & RS & "A" & US & (id of active space of _window) & US & _name
          end if
        end try
      end repeat
      tell front window
        repeat with s in spaces
          set out to out & RS & "S" & US & (id of s) & US & (title of s) & US & (icon of s)
          set ids to id of every tab of s
          set titles to title of every tab of s
          set urls to URL of every tab of s
          set places to location of every tab of s
          repeat with i from 1 to count of ids
            set out to out & RS & "T" & US & (item i of ids) & US & (item i of titles) & US & (item i of urls) & US & (item i of places) & US & (id of s)
          end repeat
        end repeat
      end tell
      return out
    end tell`,
    { timeout: 15000 },
  );
  return parseWindow(out);
}

export function parseWindow(out: string): WindowState | undefined {
  if (!out.startsWith("W")) {
    return undefined;
  }
  const rows = out.split(RS).map((r) => r.split(US));
  const [, onScreen] = rows[0];
  const windows: SpaceWindow[] = [];
  for (const row of rows.slice(1)) {
    if (row[0] === "A") {
      const [, spaceId, name] = row;
      windows.push({ spaceId, name: name || "" });
    }
  }
  const shownSpaceIds = new Set(windows.map((w) => w.spaceId));
  // spaces.json is authoritative for icon and color: AppleScript's `icon`
  // answers the space's emoji twin, while the name there is the symbol key.
  const infos = new Map(spaceInfos().map((s) => [s.id, s]));
  const spaces: Space[] = [];
  const tabs: Tab[] = [];
  for (const row of rows.slice(1)) {
    if (row[0] === "S") {
      const [, id, title, icon] = row;
      const info = infos.get(id);
      spaces.push({
        id,
        title,
        icon: info?.icon || icon || undefined,
        color: info?.color,
        isActive: id === onScreen,
        hasActiveWindow: shownSpaceIds.has(id),
      });
    } else if (row[0] === "T") {
      const [, id, title, url, place, spaceId] = row;
      const location = (
        ["topApp", "pinned"].includes(place) ? place : "unpinned"
      ) as TabLocation;
      tabs.push({ id, title, url, location, spaceId });
    }
  }
  return { spaces, tabs, windows };
}

/** Every space: the front window's live list when Yab is running, spaces.json's otherwise. */
export async function getSpaces(): Promise<Space[]> {
  try {
    const live = await readWindow();
    if (live) {
      return live.spaces;
    }
  } catch {
    // Yab refused (e.g. macOS Automation permission): its own file still lists the spaces.
  }
  return spaceInfos().map((s) => ({
    id: s.id,
    title: s.name,
    icon: s.icon,
    color: s.color,
    isActive: false,
    hasActiveWindow: false,
  }));
}

// MARK: - acting on spaces

export async function focusSpace(id: string): Promise<void> {
  await ensureWindow();
  await runAppleScript(
    tellYab(
      `tell front window to focus (first space whose id is ${lit(id)})\nactivate`,
    ),
  );
}

/** A new window, showing the given space when one is given. */
export async function newWindow({
  spaceId,
}: { spaceId?: string } = {}): Promise<void> {
  const running = await isRunning();
  // Launching opens a window of its own: making another would leave two.
  if (!running) {
    await ensureWindow();
  } else {
    await runAppleScript(tellYab(`make new window`));
  }
  if (spaceId) {
    await runAppleScript(
      tellYab(
        `tell front window to focus (first space whose id is ${lit(spaceId)})`,
      ),
    );
  }
  await runAppleScript(tellYab(`activate`));
}

/**
 * Shows the space in an existing window when some window is currently showing it
 * (raising that window, following it across macOS Spaces via Yab's Window menu),
 * otherwise opens the space in a new window.
 */
export async function switchToSpaceWindow(space: Space): Promise<void> {
  const wasRunning = await isRunning();
  await ensureWindow();

  const live = await readWindow();
  // The window name is also Yab's Window-menu item label, which is the stable
  // key for raising it (AX window titles drift and can go empty).
  const targetWindow = live?.windows.find((w) => w.spaceId === space.id);
  if (targetWindow) {
    if (!targetWindow.name) {
      throw new Error("The Space's window has no name to switch to");
    }
    // Clicking the Window-menu item is Dock-like activation: macOS follows the
    // window to its own Space. Failures surface as errors, no fallback.
    await runAppleScript(`
      tell application id ${lit(bundleID)} to activate
      delay 0.3
      tell application "System Events" to tell process "Yab"
        click menu item ${lit(targetWindow.name)} of menu "Window" of menu bar 1
      end tell
    `);
    return;
  }

  if (!wasRunning) {
    // The cold launch already created a window; show the space there instead of spawning a second one.
    await focusSpace(space.id);
    return;
  }

  await newWindow({ spaceId: space.id });
}
