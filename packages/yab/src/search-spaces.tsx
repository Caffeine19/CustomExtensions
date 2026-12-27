import { List } from "@raycast/api";
import { useCachedPromise } from "@raycast/utils";
import { SpaceListItem } from "./list";
import { getSpaces } from "./yab";

export default function Command() {
  const { data, isLoading } = useCachedPromise(getSpaces);

  return (
    <List isLoading={isLoading}>
      {data?.map((space) => (
        <SpaceListItem key={space.id} space={space} />
      ))}
    </List>
  );
}
