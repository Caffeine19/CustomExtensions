import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";

import { environment } from "@raycast/api";

const execFileAsync = promisify(execFile);

export interface ScriptAction {
  name: string;
  enabled: boolean;
  id: string;
  path: string | null;
}

export interface FolderAction {
  name: string;
  enabled: boolean;
  id: string;
  path: string | null;
  scripts: ScriptAction[];
}

export interface UnattachedWorkflow {
  name: string;
  path: string;
}

export interface FolderActionList {
  folderActionsEnabled: boolean;
  dispatcherRunning: boolean;
  folders: FolderAction[];
  unattached: UnattachedWorkflow[];
}

const MAX_BUFFER = 32 * 1024 * 1024;

async function runPython(args: string[]): Promise<string> {
  const script = path.join(environment.assetsPath, "automator.py");
  const { stdout } = await execFileAsync("python3", [script, ...args], {
    maxBuffer: MAX_BUFFER,
    timeout: 180_000,
  });
  return stdout;
}

export async function listFolderActions(): Promise<FolderActionList> {
  const stdout = await runPython([
    "list",
    "--workdir",
    path.join(environment.supportPath, "bookmarks"),
    "--cache",
    path.join(environment.supportPath, "bookmark-cache.json"),
    "--resolver",
    path.join(environment.assetsPath, "resolve-bookmarks.swift"),
  ]);
  return JSON.parse(stdout) as FolderActionList;
}

export async function setFolderActionEnabled(id: string, enabled: boolean): Promise<void> {
  await runPython(["set", id, String(enabled)]);
}

export async function setScriptEnabled(folderId: string, scriptId: string, enabled: boolean): Promise<void> {
  await runPython(["set-script", folderId, scriptId, String(enabled)]);
}

export async function setAllFolderActionsEnabled(enabled: boolean): Promise<void> {
  await runPython(["set-global", String(enabled)]);
}

/** Runs a workflow manually through the `automator` CLI and returns its output. */
export async function runWorkflow(workflowPath: string, inputs: string[]): Promise<string> {
  const args = inputs.flatMap((input) => ["-i", input]).concat(workflowPath);
  const { stdout, stderr } = await execFileAsync("automator", args, {
    maxBuffer: MAX_BUFFER,
    timeout: 120_000,
  });
  return `${stdout}${stderr}`.trim();
}

const CHOOSE_FILES_SCRIPT = `
set chosenFiles to choose file with prompt "Pick the input files for this Folder Action" with multiple selections allowed
set outputPath to ""
repeat with chosenFile in chosenFiles
  set outputPath to outputPath & POSIX path of chosenFile & linefeed
end repeat
return outputPath`;

/** Asks the user for input files. Returns an empty array when the dialog is cancelled. */
export async function chooseInputFiles(): Promise<string[]> {
  try {
    const { stdout } = await execFileAsync("osascript", ["-e", CHOOSE_FILES_SCRIPT], { timeout: 60_000 });
    return stdout
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
  } catch (error) {
    const err = error as NodeJS.ErrnoException & { stderr?: string };
    if (err.stderr?.includes("User canceled")) {
      return [];
    }
    throw error;
  }
}

export async function revealInFinder(target: string): Promise<void> {
  await execFileAsync("open", ["-R", target]);
}

/** Restarts the Folder Actions dispatcher LaunchAgent so it reloads the registry. */
export async function restartDispatcher(): Promise<void> {
  await execFileAsync("launchctl", ["kickstart", "-k", `gui/${process.getuid?.()}/com.apple.FolderActionsDispatcher`]);
}
