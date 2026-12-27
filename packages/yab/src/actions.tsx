import { Action, closeMainWindow, Icon } from "@raycast/api";
import { Space } from "./types";
import { showFailureToast } from "./utils";
import { focusSpace, newWindow } from "./yab";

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

export function OpenSpaceInNewWindowAction(props: { space: Space }) {
  async function handleAction() {
    try {
      await newWindow({ spaceId: props.space.id });
      closeMainWindow();
    } catch (e) {
      await showFailureToast(e, {
        title: "Failed opening Space in new window",
      });
    }
  }

  return (
    <Action
      icon={Icon.AppWindow}
      title="Open Space in New Window"
      onAction={handleAction}
    />
  );
}
