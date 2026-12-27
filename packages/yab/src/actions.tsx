import { Action, closeMainWindow, Icon, showToast, Toast } from "@raycast/api";
import { Space } from "./types";
import { showFailureToast } from "./utils";
import { focusSpace, switchToSpaceWindow } from "./yab";

export function OpenSpaceAction(props: { space: Space }) {
  async function handleAction() {
    const toast = await showToast({
      style: Toast.Style.Animated,
      title: "Opening Space…",
    });
    try {
      await focusSpace(props.space.id);
      await toast.hide();
      closeMainWindow();
    } catch (e) {
      await toast.hide();
      await showFailureToast(e, { title: "Failed opening Space" });
    }
  }

  return (
    <Action icon={Icon.Sidebar} title="Open Space" onAction={handleAction} />
  );
}

export function OpenOrSwitchSpaceWindowAction(props: { space: Space }) {
  async function handleAction() {
    const toast = await showToast({
      style: Toast.Style.Animated,
      title: props.space.hasActiveWindow
        ? "Switching to Space's Window…"
        : "Opening Space in New Window…",
    });
    try {
      await switchToSpaceWindow(props.space);
      await toast.hide();
      closeMainWindow();
    } catch (e) {
      await toast.hide();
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
