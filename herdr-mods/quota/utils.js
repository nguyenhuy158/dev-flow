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
