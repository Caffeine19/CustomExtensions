import { Action, closeMainWindow, Icon } from "@raycast/api";
import { Space } from "./types";
import { showFailureToast } from "./utils";
import { focusSpace, switchToSpaceWindow } from "./yab";

export function OpenSpaceAction(props: { space: Space }) {
  async function handleAction() {
    try {
      await focusSpace(props.space.id);
      closeMainWindow();
    } catch (e) {
      await showFailureToast(e, { title: "Failed opening Space" });
    }
  }

  return (
    <Action icon={Icon.Sidebar} title="Open Space" onAction={handleAction} />
  );
}

export function OpenOrSwitchSpaceWindowAction(props: { space: Space }) {
  async function handleAction() {
    try {
      await switchToSpaceWindow(props.space);
      closeMainWindow();
    } catch (e) {
      await showFailureToast(e, {
        title: "Failed opening or switching to Space's window",
      });
    }
  }

  return (
    <Action
      icon={Icon.AppWindow}
      title={
        props.space.hasActiveWindow
          ? "Switch to Space's Window"
          : "Open Space in New Window"
      }
      onAction={handleAction}
    />
  );
}
