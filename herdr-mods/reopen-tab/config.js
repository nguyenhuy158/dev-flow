export const HC = "hc";
export const HC_ARGS = ["ls", "--all", "--json"];
export const SHELL = "sh";
export const SHELL_FLAGS = "-c";
export const CLAUDE_APP = "claude-code";
export const TRANSCRIPT_TEST = 'ls "$HOME"/.claude/projects/*/"$1".jsonl >/dev/null 2>&1';
export const APP_LABEL = "reopen.app";
export const SESSION_LABEL = "reopen.session";
export const SHORT_ID = 8;
export const APPS = {
  "claude-code": { label: "claude", icon: "icons/claude.svg", resume: (id) => ["claude", "--resume", id] },
  codex: { label: "codex", icon: "icons/codex.svg", resume: (id) => ["codex", "resume", id] },
  omp: { label: "omp", icon: "icons/omp.svg", tint: true, resume: (id) => ["omp", `--resume=${id}`] },
};
export const MAX_INSPECTED = 40;
export const ADDRESS_NUMBER = /\d+$/;
export const FINISHED = "finished";
export const TAB_LABEL = "herdr.tab";
export const SPACE_LABEL = "herdr.space";
export const SECOND_MS = 1000;
export const WHERE_LABEL = "where";
export const WHERE_SEPARATOR = " / ";
export const REMOTE_MARK = "/";
export const MAX_ROWS = 15;
export const MAX_HISTORY = 100;
export const MAX_REOPENED = 200;
export const HISTORY_KEY = "history";
export const REOPENED_KEY = "reopened";
export const HEADER_CHILDREN = 3;
export const SEARCH_KEY = "/";
export const SEARCH_PLACEHOLDER = "Search name, space, folder, agent…";
export const REFOCUS_MS = 600;
export const PANEL_ID = "panel";
export const PANEL_STACK = "panel-body";
export const PANEL_CHILD = "reopen";
export const VISIBILITY_TICK_MS = 500;
export const KEY_ESCAPE = "escape";
export const KEY_ENTER = "enter";
export const KEY_OPEN_VI = "l";
export const KEY_QUIT_VI = "q";
export const MINUTE_MS = 60_000;
export const HOUR_MS = 60 * MINUTE_MS;
export const DAY_MS = 24 * HOUR_MS;
export const AGENTS = [
  { label: "claude", icon: "icons/claude.svg", argv: ["claude", "--resume"] },
  { label: "codex", icon: "icons/codex.svg", argv: ["codex", "resume"] },
  { label: "omp", icon: "icons/omp.svg", tint: true, argv: ["omp", "--resume"] },
];

export const NO_AGENT_ICON = "icons/shell.svg";
export const ROW_ICON_SIZE = 16;
export const CHIP_ICON_SIZE = 14;
export const CHIP_SIZE = 24;
export const PICKER_TOOLTIP = "Open in";

export const LOADING_LABEL = "Loading…";
export const TITLE = "Reopen closed tab";
export const KEY_HINT = "j k select · gg G ends · ^d ^u page · / search · Enter resume · 1 2 3 picker · q close";
