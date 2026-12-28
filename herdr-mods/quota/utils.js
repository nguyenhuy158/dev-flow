import { SIDEBAR_ID, FULL_WIDTH, DOT_COUNT, FULL_PERCENT, TOOLTIP_BREAK, NO_DATA } from "./config.js";

const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;
const MS_PER_SECOND = 1000;

function untilReset(resetsAt) {
  const minutes = Math.floor((resetsAt - Date.now() / MS_PER_SECOND) / SECONDS_PER_MINUTE);
  if (minutes <= 0) return "reset";
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  const days = Math.floor(hours / HOURS_PER_DAY);
  if (days > 0) return `${days}d ${hours % HOURS_PER_DAY}h`;
  return `${hours}h ${String(minutes % MINUTES_PER_HOUR).padStart(2, "0")}m`;
}

const HOURS_WINDOW_PATTERN = /^(\d+)h window$/;
const NAMED_WINDOWS = { five_hour: "5h", seven_day: "7d" };

export function quotaWindowName(window) {
  const named = NAMED_WINDOWS[window.name];
  if (named) return named;
  const hours = Number(HOURS_WINDOW_PATTERN.exec(window.name)?.[1]);
  if (!hours) return window.name;
  return hours % HOURS_PER_DAY === 0 ? `${hours / HOURS_PER_DAY}d` : `${hours}h`;
}

export function quotaWindowLabel(window) {
  return `${window.percent.toFixed(0)}% · ${untilReset(window.resets_at)}`;
}

export function quotaHelperError({ code, stderr }) {
  return stderr.trim() || `Quota helper exited with code ${code}`;
}

export function compactQuota(layout) {
  const sidebar = layout?.children?.find((child) => child.id === SIDEBAR_ID);
  return sidebar?.size?.px < FULL_WIDTH;
}

export function quotaSummary(provider, windows, error) {
  const rows = windows.map((window) => `${quotaWindowName(window)} ${quotaWindowLabel(window)}`);
  const percent = error ? 0 : Math.max(0, ...windows.map((window) => window.percent));
  const dots = Math.round(Math.min(percent, FULL_PERCENT) * DOT_COUNT / FULL_PERCENT);
  const detail = error || rows.join(TOOLTIP_BREAK) || NO_DATA;
  return { percent, dots, tooltip: [provider.name, detail].join(TOOLTIP_BREAK) };
}
