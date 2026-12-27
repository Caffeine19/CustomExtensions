/// <reference types="@raycast/api">

/* 🚧 🚧 🚧
 * This file is auto-generated from the extension's manifest.
 * Do not modify manually. Instead, update the `package.json` file.
 * 🚧 🚧 🚧 */

/* eslint-disable @typescript-eslint/ban-types */

type ExtensionPreferences = {};

/** Preferences accessible in all the extension's commands */
declare type Preferences = ExtensionPreferences;

declare namespace Preferences {
  /** Preferences accessible in the `search-spaces` command */
  export type SearchSpaces = ExtensionPreferences & {
    /** Open in New Window - Make the space window action ('Switch to Space's Window' or 'Open Space in New Window') the primary action instead of 'Open Space' */
    openInNewWindow: boolean;
  };
}

declare namespace Arguments {
  /** Arguments passed to the `search-spaces` command */
  export type SearchSpaces = {};
}
