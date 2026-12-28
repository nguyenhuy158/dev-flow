import {
  ASSIGNMENT,
  CODE_FLAGS,
  HIDDEN,
  LINE_BREAK,
  MAX_CODE,
  MAX_DETAIL,
  PLAIN_ARGUMENT,
  REDACTED,
  REPEAT_MS,
  SECRET_PATTERNS,
} from "./log-config.js";

const MINUTES_PER_HOUR = 60;
const MS_PER_MINUTE = 60000;
const PAD_WIDTH = 2;

const pad = (value) => String(value).padStart(PAD_WIDTH, "0");

export const redact = (text) => SECRET_PATTERNS.reduce((clean, pattern) => clean.replace(pattern, REDACTED), String(text ?? ""));

const oneLine = (text) => redact(text).trim().replace(/\s*\n\s*/g, LINE_BREAK);

export const detail = (text) => {
  const line = oneLine(text);
  return line.length > MAX_DETAIL ? HIDDEN + line.slice(-MAX_DETAIL) : line;
};

const shownCode = (code) => {
  const line = oneLine(code);
  return line.length > MAX_CODE ? line.slice(0, MAX_CODE) + HIDDEN : line;
};

const shownArgument = (argument, previous) => {
  if (CODE_FLAGS.includes(previous)) return shownCode(argument);
  const name = ASSIGNMENT.exec(argument)?.[1];
  if (name) return name + "=" + HIDDEN;
  return PLAIN_ARGUMENT.test(argument) ? redact(argument) : HIDDEN;
};

export const describeCommand = (command, args = []) =>
  [command, ...args.map((argument, index) => shownArgument(String(argument), args[index - 1]))].join(" ");

export const timestamp = (at) => {
  const offset = -new Date(at).getTimezoneOffset();
  const local = new Date(at + offset * MS_PER_MINUTE).toISOString().slice(0, -1);
  const size = Math.abs(offset);
  return local + (offset < 0 ? "-" : "+") + pad(Math.floor(size / MINUTES_PER_HOUR)) + ":" + pad(size % MINUTES_PER_HOUR);
};

export const formatLine = ({ at, level, mod, event, text, repeated = 0 }) =>
  [timestamp(at), level, mod, event, repeated > 0 ? "(+" + repeated + " same)" : "", text ? "| " + detail(text) : ""].filter(Boolean).join(" ");

export const createRepeatFilter = (windowMs = REPEAT_MS) => {
  const seen = new Map();
  return (key, at) => {
    const last = seen.get(key);
    if (last && at - last.at < windowMs) {
      last.repeated += 1;
      return null;
    }
    for (const [other, entry] of seen) if (at - entry.at >= windowMs && other !== key) seen.delete(other);
    seen.set(key, { at, repeated: 0 });
    return last?.repeated ?? 0;
  };
};
