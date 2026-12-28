export const SESSION_LABEL = "reopen.session";
export const RIGHT_CLICK_LABEL = "herdr.right-click";
export const RIGHT_CLICK_PROGRAM = "program";
export const COPY_INFO = "copy-info";
export const COPY_SCRIPT = [
  'if command -v pbcopy >/dev/null; then printf %s "$1" | pbcopy',
  'elif [ -n "$WAYLAND_DISPLAY" ] && command -v wl-copy >/dev/null; then printf %s "$1" | wl-copy >/dev/null 2>&1',
  'elif command -v xclip >/dev/null; then printf %s "$1" | xclip -selection clipboard >/dev/null 2>&1',
  'else echo "Install wl-clipboard or xclip" >&2; exit 1; fi',
].join("\n");
export const COPY_FAILED = "The clipboard tool failed";
export const SHELL = "sh";
export const SHELL_FLAGS = "-c";
export const ICON_DIR = "mods/workspace-chrome";
export const ICON_COPY = "mods/pane-menu/copy.svg";
export const OPEN_MOD = "mod.open";
export const EQUALIZE_MOD = "equalize-panes";
export const TAB_TARGET = "tab";
export const MACOS = "macos";
export const EQUALIZE_LABEL = "Equalize panes";
export const ICON_EQUALIZE = "mods/pane-menu/equalize.svg";
export const KEY_SEPARATOR = "-";
export const MAC_KEYS = { cmd: "⌘", secondary: "⌘", ctrl: "⌃", alt: "⌥", shift: "⇧" };
export const OTHER_KEYS = { cmd: "Super+", secondary: "Ctrl+", ctrl: "Ctrl+", alt: "Alt+", shift: "Shift+" };
