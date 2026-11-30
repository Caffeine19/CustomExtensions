import { useState } from "react";

import { Action, ActionPanel, Color, Icon, List, Toast, open, showToast } from "@raycast/api";
import { showFailureToast, useCachedPromise } from "@raycast/utils";

import {
  FolderAction,
  chooseInputFiles,
  listFolderActions,
  revealInFinder,
  restartDispatcher,
  runWorkflow,
  setAllFolderActionsEnabled,
  setFolderActionEnabled,
} from "./lib/folderActions";

const FOLDER_ACTIONS_DIR = "~/Library/Workflows/Applications/Folder Actions";

export default function Command() {
  const [showingDetail, setShowingDetail] = useState(false);
  const { data, isLoading, error, revalidate } = useCachedPromise(listFolderActions);

  async function toggleMaster(next: boolean) {
    try {
      await setAllFolderActionsEnabled(next);
      await showToast({
        style: Toast.Style.Success,
        title: next ? "Folder Actions enabled" : "Folder Actions disabled",
      });
      await revalidate();
    } catch (err) {
      await showFailureToast(err, { title: "Failed to change the master switch" });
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

  async function runOnFiles(folder: FolderAction) {
    const inputs = await chooseInputFiles();
    if (inputs.length === 0) return;

    await showToast({ style: Toast.Style.Animated, title: `Running ${folder.scripts.length} workflow(s)…` });
    try {
      let output = "";
      for (const script of folder.scripts) {
        if (!script.path) continue;
        output += `${await runWorkflow(script.path, inputs)}\n`;
      }
      await showToast({
        style: Toast.Style.Success,
        title: "Workflow finished",
        message: output.trim().slice(0, 200) || "No output",
      });
    } catch (err) {
      await showFailureToast(err, { title: "Workflow failed" });
    }
  }

  async function restart() {
    try {
      await restartDispatcher();
      await showToast({ style: Toast.Style.Success, title: "Dispatcher restarted" });
      await revalidate();
    } catch (err) {
      await showFailureToast(err, { title: "Failed to restart the dispatcher" });
    }
  }

  const folderActions = data?.folders ?? [];
  const watchedFolders = folderActions.filter((folder) => folder.scripts.length > 0);
  const foldersWithoutWorkflows = folderActions.filter((folder) => folder.scripts.length === 0);
  const unattached = data?.unattached ?? [];
  const isEmpty = !isLoading && watchedFolders.length === 0 && unattached.length === 0;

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
    <List isLoading={isLoading} isShowingDetail={showingDetail} searchBarPlaceholder="Search folders and workflows…">
      {data ? (
        <List.Section title="Overall">
          <List.Item
            icon={{ source: Icon.Power, tintColor: data.folderActionsEnabled ? Color.Green : Color.SecondaryText }}
            title="Master Switch"
            subtitle={data.folderActionsEnabled ? "Folder Actions are enabled" : "Folder Actions are globally disabled"}
            accessories={[{ text: data.folderActionsEnabled ? "Enabled" : "Disabled" }]}
            actions={
              <ActionPanel>
                <Action
                  title={data.folderActionsEnabled ? "Disable All Folder Actions" : "Enable All Folder Actions"}
                  icon={data.folderActionsEnabled ? Icon.EyeDisabled : Icon.Eye}
                  onAction={() => toggleMaster(!data.folderActionsEnabled)}
                />
              </ActionPanel>
            }
          />
          <List.Item
            icon={{ source: Icon.Window, tintColor: data.dispatcherRunning ? Color.Green : Color.SecondaryText }}
            title="FolderActionsDispatcher"
            subtitle={data.dispatcherRunning ? "Running" : "Not running"}
            accessories={[{ text: data.dispatcherRunning ? "Running" : "Stopped" }]}
            actions={
              <ActionPanel>
                <Action title="Restart Dispatcher" icon={Icon.RotateClockwise} onAction={restart} />
                <Action
                  title={showingDetail ? "Hide Details" : "Show Details"}
                  icon={Icon.Eye}
                  onAction={() => setShowingDetail((value) => !value)}
                />
              </ActionPanel>
            }
          />
        </List.Section>
      ) : null}

      <List.Section title="Watched Folders">
        {watchedFolders.map((folder) => (
          <FolderItem
            key={folder.id}
            folder={folder}
            masterEnabled={data?.folderActionsEnabled ?? false}
            showingDetail={showingDetail}
            onToggleDetail={() => setShowingDetail((value) => !value)}
            onToggle={(next) => toggleFolder(folder, next)}
            onRun={() => runOnFiles(folder)}
          />
        ))}
      </List.Section>

      {foldersWithoutWorkflows.length > 0 ? (
        <List.Section title="Watched Folders Without Workflows">
          {foldersWithoutWorkflows.map((folder) => (
            <FolderItem
              key={folder.id}
              folder={folder}
              masterEnabled={data?.folderActionsEnabled ?? false}
              showingDetail={showingDetail}
              onToggleDetail={() => setShowingDetail((value) => !value)}
              onToggle={(next) => toggleFolder(folder, next)}
              onRun={() => runOnFiles(folder)}
            />
          ))}
        </List.Section>
      ) : null}

      {unattached.length > 0 ? (
        <List.Section title="Not Attached to Any Folder">
          {unattached.map((workflow) => (
            <List.Item
              key={workflow.path}
              icon={Icon.Gear}
              title={workflow.name}
              subtitle={workflow.path}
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

function FolderItem({
  folder,
  masterEnabled,
  showingDetail,
  onToggleDetail,
  onToggle,
  onRun,
}: {
  folder: FolderAction;
  masterEnabled: boolean;
  showingDetail: boolean;
  onToggleDetail: () => void;
  onToggle: (next: boolean) => void;
  onRun: () => void;
}) {
  const workflowNames = folder.scripts.map((script) => script.name).join(", ");
  const active = masterEnabled && folder.enabled;
  const runnable = active && folder.scripts.some((script) => script.path);

  return (
    <List.Item
      icon={{ source: Icon.Folder, tintColor: active ? Color.Green : Color.SecondaryText }}
      title={folder.name}
      subtitle={folder.path ?? "Path unavailable"}
      accessories={[
        { text: workflowNames || "No workflow" },
        {
          tag: {
            value: !masterEnabled ? "Master off" : folder.enabled ? "Enabled" : "Disabled",
            color: active ? Color.Green : Color.SecondaryText,
          },
          icon: active ? Icon.CheckCircle : Icon.XMarkCircle,
        },
      ]}
      detail={
        <List.Item.Detail
          markdown={[
            `## ${folder.name}`,
            "",
            folder.path ? `\`${folder.path}\`` : "_Path unavailable_",
            "",
            folder.scripts.length > 0 ? `**${folder.scripts.length} workflow(s)**` : "_No workflow attached_",
            "",
            ...folder.scripts.map((script) => `- ${script.name} — ${script.enabled ? "enabled" : "disabled"}`),
            "",
            `Master switch: **${masterEnabled ? "on" : "off"}**`,
          ].join("\n")}
        />
      }
      actions={
        <ActionPanel>
          <ActionPanel.Section>
            <Action
              title={folder.enabled ? "Disable Folder Action" : "Enable Folder Action"}
              icon={folder.enabled ? Icon.EyeDisabled : Icon.Eye}
              onAction={() => onToggle(!folder.enabled)}
            />
            {runnable ? (
              <Action
                title="Run on Files…"
                icon={Icon.Play}
                shortcut={{ modifiers: ["cmd"], key: "r" }}
                onAction={onRun}
              />
            ) : null}
            <Action
              title={showingDetail ? "Hide Details" : "Show Details"}
              icon={Icon.Eye}
              shortcut={{ modifiers: ["cmd"], key: "d" }}
              onAction={onToggleDetail}
            />
          </ActionPanel.Section>
          <ActionPanel.Section>
            {folder.path ? <Action title="Open Folder" icon={Icon.Finder} onAction={() => open(folder.path!)} /> : null}
            {folder.scripts.some((script) => script.path) ? (
              <Action
                title="Open Workflows in Automator"
                icon={Icon.Window}
                onAction={() => folder.scripts.forEach((script) => script.path && open(script.path, "Automator"))}
              />
            ) : null}
            {folder.scripts.some((script) => script.path) ? (
              <Action
                title="Reveal Workflows in Finder"
                icon={Icon.Finder}
                onAction={() => {
                  const first = folder.scripts.find((script) => script.path);
                  if (first?.path) revealInFinder(first.path);
                }}
              />
            ) : null}
          </ActionPanel.Section>
          <ActionPanel.Section>
            <Action.CopyToClipboard
              title="Copy Status"
              content={summarize(folder, masterEnabled)}
              shortcut={{ modifiers: ["cmd", "shift"], key: "c" }}
            />
            {folder.path ? <Action.CopyToClipboard title="Copy Folder Path" content={folder.path} /> : null}
          </ActionPanel.Section>
        </ActionPanel>
      }
    />
  );
}

function summarize(folder: FolderAction, masterEnabled: boolean): string {
  const lines = [
    `folder: ${folder.name}`,
    `path: ${folder.path ?? "unknown"}`,
    `master switch: ${masterEnabled ? "on" : "off"}`,
    `folder action: ${folder.enabled ? "enabled" : "disabled"}`,
    ...folder.scripts.map((script) => `workflow: ${script.name} (${script.enabled ? "enabled" : "disabled"})`),
  ];
  return lines.join("\n");
}
