#!/usr/bin/env python3
"""Read and modify the macOS Automator Folder Actions registry.

Folder Actions live in an NSKeyedArchiver blob under the
`folderActions` key of com.apple.FolderActionsDispatcher, so the blob is
decoded with plistlib, the `enabled` flag of one entry is replaced with a fresh
boolean object (the archive shares one object between every reference), and the
whole plist is written back with `defaults import` so cfprefsd stays in sync.
The Folder Actions dispatcher LaunchAgent is then restarted to pick the change up.

Commands:
  list                        Print JSON describing every registered Folder Action.
  set <id> <true|false>       Enable/disable the Folder Action whose bookmark matches <id>.
  set-script <folder-id> <script-id> <true|false>
                              Enable/disable one workflow attached to a Folder Action.
  set-global <true|false>     Enable/disable every Folder Action at once.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import plistlib
import subprocess
import sys
import tempfile

PLIST_PATH = os.path.expanduser("~/Library/Preferences/com.apple.FolderActionsDispatcher.plist")
FOLDER_ACTIONS_DIR = os.path.expanduser("~/Library/Workflows/Applications/Folder Actions")
DOMAIN = "com.apple.FolderActionsDispatcher"


def fail(message: str) -> None:
    print(message, file=sys.stderr)
    sys.exit(1)


def load_plist() -> dict:
    try:
        with open(PLIST_PATH, "rb") as handle:
            return plistlib.load(handle)
    except OSError as error:
        fail(f"cannot read {PLIST_PATH}: {error}")


def load_inner(outer: dict) -> tuple[dict, list]:
    inner = plistlib.loads(outer["folderActions"])
    return inner, inner["$objects"]


def bookmark_id(data: bytes) -> str:
    return hashlib.sha1(data).hexdigest()


def dispatcher_running() -> bool:
    return subprocess.run(["pgrep", "-x", "FolderActionsDispatcher"], capture_output=True).returncode == 0


def commit(outer: dict) -> None:
    """Write the plist through cfprefsd and restart the dispatcher."""
    handle, temp_path = tempfile.mkstemp(suffix=".plist")
    try:
        with os.fdopen(handle, "wb") as temp:
            plistlib.dump(outer, temp)
        imported = subprocess.run(
            ["defaults", "import", DOMAIN, temp_path], capture_output=True, text=True
        )
        if imported.returncode != 0:
            fail(f"defaults import failed: {imported.stderr.strip()}")
    finally:
        os.unlink(temp_path)

    subprocess.run(
        ["launchctl", "kickstart", "-k", f"gui/{os.getuid()}/{DOMAIN}"],
        capture_output=True,
        text=True,
    )


def read_back_enabled(folder_id: str | None, script_id: str | None = None) -> bool | None:
    """Re-read the plist and return the flag we just wrote (None for the global switch)."""
    outer = load_plist()
    if folder_id is None:
        return bool(outer.get("folderActionsEnabled", True))
    inner, objects = load_inner(outer)
    root = objects[inner["$top"]["root"].data]
    for folder_uid in root["NS.objects"]:
        folder = objects[folder_uid.data]
        if bookmark_id(objects[folder["bookmark"].data]) != folder_id:
            continue
        if script_id is None:
            return bool(objects[folder["enabled"].data])
        for script_uid in objects[folder["scripts"].data]["NS.objects"]:
            script = objects[script_uid.data]
            if bookmark_id(objects[script["bookmark"].data]) == script_id:
                return bool(objects[script["enabled"].data])
    return None


def load_cache(path: str) -> dict:
    try:
        with open(path, "r") as handle:
            cached = json.load(handle)
        return cached if isinstance(cached, dict) else {}
    except (OSError, ValueError):
        return {}


def save_cache(path: str, cache: dict) -> None:
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as handle:
        json.dump(cache, handle)


def resolve_paths(args: argparse.Namespace, entries: list[dict]) -> None:
    """Fill in `path` for every entry, using a bookmark-hash cache and the Swift resolver."""
    cache = load_cache(args.cache)
    for entry in entries:
        entry["path"] = cache.get(entry["id"])

    pending = [entry for entry in entries if not entry["path"]]
    if not pending:
        return

    os.makedirs(args.workdir, exist_ok=True)
    manifest_path = os.path.join(args.workdir, "manifest.json")
    with open(manifest_path, "w") as handle:
        json.dump({"bookmarks": [{"id": e["id"], "file": e["bookmarkFile"]} for e in pending]}, handle)

    try:
        resolved = subprocess.run(
            ["swift", args.resolver, manifest_path],
            capture_output=True,
            text=True,
            timeout=120,
        )
    except (OSError, subprocess.TimeoutExpired) as error:
        print(f"bookmark resolver failed: {error}", file=sys.stderr)
        return

    if resolved.returncode != 0:
        print(f"bookmark resolver failed: {resolved.stderr.strip()}", file=sys.stderr)
        return

    try:
        paths = json.loads(resolved.stdout or "{}")
    except ValueError:
        print(f"bookmark resolver returned invalid JSON: {resolved.stdout[:200]}", file=sys.stderr)
        return

    for entry in pending:
        path = paths.get(entry["id"])
        if path:
            entry["path"] = path
            cache[entry["id"]] = path
    save_cache(args.cache, cache)


def write_bookmark(args: argparse.Namespace, digest: str, data: bytes) -> str:
    os.makedirs(args.workdir, exist_ok=True)
    path = os.path.join(args.workdir, f"{digest}.book")
    with open(path, "wb") as handle:
        handle.write(data)
    return path


def collect_folders(args: argparse.Namespace, objects: list, root: dict) -> list[dict]:
    folders: list[dict] = []
    attached: set[str] = set()
    for folder_uid in root["NS.objects"]:
        folder = objects[folder_uid.data]
        folder_bookmark = objects[folder["bookmark"].data]
        folder_digest = bookmark_id(folder_bookmark)
        attached.add(folder_digest)

        scripts = []
        for script_uid in objects[folder["scripts"].data]["NS.objects"]:
            script = objects[script_uid.data]
            script_bookmark = objects[script["bookmark"].data]
            script_digest = bookmark_id(script_bookmark)
            attached.add(script_digest)
            scripts.append(
                {
                    "name": objects[script["name"].data],
                    "enabled": bool(objects[script["enabled"].data]),
                    "id": script_digest,
                    "bookmarkFile": write_bookmark(args, script_digest, script_bookmark),
                    "path": None,
                }
            )

        folders.append(
            {
                "name": objects[folder["name"].data],
                "enabled": bool(objects[folder["enabled"].data]),
                "id": folder_digest,
                "bookmarkFile": write_bookmark(args, folder_digest, folder_bookmark),
                "path": None,
                "scripts": scripts,
            }
        )

    entries = [entry for folder in folders for entry in [folder, *folder["scripts"]]]
    resolve_paths(args, entries)
    return folders


def collect_unattached(folders: list[dict]) -> list[dict]:
    attached_names = {script["name"] for folder in folders for script in folder["scripts"]}
    unattached: list[dict] = []
    try:
        names = sorted(os.listdir(FOLDER_ACTIONS_DIR))
    except OSError:
        return unattached
    for name in names:
        if not name.endswith(".workflow") or name in attached_names:
            continue
        unattached.append({"name": name, "path": os.path.join(FOLDER_ACTIONS_DIR, name)})
    return unattached


def cmd_list(args: argparse.Namespace) -> None:
    outer = load_plist()
    inner, objects = load_inner(outer)
    root = objects[inner["$top"]["root"].data]
    folders = collect_folders(args, objects, root)
    payload = {
        "folderActionsEnabled": bool(outer.get("folderActionsEnabled", True)),
        "dispatcherRunning": dispatcher_running(),
        "folders": folders,
        "unattached": collect_unattached(folders),
    }
    print(json.dumps(payload))


def find_folder(objects: list, root: dict, folder_id: str) -> dict:
    for folder_uid in root["NS.objects"]:
        folder = objects[folder_uid.data]
        if bookmark_id(objects[folder["bookmark"].data]) == folder_id:
            return folder
    fail(f"no Folder Action matches id {folder_id}")


def find_script(objects: list, folder: dict, script_id: str) -> dict:
    for script_uid in objects[folder["scripts"].data]["NS.objects"]:
        script = objects[script_uid.data]
        if bookmark_id(objects[script["bookmark"].data]) == script_id:
            return script
    fail(f"no workflow matches id {script_id}")


def set_flag(flag_owner: dict, key: str, want: bool, objects: list) -> None:
    """Point `key` at a freshly appended bool so shared references stay untouched."""
    objects.append(want)
    flag_owner[key] = plistlib.UID(len(objects) - 1)


def cmd_set(args: argparse.Namespace) -> None:
    want = args.value == "true"
    outer = load_plist()
    inner, objects = load_inner(outer)
    root = objects[inner["$top"]["root"].data]
    folder = find_folder(objects, root, args.id)

    if bool(objects[folder["enabled"].data]) == want:
        print(json.dumps({"changed": False, "enabled": want}))
        return

    set_flag(folder, "enabled", want, objects)
    inner["$objects"] = objects
    outer["folderActions"] = plistlib.dumps(inner, fmt=plistlib.FMT_BINARY)
    commit(outer)

    verified = read_back_enabled(args.id)
    if verified != want:
        fail(f"write did not stick: expected {want}, read back {verified}")
    print(json.dumps({"changed": True, "enabled": want}))


def cmd_set_script(args: argparse.Namespace) -> None:
    want = args.value == "true"
    outer = load_plist()
    inner, objects = load_inner(outer)
    root = objects[inner["$top"]["root"].data]
    folder = find_folder(objects, root, args.folder_id)
    script = find_script(objects, folder, args.script_id)

    if bool(objects[script["enabled"].data]) == want:
        print(json.dumps({"changed": False, "enabled": want}))
        return

    set_flag(script, "enabled", want, objects)
    inner["$objects"] = objects
    outer["folderActions"] = plistlib.dumps(inner, fmt=plistlib.FMT_BINARY)
    commit(outer)

    verified = read_back_enabled(args.folder_id, args.script_id)
    if verified != want:
        fail(f"write did not stick: expected {want}, read back {verified}")
    print(json.dumps({"changed": True, "enabled": want}))


def cmd_set_global(args: argparse.Namespace) -> None:
    want = args.value == "true"
    outer = load_plist()
    if bool(outer.get("folderActionsEnabled", True)) == want:
        print(json.dumps({"changed": False, "enabled": want}))
        return

    outer["folderActionsEnabled"] = want
    commit(outer)

    verified = read_back_enabled(None)
    if verified != want:
        fail(f"write did not stick: expected {want}, read back {verified}")
    print(json.dumps({"changed": True, "enabled": want}))


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    subparsers = parser.add_subparsers(dest="command", required=True)

    list_parser = subparsers.add_parser("list")
    list_parser.add_argument("--workdir", required=True)
    list_parser.add_argument("--cache", required=True)
    list_parser.add_argument("--resolver", required=True)
    list_parser.set_defaults(func=cmd_list)

    set_parser = subparsers.add_parser("set")
    set_parser.add_argument("id")
    set_parser.add_argument("value", choices=["true", "false"])
    set_parser.set_defaults(func=cmd_set)

    script_parser = subparsers.add_parser("set-script")
    script_parser.add_argument("folder_id")
    script_parser.add_argument("script_id")
    script_parser.add_argument("value", choices=["true", "false"])
    script_parser.set_defaults(func=cmd_set_script)

    global_parser = subparsers.add_parser("set-global")
    global_parser.add_argument("value", choices=["true", "false"])
    global_parser.set_defaults(func=cmd_set_global)

    args = parser.parse_args()
    args.func(args)


if __name__ == "__main__":
    main()
