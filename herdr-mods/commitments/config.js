import { appHome } from "herdr";

export const CACHE_ID = "commitments";
export const COMMAND = ["python3", `${appHome()}/mods/commitments/commitments.py`];
export const BOARD_TITLE = "Commitments";
export const EMPTY = "Không có";
export const LOADING = "Đang đọc cam kết…";
export const TICK_MS = 15000;
export const SCRIPT_TIMEOUT_MS = 60000;
export const ACTION_TIMEOUT_MS = 30000;
export const NOTICE_TIMEOUT_MS = 6000;
export const SHELL = "zsh";
export const SHELL_FLAGS = "-lc";
export const KIND_SHELL = "shell";
export const CONFIRM_SUFFIX = "?";
export const NOT_UPDATED = "–";
export const REFRESHING = "…";
export const COUNT_LABEL = "cam kết";
export const COLUMN_WIDTH = 300;
const ICON_OVERDUE = "mods/status-plus/circle-alert.svg";
const ICON_MISMATCH = "mods/status-plus/triangle-alert.svg";
const ICON_DUE_SOON = "mods/status-plus/clock.svg";
const ICON_OPEN_ITEMS = "mods/status-plus/list-todo.svg";
const ICON_DONE = "mods/workspace-chrome/circle-check.svg";
export const ICON_COUNT = "mods/status-plus/list-todo.svg";
export const ICON_AGE = "mods/workspace-chrome/clock.svg";
export const ICON_REFRESH = "mods/status-plus/refresh-cw.svg";
export const GROUPS = [
  { id: "overdue", label: "Quá hạn", states: ["overdue"], tone: "bad", alert: true, icon: ICON_OVERDUE },
  { id: "mismatch", label: "Lệch Plane", states: ["mismatch"], tone: "warn", alert: true, icon: ICON_MISMATCH },
  { id: "due_soon", label: "Sắp tới hạn", states: ["due_soon"], tone: "warn", alert: true, icon: ICON_DUE_SOON },
  { id: "open", label: "Đang theo", states: ["open"], tone: "run", alert: false, icon: ICON_OPEN_ITEMS },
  { id: "done", label: "Đã xong", states: ["done"], tone: "ok", alert: false, icon: ICON_DONE },
];
export const STATE_ICONS = {
  overdue: ICON_OVERDUE,
  mismatch: ICON_MISMATCH,
  due_soon: ICON_DUE_SOON,
  open: ICON_OPEN_ITEMS,
  done: ICON_DONE,
};
export const STATE_LABELS = { overdue: "quá hạn", mismatch: "lệch Plane", due_soon: "sắp tới hạn", open: "đang theo", done: "đã xong" };
export const ACTION_ICONS = {
  "Open Plane": "mods/status-plus/external-link.svg",
  "Open thread": "mods/status-plus/message-square.svg",
  Drop: "mods/status-plus/trash-2.svg",
};
export const ICON_SIZE = 13;
export const DOT_SIZE = 8;
