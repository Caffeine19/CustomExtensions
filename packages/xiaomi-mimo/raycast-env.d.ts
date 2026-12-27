/// <reference types="@raycast/api">

/* 🚧 🚧 🚧
 * This file is auto-generated from the extension's manifest.
 * Do not modify manually. Instead, update the `package.json` file.
 * 🚧 🚧 🚧 */

/* eslint-disable @typescript-eslint/no-empty-object-type */

type ExtensionPreferences = {
  /** Token Plan API Key - The dedicated Token Plan API key (starts with tp-) from the MiMo console Token Plan page. When set, usage is fetched from the official Token Plan API and no cookie is needed. */
  apiKey?: string;
  /** Token Plan Base URL - The dedicated Base URL shown next to the API key on the MiMo console Token Plan page, e.g. https://token-plan-cn.xiaomimimo.com (China) or https://token-plan-sgp.xiaomimimo.com (Singapore). Only used together with the API key. */
  apiBaseUrl?: string;
  /** Cookie - Fallback when no API key is set: your MiMo console cookie from mimo.mi.com. Copy it from the browser DevTools (Network tab → any API request → Cookie header). */
  cookie?: string;
};

/** Preferences accessible in all the extension's commands */
declare type Preferences = ExtensionPreferences;

declare namespace Preferences {
  /** Preferences accessible in the `view-mimo-usage` command */
  export type ViewMimoUsage = ExtensionPreferences & {};
  /** Preferences accessible in the `mimo-usage-menubar` command */
  export type MimoUsageMenubar = ExtensionPreferences & {};
  /** Preferences accessible in the `update-cookie` command */
  export type UpdateCookie = ExtensionPreferences & {};
}

declare namespace Arguments {
  /** Arguments passed to the `view-mimo-usage` command */
  export type ViewMimoUsage = {};
  /** Arguments passed to the `mimo-usage-menubar` command */
  export type MimoUsageMenubar = {};
  /** Arguments passed to the `update-cookie` command */
  export type UpdateCookie = {};
}
