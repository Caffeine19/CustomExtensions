# Dia

Search your [Dia](https://diabrowser.com) browser's profiles (spaces of tabs) and switch to their windows.

## Commands

- **Search Profiles** — List every Dia profile from Dia's profile switcher, see which windows are currently showing each profile, and switch to a profile's window (following it across macOS Spaces) or open the profile in a new window.

## How It Works

- **Profile list** is read from Dia's Window-menu profile switcher (via System Events), so names and order always match what Dia shows.
- **Window ↔ profile mapping** uses Dia's built-in AppleScript interface (`active profile of window` — a profile is "a space of tabs" in Dia's scripting dictionary).
- **Switching** clicks the window's own item in Dia's Window menu (Dock-like activation: macOS follows the window to its own Space, like the Arc extension does), falling back to Dia's `focus` command. When no window shows the profile, a new window is created first and then switched to the profile (clicking the profile in the switcher only ever switches the frontmost window, so creating the window first keeps existing windows untouched).

## Requirements

- Dia installed in `/Applications`.
- macOS **Accessibility** permission for Raycast (System Settings → Privacy & Security → Accessibility), needed to read and click Dia's menus.

Dia is cold-launched automatically when it is not running.
