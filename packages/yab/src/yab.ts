// Talking to the running Yab: AppleScript for live windows and spaces.
// Yab's dictionary (Resources/Yab.sdef) is shaped as Arc's — windows hold tabs
// and spaces, a tab is selected, a space focused.
import { runAppleScript } from "@raycast/utils";
import { bundleID, spaceInfos } from "./data";
import { Space, SpaceWindow, WindowState } from "./types";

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
 * Every space of the front window, the space on screen, and each real window
 * with the space it shows, in one round trip. Space colors come from
 * spaces.json, so the script compiles against a Yab of any age. Answers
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
        set sids to id of every space
        set stitles to title of every space
        set sicons to icon of every space
        repeat with i from 1 to count of sids
          set out to out & RS & "S" & US & (item i of sids) & US & (item i of stitles) & US & (item i of sicons)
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
    }
  }
  return { spaces, windows };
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

  // One round trip: find a real window showing the space, then raise it by
  // clicking its Window-menu item — Dock-like activation that makes macOS
  // follow the window to its own Space. Failures surface as errors, no fallback.
  const response = (
    (await runAppleScript(`
    tell application id ${lit(bundleID)}
      set _found to false
      set _target to ""
      repeat with _window in windows
        try
          if (visible of _window) or (minimized of _window) then
            if (id of active space of _window) is ${lit(space.id)} then
              set _found to true
              try
                set _target to name of _window
              end try
              if _target is missing value then set _target to ""
              exit repeat
            end if
          end if
        end try
      end repeat
      if not _found then return "none"
      if _target is "" then return "unnamed"
      activate
      delay 0.3
      tell application "System Events" to tell process "Yab"
        click (first menu item of menu "Window" of menu bar item "Window" of menu bar 1 whose name is _target)
      end tell
      return "switched"
    end tell
  `)) ?? ""
  ).trim();

  if (response === "switched") {
    return;
  }
  if (response === "unnamed") {
    // The window name is the Window-menu item label, the only key for raising it.
    throw new Error("The Space's window has no name to switch to");
  }

  if (!wasRunning) {
    // The cold launch already created a window; show the space there instead of spawning a second one.
    await focusSpace(space.id);
    return;
  }

  await newWindow({ spaceId: space.id });
}
