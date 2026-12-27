import { Action, ActionPanel, List } from "@raycast/api";
import { OpenSpaceAction, OpenSpaceInNewWindowAction } from "./actions";
import { searchSpacesPreferences } from "./preferences";
import { getSpaceIcon } from "./space-icons";
import { Space } from "./types";
import { getSpaceTitle } from "./utils";

export function SpaceListItem(props: { space: Space }) {
  return (
    <List.Item
      icon={getSpaceIcon(props.space)}
      title={getSpaceTitle(props.space)}
      actions={
        <ActionPanel>
          {searchSpacesPreferences.openInNewWindow ? (
            <>
              <OpenSpaceInNewWindowAction space={props.space} />
              <OpenSpaceAction space={props.space} />
            </>
          ) : (
            <>
              <OpenSpaceAction space={props.space} />
              <OpenSpaceInNewWindowAction space={props.space} />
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
