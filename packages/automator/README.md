# Automator

Browse the Automator **Folder Actions** registered on this Mac from Raycast: which folders are watched, which workflows they run, and whether everything is switched on.

## Commands

### List Folder Actions

A list of everything the `FolderActionsDispatcher` knows about:

- **Overall** — the master switch (`folderActionsEnabled`) and whether the dispatcher process is running, both toggleable.
- **Watched Folders** — each watched folder with its attached workflows. Actions:
  - Enable / Disable this Folder Action
  - Run on Files… (picks files with a dialog, then runs the attached workflows through `automator -i`)
  - Open Folder / Open Workflows in Automator / Reveal in Finder
  - Copy Status / Copy Folder Path
- **Not Attached to Any Folder** — `.workflow` bundles sitting in `~/Library/Workflows/Applications/Folder Actions/` that no folder references.

Press `⌘D` to toggle the detail view.

## How it works

Folder Actions are not a long-running service per workflow — macOS stores them as an NSKeyedArchiver blob under the `folderActions` key of
`~/Library/Preferences/com.apple.FolderActionsDispatcher.plist`, and the `FolderActionsDispatcher` LaunchAgent runs the matching workflow whenever files land in a watched folder.

- **Reading** decodes that blob with `assets/automator.py`, then resolves each bookmark to an absolute path with `assets/resolve-bookmarks.swift` (results are cached in the extension's support directory).
- **Toggling** replaces only the `enabled` flag of the target entry with a freshly appended boolean object — the archive shares one object between every reference, so mutating it in place would flip every flag at once — writes the plist back through `defaults import`, and restarts the dispatcher with `launchctl kickstart` so it reloads the state.

## Requirements

- macOS with Automator Folder Actions in use
- `python3` and `swift` available on `PATH` (both ship with the Xcode Command Line Tools)
