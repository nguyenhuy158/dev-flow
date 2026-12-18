import {
  SHORT_ID,
  APPS,
  ADDRESS_NUMBER,
  WHERE_LABEL,
  WHERE_SEPARATOR,
  SECOND_MS,
  MINUTE_MS,
  HOUR_MS,
  DAY_MS,
} from "./config.js";

export const spaceName = (terminal) => (terminal.labels?.[WHERE_LABEL] ?? "").split(WHERE_SEPARATOR)[0];

export const tabName = (terminal) => (terminal.labels?.[WHERE_LABEL] ?? "").split(WHERE_SEPARATOR).slice(1).join(WHERE_SEPARATOR);

export const addressNumber = (terminal) => Number(ADDRESS_NUMBER.exec(terminal.address)?.[0] ?? 0);

export const searchText = (row) => [row.name, row.space?.name, row.folder, row.agent ? `${APPS[row.agent.app].label} ${row.agent.session ?? ""}` : ""].join(" ").toLowerCase();

export const resumeArgv = (agent) => (agent?.session ? APPS[agent.app].resume(agent.session) : null);

export const agentNote = (agent) => (agent ? `${APPS[agent.app].label} ${agent.session ? agent.session.slice(0, SHORT_ID) : "no id"} · ` : "");

export const span = (ms) => {
  if (ms < MINUTE_MS) return `${Math.round(ms / SECOND_MS)}s`;
  if (ms < HOUR_MS) return `${Math.round(ms / MINUTE_MS)}m`;
  if (ms < DAY_MS) return `${Math.round(ms / HOUR_MS)}h`;
  return `${Math.round(ms / DAY_MS)}d`;
};

export const details = (row) => [
  row.space?.name && `space ${row.space.name}`,
  row.address && `terminal ${row.address}${row.exitCode != null ? ` · exit ${row.exitCode}` : ""}${row.reason ? ` · ${row.reason}` : ""}`,
  row.startedAt && `ran ${span(row.closedAt - row.startedAt)} · closed ${new Date(row.closedAt).toLocaleString()}`,
  row.agent?.session && `${APPS[row.agent.app].label} session ${row.agent.session}`,
  row.folder,
].filter(Boolean).join("\n");

export const ago = (ms) => {
  const age = Date.now() - ms;
  if (age < HOUR_MS) return `${Math.max(1, Math.round(age / MINUTE_MS))}m ago`;
  if (age < DAY_MS) return `${Math.round(age / HOUR_MS)}h ago`;
  return `${Math.round(age / DAY_MS)}d ago`;
};
