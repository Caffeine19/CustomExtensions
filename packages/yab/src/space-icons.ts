import { Color, Icon, Image } from "@raycast/api";
import { isSymbol } from "./data";
import { Space } from "./types";

/**
 * Yab's space symbols (SF Symbol names from its picker) to the Ionicons assets
 * under assets/space-icons/ — the glyphs Arc's picker offers, as Yab's own
 * SpaceIconArt catalog names them. The Central drawings Yab also uses are
 * licensed for Yab only, so each of those maps to its Arc twin instead.
 */
const SYMBOL_ASSETS: Record<string, string> = {
  "star.fill": "star",
  "bookmark.fill": "bookmark",
  "heart.fill": "heart",
  "flag.fill": "flag",
  "bolt.fill": "flash",
  "triangle.fill": "triangle",
  asterisk: "medical",
  "bell.fill": "notifications",
  "lightbulb.fill": "bulb",
  "square.on.circle.fill": "shapes",
  "square.grid.2x2.fill": "grid",
  "circle.grid.3x3.fill": "apps",
  "square.3.layers.3d": "layers",
  "cylinder.fill": "server",
  "rectangle.stack.fill": "albums",
  "square.fill.on.square.fill": "copy",
  "folder.fill": "folder",
  "tray.fill": "file-tray-full",
  calendar: "calendar",
  "envelope.fill": "mail",
  "checkmark.square.fill": "checkbox",
  "doc.fill": "document",
  "book.fill": "book",
  "ellipsis.bubble.fill": "chatbubble-ellipses",
  "person.2.fill": "people",
  "apple.terminal.fill": "terminal",
  "wrench.and.screwdriver.fill": "construct",
  "square.fill": "square",
  "oval.portrait.fill": "egg",
  "circle.fill": "ellipse",
  "moon.fill": "moon",
  "sun.max.fill": "sunny",
  "globe.americas.fill": "planet",
  "leaf.fill": "leaf",
  "cloud.fill": "cloud",
  "pawprint.fill": "paw",
  "basket.fill": "basket",
  "gift.fill": "gift",
  "bed.double.fill": "bed",
  "fork.knife": "restaurant",
  "dumbbell.fill": "barbell",
  airplane: "airplane",
  "music.note": "musical-notes",
  "paintpalette.fill": "color-palette",
  "video.fill": "videocam",
  "bandage.fill": "bandage",
  "chevron.left.forwardslash.chevron.right": "code",
  "baseball.fill": "baseball",
  cloud: "cloud-outline",
  "map.fill": "map",
  "flame.fill": "bonfire",
  "cup.and.saucer.fill": "pizza",
  "theatermasks.fill": "skull",
  "scroll.fill": "receipt",
  "hand.thumbsup.fill": "thumbs-up",
  "tram.fill": "train",
};

/** Converts a space's native Yab icon (emoji or symbol) into a Raycast list icon. */
export function getSpaceIcon(space: Space): Image.ImageLike {
  const icon = space.icon;

  // SecondaryText: the theme's "primary color, one step down" semantic color,
  // as Yab inks its template symbols "as the menu's words are".
  const defaultIcon = {
    source: Icon.CircleFilled,
    tintColor: Color.SecondaryText,
  };

  if (!icon) {
    return defaultIcon;
  }

  if (!isSymbol(icon)) {
    return { source: icon };
  }

  const asset = SYMBOL_ASSETS[icon];

  return asset
    ? {
        source: `space-icons/${asset}.svg`,
        tintColor: Color.SecondaryText,
      }
    : defaultIcon;
}
