import { Action, ActionPanel, Color, Icon, List } from "@raycast/api";
import { OpenOrSwitchProfileWindowAction } from "./actions";
import { Profile } from "./types";

export function ProfileListItem(props: { profile: Profile }) {
  return (
    <List.Item
      icon={Icon.Dot}
      title={props.profile.name}
      subtitle={props.profile.windowTitles.join(", ")}
      accessories={
        props.profile.hasActiveWindow
          ? [
              {
                tag: {
                  value: "Active",
                  color: Color.Blue,
                },
              },
            ]
          : []
      }
      actions={
        <ActionPanel>
          <OpenOrSwitchProfileWindowAction profile={props.profile} />
          <ActionPanel.Section>
            <Action.CopyToClipboard
              title="Copy Profile Name"
              content={props.profile.name}
              shortcut={{ modifiers: ["cmd", "opt"], key: "c" }}
            />
          </ActionPanel.Section>
        </ActionPanel>
      }
    />
  );
}
