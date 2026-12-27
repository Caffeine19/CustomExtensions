export type Space = {
  /** The space UUID, identical to AppleScript's `id of space`. */
  id: string;
  title: string;
  /** True when the front window is showing this space (its `active space`). */
  isActive: boolean;
  /** The space's emoji, or an SF Symbol name like "star.fill". */
  icon?: string;
  /** The space's color in the light look, as hex without '#': "00C4F7". */
  color?: string;
};

export type TabLocation = "topApp" | "pinned" | "unpinned";

export type Tab = {
  id: string;
  title: string;
  url: string;
  location: TabLocation;
  spaceId: string;
};

export type WindowState = {
  spaces: Space[];
  tabs: Tab[];
};
