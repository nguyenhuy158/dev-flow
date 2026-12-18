export const MARK_REFRESH_MS = 60000;
export const MARK_FIRST_DELAY_MS = 3000;
export const MERGED_TTL_MS = 600000;
export const DEFAULT_BRANCHES = new Set(["main", "master"]);
export const DETACHED_LABEL = "(detached)";
export const EMPTY_LIST_JSON = "[]";
export const ICON_MERGED = "mods/workspace-chrome/circle-check.svg";
export const MARK_ICON_SIZE = 12;
export const DIRTY_DOT_SIZE = 6;
export const RAIL_CELL = 32;
// A space's name and its git tail never shrink below this, so a short one ("api")
// stays readable instead of turning into an ellipsis next to a long branch.
export const SIDE_MIN = 48;
// Changes made outside Herdr (an editor's save, a commit in another app): looked
// for this often, in repos the list shows, while the window is in front.
export const FALLBACK = 60000;
// Places looked at together (two git runs each). All at once, a few hundred spaces
// run out of the app's open files (256 when started from the Dock on macOS) or
// past a machine core's 16 running execs, and those spaces wait for FALLBACK.
export const AT_ONCE = 6;
// What a stored color name looks like on an avatar (the same in every mod
// that draws space avatars): one strong color per hue, light and dark alike.
export const MARK = { ansi6: "#22a99a", ansi3: "#e3814f", ansi4: "#5b8def", ansi5: "#8b7cf6", ansi2: "#3fae6a", ansi1: "#d9649a" };
// Keep the whole leading emoji in the avatar (same rule in spaces and picker).
// Newer pictographs such as 🖥 may be drawn as emoji without VS16. A trailing
// selector, modifier or joiner can signal that we matched only part of a glyph.
export const EMOJI = /^(?:[#*0-9]\uFE0F?\u20E3|\p{Regional_Indicator}{2}|(?:\p{Emoji_Presentation}|(?=[\u{1F000}-\u{1FFFF}])\p{Extended_Pictographic}|\p{Extended_Pictographic}(?=\uFE0F)|\p{Emoji_Modifier_Base}(?=\p{Emoji_Modifier}))\uFE0F?[\p{Emoji_Modifier}\u{E0020}-\u{E007F}]*(?:\u200D\p{Extended_Pictographic}\uFE0F?\p{Emoji_Modifier}?)*)(?![\p{Grapheme_Extend}\p{Emoji_Modifier}\u200D])/u;

export const NEW_REMOTE_SPACE_LABEL = "New space there";
export const LOGIN_LABEL = "needs a login: run";
export const TITLE = "Spaces";
export const COLOR_SPACE_MARKS = "color";
