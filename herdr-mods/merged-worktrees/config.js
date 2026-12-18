import { appHome } from "herdr";

export const SCRIPT_COMMAND = 'PATH="/opt/homebrew/bin:/usr/sbin:$PATH" exec mise exec -- python3 "$@"';
export const SCRIPT_PATH = `${appHome()}/mods/merged-worktrees/merged_worktrees.py`;
export const SHELL = "sh";
export const SHELL_FLAGS = "-c";
export const SHELL_NAME = "merged-worktrees";
export const SIZES_FLAG = "--sizes";
export const KB_PER_MB = 1024;
export const MB_PER_GB = 1024;
export const UNKNOWN_SIZE = "?";
export const REFOCUS_MS = 600;
export const KEY_CLOSE = ["escape", "q"];
export const AGENTS = [
  { label: "claude", argv: ["claude"] },
  { label: "codex", argv: ["codex"] },
  { label: "omp", argv: ["omp"] },
];
export const AGENT_KEY = "merged.worktrees.agent";
export const CACHE_PREFIX = "merged-worktrees:";
export const TICK_MS = 15000;
export const KEY_REFRESH = "r";
export const ICON_SIZE = 14;
export const ICON_REFRESH = "mods/status-plus/refresh-cw.svg";
export const ICON_CLEAN = "mods/status-plus/trash-2.svg";
export const ACTION_FRESH_MS = 120000;
export const TAB_NAME = "cleanup";
export const CHECKED = "☑";
export const UNCHECKED = "☐";
export const TASK_HEADER = "Run ship:cleanup for each merged worktree below, one at a time. Skip and report any entry that is dirty, differs from the merged head, or fails the patch-id check.";

export const AGENT_LABEL = "Clean with";
export const EMPTY_LABEL = "No merged worktree left";
export const TITLE = "Merged worktrees";
export const HINT = "Click rows to select · cleanup runs in a new tab with the agent you pick";
export const TOTAL_LABEL = (size) => `${size} on disk`;
