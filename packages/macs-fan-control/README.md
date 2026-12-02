# Macs Fan Control

Switch [Macs Fan Control](https://crystalidea.com/macs-fan-control) fan presets from Raycast.

## Commands

- **Switch Fan Preset** — apply a fan preset: Automatic, Full Blast, or a custom preset saved in the app

## How preset switching works

Macs Fan Control has no CLI, AppleScript, or URL-scheme interface, so switching uses the community workaround (see [crystalidea/macs-fan-control#341](https://github.com/crystalidea/macs-fan-control/issues/341)):

1. Quit Macs Fan Control
2. Write the preset to the `ActivePreset` preference (`com.crystalidea.macsfancontrol`)
3. Relaunch the app minimized in the menu bar (`/minimized`)

The app only reads the preset at startup, so every switch restarts it.

## Preset format

`ActivePreset` values are `Predefined:0` (Automatic), `Predefined:1` (Full Blast), `Custom:<index>` (a saved preset, referenced by its index into the `CustomPresets` preference), or `Unsaved:<base64>` (an unsaved profile carried inline). The base64 payload — and each `CustomPresets` entry — is a profile string `<name>|<fan spec>|…`, one fan spec per fan, `1,<rpm>` for fixed RPM or `2,<sensor>,<min>,<max>` for sensor-based control. Saving presets inside the app requires Macs Fan Control PRO.

## Notes

- The app is relaunched through LaunchServices (bundle id `com.crystalidea.macsfancontrol`), so any install location works
- macOS only
