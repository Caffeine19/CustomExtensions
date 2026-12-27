import { Action, ActionPanel, Color, List } from "@raycast/api";
import { OpenOrSwitchSpaceWindowAction, OpenSpaceAction } from "./actions";
import { searchSpacesPreferences } from "./preferences";
import { getSpaceIcon } from "./space-icons";
import { Space } from "./types";
import { getSpaceTitle } from "./utils";

export function SpaceListItem(props: { space: Space }) {
  return (
    <List.Item
      icon={getSpaceIcon(props.space)}
      title={getSpaceTitle(props.space)}
      accessories={
        props.space.hasActiveWindow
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
          {searchSpacesPreferences.openInNewWindow ? (
            <>
              <OpenOrSwitchSpaceWindowAction space={props.space} />
              <OpenSpaceAction space={props.space} />
            </>
          ) : (
            <>
              <OpenSpaceAction space={props.space} />
              <OpenOrSwitchSpaceWindowAction space={props.space} />
            </>
          )}
          <ActionPanel.Section>
            <Action.CopyToClipboard
              title="Copy Space Title"
              content={getSpaceTitle(props.space)}
              shortcut={{ modifiers: ["cmd", "opt"], key: "c" }}
            />
          </ActionPanel.Section>
        </ActionPanel>
      }
    />
  );
}
