import { List } from "@raycast/api";
import { useCachedPromise } from "@raycast/utils";
import { getProfiles } from "./dia";
import { ProfileListItem } from "./list";

function SearchProfiles() {
  const { data, isLoading } = useCachedPromise(getProfiles);

  return (
    <List isLoading={isLoading} searchBarPlaceholder="Search profiles...">
      {data?.map((profile) => (
        <ProfileListItem key={profile.name} profile={profile} />
      ))}
      {data?.length === 0 ? (
        <List.EmptyView
          title="No Profiles Found"
          description="Make sure Dia is running and Raycast has Accessibility permission (System Settings → Privacy & Security → Accessibility)."
        />
      ) : null}
    </List>
  );
}

export default function Command() {
  return <SearchProfiles />;
}
