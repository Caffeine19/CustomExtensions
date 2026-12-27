/** A Dia profile (a space of tabs), as listed in Dia's Window-menu profile switcher. */
export type Profile = {
  /** The profile name shown in Dia's profile switcher. */
  name: string;
  /** One-based position in the profile switcher, matching AppleScript's `index of profile`. */
  index: number;
  /** True when the frontmost Dia window currently shows this profile. */
  isActive: boolean;
  /** True when some visible or minimized Dia window currently shows this profile. */
  hasActiveWindow: boolean;
  /** Titles of the Dia windows currently showing this profile. */
  windowTitles: string[];
};

/** A real Dia window and the profile it currently shows. */
export type ProfileWindow = {
  /** Dia's `name of window` (the tab title, without the "<profile>: " prefix the menus use). */
  title: string;
  profileName: string;
  /** One-based position of the profile in Dia's profile switcher. */
  profileIndex: number;
};

/** Dia's Window menu, reduced to what switching needs. */
export type WindowMenu = {
  /** Profile names in switcher order (menu order). */
  profileNames: string[];
  /** Labels of the Window-menu items that represent windows ("<profile>: <title>"). */
  windowLabels: string[];
};
