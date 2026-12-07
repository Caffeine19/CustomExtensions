import { Color, Icon, Image } from "@raycast/api";
import { Space } from "./types";

/** Whitelist of Ionicons assets (SVGs under assets/space-icons/, kebab-case file names). */
const IONICONS_ASSETS = new Set([
  "airplane",
  "albums",
  "apps",
  "bandage",
  "barbell",
  "baseball",
  "basket",
  "bed",
  "bonfire",
  "book",
  "bookmark",
  "bulb",
  "calendar",
  "chatbubble-ellipses",
  "checkbox",
  "cloud",
  "cloud-outline",
  "code",
  "color-palette",
  "construct",
  "copy",
  "document",
  "egg",
  "ellipse",
  "file-tray-full",
  "flag",
  "flash",
  "folder",
  "gift",
  "grid",
  "heart",
  "layers",
  "leaf",
  "mail",
  "map",
  "medical",
  "moon",
  "musical-notes",
  "notifications",
  "paw",
  "people",
  "pizza",
  "planet",
  "receipt",
  "restaurant",
  "server",
  "shapes",
  "skull",
  "square",
  "star",
  "sunny",
  "terminal",
  "thumbs-up",
  "train",
  "triangle",
  "videocam",
]);

/**
 * Arc stores iconType.icon in camelCase (e.g. fileTrayFull) while asset files use kebab-case
 * (file-tray-full.svg), so convert before looking up the asset.
 */
function toKebabCase(name: string): string {
  return name.replace(/[A-Z]/g, (char) => `-${char.toLowerCase()}`);
}

/** Converts a space's native Arc icon (emoji or Ionicons glyph) into a Raycast list icon. */
export function getSpaceIcon(space: Space): Image.ImageLike {
  const icon = space.icon;

  // SecondaryText: the theme's "primary color, one step down" semantic color.
  const defaultIcon = {
    source: Icon.Layers,
    tintColor: Color.SecondaryText,
  };

  if (!icon) {
    return defaultIcon;
  }

  if ("emoji" in icon) {
    return { source: icon.emoji };
  }

  const asset = toKebabCase(icon.ionicon);

  /**
   * Tinted with the theme's secondary text color so icons sit a step below the
   * title and follow the active Raycast theme.
   */
  return IONICONS_ASSETS.has(asset)
    ? {
        source: `space-icons/${asset}.svg`,
        tintColor: Color.SecondaryText,
      }
    : defaultIcon;
}
