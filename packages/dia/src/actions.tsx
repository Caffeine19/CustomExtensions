import { Action, closeMainWindow, Icon } from "@raycast/api";
import { switchToProfileWindow } from "./dia";
import { Profile } from "./types";
import { showFailureToast } from "./utils";

export function OpenOrSwitchProfileWindowAction(props: { profile: Profile }) {
  async function handleAction() {
    try {
      await switchToProfileWindow(props.profile);
      closeMainWindow();
    } catch (e) {
      await showFailureToast(e, {
        title: "Failed opening or switching to Profile's window",
      });
    }
  }

  return (
    <Action
      icon={Icon.AppWindow}
      title={
        props.profile.hasActiveWindow
          ? "Switch to Profile's Window"
          : "Open Profile in New Window"
      }
      onAction={handleAction}
    />
  );
}
