export const HC = "hc";
export const ENV = "env";
export const SENDER_ENV = "HC_TERMINAL_ID";
export const SPACE_LABEL = "herdr.space";
export const TAB_LABEL = "herdr.tab";
export const APP_LABEL = "reopen.app";
export const SESSION_LABEL = "reopen.session";
export const NEW_TAB_PREFIX = "tb";
export const NEW_TAB_ID_BYTES = 16;
export const READY_POLL_MS = 1000;
export const READY_TIMEOUT_MS = 120000;
export const READY_STATUSES = ["idle", "done"];
export const STATUS_WORKING = "working";
export const REFOCUS_MS = 600;
export const KEY_CLOSE = "q";
export const KEY_ESCAPE = "escape";
export const KEY_ENTER = "enter";
export const KEY_DOWN = "j";
export const KEY_UP = "k";
export const KEY_ARROW_DOWN = "down";
export const KEY_ARROW_UP = "up";
export const TITLE = "Move pane";
export const HINT = "j k select · Enter or 1-9 move · q close. Resumes the agent there, closes this pane once it is up";
export const NO_PANE = "Focus a terminal pane first";
export const REMOTE_PANE = "Panes on another machine cannot move yet";
export const NO_AGENT = "Only Claude, Codex or omp panes with a session can move (needs the reopen.session label)";
export const BUSY_AGENT = "Agent is working; move it when it is idle";
export const NEW_TAB_HERE = "New tab in this space";
export const NEW_TAB_IN = (space) => `New tab in ${space}`;
export const SPLIT_INTO = (space, tab) => `Into ${space} / ${tab}`;
export const AGENT_BINARIES = {
  "claude-code": { bin: "claude", resumeFlag: ["--resume"], resumeWords: ["--resume", "-r", "--continue", "-c"] },
  codex: { bin: "codex", resumeFlag: ["resume"], resumeWords: ["resume"] },
  omp: { bin: "omp", resumeFlag: ["--resume"], resumeWords: ["--resume", "-r"] },
};
