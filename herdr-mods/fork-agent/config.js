import { appHome } from "herdr";

export const HELPER = `${appHome()}/mods/fork-agent/fork_handoff.py`;
export const HANDOFF_DIR = `${appHome()}/forks`;
export const PYTHON = "python3";
export const HC = "hc";
export const APP_LABEL = "reopen.app";
export const SESSION_LABEL = "reopen.session";
export const FORK_PLACE = "right";
export const SHORT_ID = 8;
export const REFOCUS_MS = 600;
export const KEY_CLOSE = "q";
export const KEY_ESCAPE = "escape";
export const KEY_ENTER = "enter";
export const KEY_DOWN = "j";
export const KEY_UP = "k";
export const TITLE = "Fork agent";
export const HINT = "j k select · Enter or 1 2 3 fork into a new pane on the right · q close";
export const NO_SESSION = "Focused pane has no agent session (needs the reopen.session label)";
export const HANDOFF_PROMPT = (sourceName, path) =>
  `Continue the work from an earlier ${sourceName} session. Read ${path} first: it holds the conversation so far. Then reply with a one-line summary and wait for my next instruction.`;
export const AGENTS = [
  { app: "claude-code", label: "claude", name: "Claude Code", bin: "claude", fork: (id) => ["--resume", id, "--fork-session"], resumeWords: ["--resume", "-r"] },
  { app: "codex", label: "codex", name: "Codex", bin: "codex", fork: (id) => ["fork", id], resumeWords: ["resume", "fork"] },
  { app: "omp", label: "omp", name: "OMP", bin: "omp", fork: (id) => ["--resume", id], resumeWords: ["--resume", "-r"] },
];
