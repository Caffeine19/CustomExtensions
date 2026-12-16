import { Action, ActionPanel, Color, Icon, List, Toast, open, showToast } from "@raycast/api";
import { showFailureToast, useCachedPromise } from "@raycast/utils";

import {
  FolderAction,
  ScriptAction,
  chooseInputFiles,
  listFolderActions,
  revealInFinder,
  runWorkflow,
  setFolderActionEnabled,
  setScriptEnabled,
} from "./lib/folderActions";

const FOLDER_ACTIONS_DIR = "~/Library/Workflows/Applications/Folder Actions";

export default function Command() {
  const { data, isLoading, error, revalidate } = useCachedPromise(listFolderActions);

  async function toggleScript(folder: FolderAction, script: ScriptAction, next: boolean) {
    try {
      await setScriptEnabled(folder.id, script.id, next);
      await showToast({
        style: Toast.Style.Success,
        title: next ? `${script.name} enabled` : `${script.name} disabled`,
      });
      await revalidate();
    } catch (err) {
      await showFailureToast(err, { title: "Failed to change the workflow" });
    }
  }

  async function toggleFolder(folder: FolderAction, next: boolean) {
    try {
      await setFolderActionEnabled(folder.id, next);
      await showToast({
        style: Toast.Style.Success,
        title: next ? `${folder.name} enabled` : `${folder.name} disabled`,
      });
      await revalidate();
    } catch (err) {
      await showFailureToast(err, { title: "Failed to change the Folder Action" });
    }
  }

  async function runOnFiles(script: ScriptAction) {
    if (!script.path) return;
    const inputs = await chooseInputFiles();
    if (inputs.length === 0) return;

    await showToast({ style: Toast.Style.Animated, title: `Running ${script.name}…` });
    try {
      const output = await runWorkflow(script.path, inputs);
      await showToast({
        style: Toast.Style.Success,
        title: "Workflow finished",
        message: output.trim().slice(0, 200) || "No output",
      });
    } catch (err) {
      await showFailureToast(err, { title: "Workflow failed" });
    }
  }

  const actions = (data?.folders ?? []).flatMap((folder) => folder.scripts.map((script) => ({ folder, script })));
  const unattached = data?.unattached ?? [];
  const isEmpty = !isLoading && actions.length === 0 && unattached.length === 0;

  if (error) {
    return (
      <List>
        <List.EmptyView
          icon={Icon.Warning}
          title="Failed to Read Folder Actions"
          description={String(error)}
          actions={
            <ActionPanel>
              <Action title="Retry" onAction={revalidate} />
            </ActionPanel>
          }
        />
      </List>
    );
  }

  if (isEmpty) {
    return (
      <List>
        <List.EmptyView
          icon={Icon.Folder}
          title="No Folder Actions Registered"
          description="No folder is watched and no workflow is installed. Attach one in Automator (right-click a folder → Services → Folder Actions Setup)."
          actions={
            <ActionPanel>
              <Action
                title="Open Folder Actions Directory"
                icon={Icon.Folder}
                onAction={() => open(FOLDER_ACTIONS_DIR)}
              />
              <Action title="Retry" icon={Icon.RotateClockwise} onAction={revalidate} />
            </ActionPanel>
          }
        />
      </List>
    );
  }

  return (
    <List isLoading={isLoading} searchBarPlaceholder="Search workflows…">
      {actions.length > 0 ? (
        <List.Section title="Actions">
          {actions.map(({ folder, script }) => (
            <ActionItem
              key={`${folder.id}-${script.id}`}
              folder={folder}
              script={script}
              masterEnabled={data?.folderActionsEnabled ?? false}
              onToggle={(next) => toggleScript(folder, script, next)}
              onEnableFolder={() => toggleFolder(folder, true)}
              onRun={() => runOnFiles(script)}
            />
          ))}
        </List.Section>
      ) : null}

      {unattached.length > 0 ? (
        <List.Section title="Not Attached to Any Folder">
          {unattached.map((workflow) => (
            <List.Item
              key={workflow.path}
              icon={{ source: Icon.Gear, tintColor: Color.SecondaryText }}
              title={workflow.name}
              accessories={[{ text: "Unused" }]}
              actions={
                <ActionPanel>
                  <Action
                    title="Open in Automator"
                    icon={Icon.Window}
                    onAction={() => open(workflow.path, "Automator")}
                  />
                  <Action title="Reveal in Finder" icon={Icon.Finder} onAction={() => revealInFinder(workflow.path)} />
                  <Action.CopyToClipboard title="Copy Path" content={workflow.path} />
                </ActionPanel>
              }
            />
          ))}
        </List.Section>
      ) : null}
    </List>
  );
}

function ActionItem({
  folder,
  script,
  masterEnabled,
  onToggle,
  onEnableFolder,
  onRun,
}: {
  folder: FolderAction;
  script: ScriptAction;
  masterEnabled: boolean;
  onToggle: (next: boolean) => void;
  onEnableFolder: () => void;
  onRun: () => void;
}) {
  const active = masterEnabled && folder.enabled && script.enabled;
  const status = active ? "Enabled" : !folder.enabled ? "Folder disabled" : "Disabled";
  const runnable = active && Boolean(script.path);

  return (
    <List.Item
      icon={{ source: Icon.Gear, tintColor: active ? Color.Green : Color.SecondaryText }}
      title={script.name}
      subtitle={folder.path ?? folder.name}
      accessories={[
        {
          tag: { value: status, color: active ? Color.Green : Color.SecondaryText },
          icon: {
            source: active ? Icon.CheckCircle : Icon.XMarkCircle,
            tintColor: active ? Color.Green : Color.SecondaryText,
          },
        },
      ]}
      actions={
        <ActionPanel>
          <ActionPanel.Section>
            <Action
              title={script.enabled ? "Disable Action" : "Enable Action"}
              icon={script.enabled ? Icon.EyeDisabled : Icon.Eye}
              onAction={() => onToggle(!script.enabled)}
            />
            {!folder.enabled ? <Action title="Enable Folder" icon={Icon.Eye} onAction={onEnableFolder} /> : null}
            {runnable ? (
              <Action
                title="Run on Files…"
                icon={Icon.Play}
                shortcut={{ modifiers: ["cmd"], key: "r" }}
                onAction={onRun}
              />
            ) : null}
          </ActionPanel.Section>
          <ActionPanel.Section>
            {script.path ? (
              <Action title="Open in Automator" icon={Icon.Window} onAction={() => open(script.path!, "Automator")} />
            ) : null}
            {script.path ? (
              <Action title="Reveal in Finder" icon={Icon.Finder} onAction={() => revealInFinder(script.path!)} />
            ) : null}
            {folder.path ? <Action title="Open Folder" icon={Icon.Folder} onAction={() => open(folder.path!)} /> : null}
          </ActionPanel.Section>
          <ActionPanel.Section>
            <Action.CopyToClipboard
              title="Copy Status"
              content={summarize(folder, script, active)}
              shortcut={{ modifiers: ["cmd", "shift"], key: "c" }}
            />
            {script.path ? <Action.CopyToClipboard title="Copy Workflow Path" content={script.path} /> : null}
            {folder.path ? <Action.CopyToClipboard title="Copy Folder Path" content={folder.path} /> : null}
          </ActionPanel.Section>
        </ActionPanel>
      }
    />
  );
}

function summarize(folder: FolderAction, script: ScriptAction, active: boolean): string {
  const lines = [
    `workflow: ${script.name}`,
    `workflow path: ${script.path ?? "unknown"}`,
    `workflow enabled: ${script.enabled ? "yes" : "no"}`,
    `folder: ${folder.name}`,
    `folder path: ${folder.path ?? "unknown"}`,
    `folder action enabled: ${folder.enabled ? "yes" : "no"}`,
    `active: ${active ? "yes" : "no"}`,
  ];
  return lines.join("\n");
}
