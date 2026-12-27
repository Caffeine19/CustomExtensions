import { runAppleScript } from "@raycast/utils";
import { ensureDiaLaunched } from "./launch-dia";
import { Profile, ProfileWindow, WindowMenu } from "./types";

/**
 * Escapes a string for embedding in an AppleScript string literal.
 * AppleScript escapes a double quote by doubling it; backslashes are literal.
 */
function escapeAppleScriptString(value: string): string {
  return value.replace(/"/g, '""');
}

/** Escapes `\`, `"` and line breaks so a value can be embedded in built JSON. */
const ESCAPE_VALUE_HANDLER = /* applescript */ `
    on escape_value(this_text)
      set AppleScript's text item delimiters to "\\\\"
      set the item_list to every text item of this_text
      set AppleScript's text item delimiters to "\\\\\\\\"
      set this_text to the item_list as string
      set AppleScript's text item delimiters to "\\""
      set the item_list to every text item of this_text
      set AppleScript's text item delimiters to "\\\\\\""
      set this_text to the item_list as string
      set AppleScript's text item delimiters to linefeed
      set the item_list to every text item of this_text
      set AppleScript's text item delimiters to "\\\\n"
      set this_text to the item_list as string
      set AppleScript's text item delimiters to return
      set the item_list to every text item of this_text
      set AppleScript's text item delimiters to "\\\\r"
      set this_text to the item_list as string
      set AppleScript's text item delimiters to ""
      return this_text
    end escape_value
`;

/**
 * Reads every real Dia window (visible or minimized, skipping closed shells) with
 * the profile it currently shows. Dia lists windows front to back.
 */
export async function readWindows(): Promise<ProfileWindow[]> {
  const response = await runAppleScript(/* applescript */ `
    ${ESCAPE_VALUE_HANDLER}

    tell application "Dia"
      if (count of windows) is 0 then return "[]"

      set _entries to ""

      repeat with _window in windows
        try
          if (visible of _window) or (minimized of _window) then
            set _profileName to name of active profile of _window
            set _profileIndex to index of active profile of _window
            set _title to ""
            try
              set _title to name of _window
            end try

            if _entries is not "" then set _entries to _entries & ","
            set _entries to _entries & "{ \\"profileName\\": \\"" & my escape_value(_profileName) & "\\", \\"profileIndex\\": " & (_profileIndex as string) & ", \\"title\\": \\"" & my escape_value(_title) & "\\" }"
          end if
        end try
      end repeat

      return "[" & _entries & "]"
    end tell
  `);

  return JSON.parse(response) as ProfileWindow[];
}

/**
 * Reads Dia's Window menu via System Events. The profile switcher submenu is the
 * one whose items end in an ellipsis ("New Profile…", "Manage Profiles…"); its
 * items before the first ellipsis are the profiles, in switcher order. Top-level
 * items without a submenu are window labels ("<profile>: <title>").
 */
export async function readWindowMenu(): Promise<WindowMenu | undefined> {
  for (let attempt = 0; attempt < 2; attempt++) {
    let response: string;
    try {
      response = await runAppleScript(/* applescript */ `
        ${ESCAPE_VALUE_HANDLER}

        set _profiles to {}
        set _windowLabels to {}

        tell application "System Events" to tell process "Dia"
          set _topItems to every menu item of menu 1 of menu bar item "Window" of menu bar 1

          repeat with _item in _topItems
            set _subNames to {}
            try
              set _subNames to name of every menu item of menu 1 of _item
            end try

            if (count of _subNames) > 0 then
              set _ellipsisCount to 0
              repeat with _i from 1 to count of _subNames
                set _name to item _i of _subNames
                if _name is not missing value then
                  set _name to _name as string
                  if _name ends with "…" or _name ends with "..." then set _ellipsisCount to _ellipsisCount + 1
                end if
              end repeat

              if _ellipsisCount >= 2 then
                repeat with _i from 1 to count of _subNames
                  set _name to item _i of _subNames
                  if _name is missing value then exit repeat
                  set _name to _name as string
                  if _name ends with "…" or _name ends with "..." then exit repeat
                  set end of _profiles to _name
                end repeat
              end if
            else
              try
                set _name to name of _item
                if _name is not missing value then set end of _windowLabels to (_name as string)
              end try
            end if
          end repeat
        end tell

        set _profileJSON to ""
        repeat with _i from 1 to count of _profiles
          if _profileJSON is not "" then set _profileJSON to _profileJSON & ","
          set _profileJSON to _profileJSON & "\\"" & my escape_value(item _i of _profiles) & "\\""
        end repeat

        set _windowJSON to ""
        repeat with _i from 1 to count of _windowLabels
          if _windowJSON is not "" then set _windowJSON to _windowJSON & ","
          set _windowJSON to _windowJSON & "\\"" & my escape_value(item _i of _windowLabels) & "\\""
        end repeat

        return "{ \\"profiles\\": [" & _profileJSON & "], \\"windows\\": [" & _windowJSON & "] }"
      `);
    } catch {
      return undefined;
    }

    try {
      const parsed = JSON.parse(response) as {
        profiles: string[];
        windows: string[];
      };
      if (parsed.profiles.length > 0 || attempt === 1) {
        return { profileNames: parsed.profiles, windowLabels: parsed.windows };
      }
    } catch {
      return undefined;
    }

    // The menu can lag behind a just-finished cold launch; give Dia a moment and retry once.
    await new Promise((resolve) => setTimeout(resolve, 500));
  }

  return undefined;
}

/**
 * Reads every profile with its live window state. Profile names and order come
 * from Dia's Window-menu profile switcher; whether a profile has a window is
 * per-window live UI state (Dia's `active profile of window`).
 */
export async function getProfiles(): Promise<Profile[]> {
  await ensureDiaLaunched();

  const menu = await readWindowMenu();
  if (!menu) {
    return [];
  }

  const windows = await readWindows().catch(() => [] as ProfileWindow[]);
  const frontProfileName = windows[0]?.profileName;

  return menu.profileNames.map((name, position) => {
    const profileWindows = windows.filter(
      (window) => window.profileName === name,
    );
    return {
      name,
      index: position + 1,
      isActive: name === frontProfileName,
      hasActiveWindow: profileWindows.length > 0,
      windowTitles: profileWindows.map((window) => window.title),
    };
  });
}

/**
 * Finds the Window-menu label of a window. The label is "<profile>: <title>",
 * sometimes ellipsized by Dia.
 */
function findWindowLabel(
  labels: string[],
  profileName: string,
  title: string,
): string | undefined {
  const candidates = labels.filter((label) =>
    label.startsWith(`${profileName}: `),
  );
  const exact = candidates.find(
    (label) => label.slice(profileName.length + 2) === title,
  );
  if (exact) {
    return exact;
  }

  return candidates.find((label) => {
    const rest = label.slice(profileName.length + 2);
    const prefix = rest.endsWith("...")
      ? rest.slice(0, -3)
      : rest.endsWith("…")
        ? rest.slice(0, -1)
        : undefined;
    return prefix !== undefined && title.startsWith(prefix);
  });
}

/** Raises a window by clicking its item in Dia's Window menu (Dock-like: macOS follows the window to its own Space). */
async function clickWindowMenuItem(label: string): Promise<void> {
  await runAppleScript(/* applescript */ `
    tell application "Dia" to activate
    delay 0.3
    tell application "System Events" to tell process "Dia"
      click menu item "${escapeAppleScriptString(label)}" of menu 1 of menu bar item "Window" of menu bar 1
    end tell
  `);
}

/** Creates a new Dia window (in the default/frontmost profile) and brings it to the front. */
async function makeNewWindow(): Promise<void> {
  await runAppleScript(/* applescript */ `
    tell application "Dia"
      make new window
      activate
    end tell
    delay 0.5
  `);
}

/** Switches to a profile by clicking its item in Dia's profile switcher (switches the frontmost window's profile). */
async function clickProfileMenuItem(profileName: string): Promise<void> {
  const response = await runAppleScript(/* applescript */ `
    tell application "Dia" to activate
    delay 0.3

    tell application "System Events" to tell process "Dia"
      set _topItems to every menu item of menu 1 of menu bar item "Window" of menu bar 1

      repeat with _item in _topItems
        set _subNames to {}
        try
          set _subNames to name of every menu item of menu 1 of _item
        end try

        if (count of _subNames) > 0 then
          set _ellipsisCount to 0
          repeat with _i from 1 to count of _subNames
            set _name to item _i of _subNames
            if _name is not missing value then
              set _name to _name as string
              if _name ends with "…" or _name ends with "..." then set _ellipsisCount to _ellipsisCount + 1
            end if
          end repeat

          if _ellipsisCount >= 2 then
            repeat with _i from 1 to count of _subNames
              set _name to item _i of _subNames
              if _name is not missing value then
                if (_name as string) is "${escapeAppleScriptString(profileName)}" then
                  click menu item _i of menu 1 of _item
                  return "ok"
                end if
              end if
            end repeat
          end if
        end if
      end repeat

      return "not-found"
    end tell
  `);

  if (response.trim() !== "ok") {
    throw new Error(
      `Profile "${profileName}" was not found in Dia's profile switcher`,
    );
  }
}

/** Raises a profile's window through Dia's own `focus` command (fallback when the menu label cannot be matched). */
async function focusProfileWindow(profileName: string): Promise<void> {
  const response = await runAppleScript(/* applescript */ `
    tell application "Dia"
      repeat with _window in windows
        try
          if (visible of _window) or (minimized of _window) then
            if (name of active profile of _window) is "${escapeAppleScriptString(profileName)}" then
              focus (active profile of _window)
              activate
              return "ok"
            end if
          end if
        end try
      end repeat

      return "not-found"
    end tell
  `);

  if (response.trim() !== "ok") {
    throw new Error(
      `No window showing profile "${profileName}" could be focused`,
    );
  }
}

/**
 * Shows the profile in an existing window when some window is currently showing it
 * (raising that window, following it across macOS Spaces via Dia's Window menu),
 * otherwise opens a new window and switches that window to the profile.
 */
export async function switchToProfileWindow(profile: Profile): Promise<void> {
  await ensureDiaLaunched();

  const windows = await readWindows();
  const targetWindow = windows.find(
    (window) => window.profileName === profile.name,
  );

  if (!targetWindow) {
    // Clicking a profile in the switcher switches the frontmost window's profile;
    // create a new window first so the existing window keeps its profile.
    await makeNewWindow();
    await clickProfileMenuItem(profile.name);
    return;
  }

  // The window name is also Dia's Window-menu item label, which is the stable key
  // for raising it (window titles drift and the menu label may be ellipsized).
  const menu = await readWindowMenu();
  const label = menu
    ? findWindowLabel(menu.windowLabels, profile.name, targetWindow.title)
    : undefined;
  if (!label) {
    await focusProfileWindow(profile.name);
    return;
  }

  await clickWindowMenuItem(label);
}
