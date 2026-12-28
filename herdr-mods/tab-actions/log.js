import * as herdr from "herdr";
import { MOD_NAME } from "./mod-name.js";
import {
  APPEND_SCRIPT,
  APPEND_SHELL,
  APPEND_SHELL_FLAGS,
  APPEND_SHELL_NAME,
  EVENT_NOTICE,
  LEVEL_ERROR,
  LEVEL_INFO,
  LEVEL_WARN,
  LOG_FILE,
  LOG_FOLDER,
  LOG_MAX_BYTES,
  NOTICE_LEVELS,
  SLOW_MS,
} from "./log-config.js";
import { createRepeatFilter, describeCommand, formatLine } from "./log-format.js";

const HC = "hc";
const repeats = createRepeatFilter();
const queue = [];
const known = new WeakSet();
let writing = false;

const append = (lines) =>
  herdr.exec(APPEND_SHELL, [
    APPEND_SHELL_FLAGS,
    APPEND_SCRIPT,
    APPEND_SHELL_NAME,
    [herdr.appHome(), LOG_FOLDER, LOG_FILE].join("/"),
    String(LOG_MAX_BYTES),
    lines.join("\n"),
  ]);

const flush = async () => {
  if (writing) return;
  writing = true;
  while (queue.length > 0) {
    try {
      await append(queue.splice(0));
    } catch (error) {
      console.error(String(error));
    }
  }
  writing = false;
};

const messageOf = (error) => String(error?.message || error);

const write = (level, event, text) => {
  if (herdr.checking()) return;
  const at = Date.now();
  const repeated = repeats([level, event, text].join("\n"), at);
  if (repeated === null) return;
  queue.push(formatLine({ at, level, mod: MOD_NAME, event, text, repeated }));
  flush();
};

export const logInfo = (event, text = "") => write(LEVEL_INFO, event, text);
export const logWarn = (event, error = "") => write(LEVEL_WARN, event, messageOf(error));

export const reported = (error) => {
  if (error instanceof Error) known.add(error);
  return error;
};

export const logError = (event, error = "") => {
  if (!known.has(error)) write(LEVEL_ERROR, event, messageOf(error));
};

const watched = async (label, start) => {
  const startedAt = Date.now();
  let result;
  try {
    result = await start();
  } catch (error) {
    logError("exec " + label, error);
    throw reported(error);
  }
  if (result.code !== 0) logError("exec " + label + " exit=" + result.code, result.stderr || result.stdout);
  else if (Date.now() - startedAt > SLOW_MS) logWarn("exec " + label + " slow", "over " + SLOW_MS + "ms");
  return result;
};

export const exec = (command, args = [], options = {}) =>
  watched(describeCommand(command, args), () => herdr.exec(command, args, options));

export const hc = (args) => watched(describeCommand(HC, args), () => herdr.hc(args));

export const notify = (notice) => {
  const level = NOTICE_LEVELS[notice.level];
  if (level) write(level, EVENT_NOTICE, [notice.title, notice.body].filter(Boolean).join(": "));
  return herdr.notify(notice);
};
