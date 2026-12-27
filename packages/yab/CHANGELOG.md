# Yab Changelog

## [Initial version] - {PR_MERGE_DATE}

- Search Yab's spaces and open one, or open it in a new window
- Make the space window action dynamic: "Switch to Space's Window" raises the window currently showing the space, "Open Space in New Window" opens one when no window shows the space
- Show a loading toast while a space action runs
- Read only window and space state (no per-tab enumeration), so the list and its actions respond immediately
- Show each space's icon: emojis as-is, Yab's 56 space symbols mapped to the matching Ionicons glyphs (`assets/space-icons/`, MIT)
- Tag spaces that have an active window
- "Get Spaces" and "Select Space" tools for Raycast AI
