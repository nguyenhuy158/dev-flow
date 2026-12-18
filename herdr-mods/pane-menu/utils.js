import { MAC_KEYS, KEY_SEPARATOR, SESSION_LABEL } from "./config.js";

const line = (label, value) => (value === null || value === undefined || value === "" ? null : `${label}: ${value}`);

export function paneInfo({ pane, term, space, tab }) {
  const address = term?.address;
  const program = term?.program ?? pane?.program;
  return [
    `Herdr pane ${pane?.name || term?.name || pane?.title || address || pane?.pane}`,
    line("terminal", address),
    line("name", term?.name),
    line("title", pane?.title),
    line("program", program && `${program.name} (${term?.agent || pane?.app || program.key})`),
    line("status", [term?.status ?? pane?.status, term?.turn && `turn ${term.turn}`].filter(Boolean).join(" · ")),
    line("session", term?.labels?.[SESSION_LABEL]),
    line("cwd", pane?.cwd || term?.cwd),
    line("branch", pane?.branch),
    line("space", space && `${space.name}${space.machine ? ` on ${space.machine}` : ""}`),
    line("tab", tab?.name),
    line("where", term?.where),
    line("parent", term?.parent),
    line("argv", term?.argv?.join(" ")),
    line("pane", pane?.pane),
    address && `hc: hc get ${address} · hc read ${address} · hc send ${address} "<text>"`,
  ].filter(Boolean).join("\n");
}

export function shortcutLabel(keys) {
  const stroke = (keys ?? "").split(/\s+/)[0];
  if (!stroke) return "";
  const parts = stroke.split(KEY_SEPARATOR);
  const key = parts.pop();
  return parts.map((part) => MAC_KEYS[part.toLowerCase()] ?? part).join("") + key.toUpperCase();
}
