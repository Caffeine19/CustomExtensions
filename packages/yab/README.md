# Yab

Search and quickly navigate [Yab](https://yetanotherbrowser.com)'s spaces from Raycast.

## Commands

- **Search Spaces**: go to a space, switch to the window showing it, or open it in a new window. Make the space window action the primary one with the command's preference.

## Notes

- Spaces come from Yab's AppleScript dictionary and `~/Library/Application Support/Yab/spaces.json`; nothing is ever written.
- Space icons show their emoji, or Yab's symbol drawn from the matching Ionicons glyph (the set Arc's icon picker offers, `assets/space-icons/`, MIT — see `LICENSE-Ionicons.txt`) and tinted like the theme's text.
- The space list also works while Yab is closed — the spaces show as inactive.
- The first action that talks to Yab asks macOS to let Raycast control it (System Settings › Privacy & Security › Automation); switching to a space's window also needs Accessibility for its Window-menu click.
