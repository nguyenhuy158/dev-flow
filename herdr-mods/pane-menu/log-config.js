export const LOG_FOLDER = "logs";
export const LOG_FILE = "mods.log";
export const LOG_MAX_BYTES = 1000000;
export const LEVEL_INFO = "INFO";
export const LEVEL_WARN = "WARN";
export const LEVEL_ERROR = "ERROR";
export const NOTICE_LEVELS = { warning: LEVEL_WARN, error: LEVEL_ERROR };
export const REPEAT_MS = 600000;
export const SLOW_MS = 30000;
export const MAX_DETAIL = 800;
export const MAX_CODE = 160;
export const HIDDEN = "…";
export const LINE_BREAK = " ⏎ ";
export const REDACTED = "[redacted]";
export const EVENT_NOTICE = "notify";
export const CODE_FLAGS = ["-c", "-lc"];
export const PLAIN_ARGUMENT = /^[\w@%+:,.\/~=-]{1,160}$/;
export const ASSIGNMENT = /^([A-Za-z_]\w*)=/;
export const SECRET_PATTERNS = [
  /\bxox[a-z]-[\w-]+/gi,
  /\bxapp-[\w-]+/gi,
  /\bgh[pousr]_\w+/g,
  /\bgithub_pat_\w+/g,
  /\bsk-[\w-]{16,}/g,
  /\bAKIA[A-Z0-9]{12,}/g,
  /\beyJ[\w-]+\.[\w-]+\.[\w-]+/g,
  /(?<=\bBearer\s+)\S+/gi,
  /(?<=:\/\/[^\s:\/@]+:)[^\s@]+(?=@)/g,
  /(?<=(?:token|password|passwd|secret|api[_-]?key)["']?\s*[=:]\s*["']?)[^\s"',;]+/gi,
];
export const APPEND_SHELL = "sh";
export const APPEND_SHELL_FLAGS = "-c";
export const APPEND_SHELL_NAME = "mod-log";
export const APPEND_SCRIPT = [
  "umask 077",
  'mkdir -p "${1%/*}"',
  '[ -f "$1" ] && [ "$(wc -c < "$1")" -gt "$2" ] && mv -f "$1" "$1.old"',
  'printf "%s\\n" "$3" >> "$1"',
].join("\n");
