import { layout, run } from "herdr";

const PANEL_ID = "panel";
const PANEL_STACK = "panel-body";
const REOPEN_PANEL = "reopen";
const REOPEN_MOD = "reopen-tab";
const REOPEN_ICON = "mods/tab-actions/rotate-ccw.svg";
const CALENDAR_PANEL = "calendar";
const CALENDAR_MOD = "calendar";
const CALENDAR_ICON = "mods/calendar/calendar.svg";
const OPEN_MOD = "mod.open";
export const ACTION_ICON_SIZE = 14;

function findNode(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = findNode(child, id);
    if (found) return found;
  }
  return null;
}

function panelShows(child) {
  const root = layout();
  const panel = findNode(root, PANEL_ID);
  return Boolean(panel && !panel.hidden && findNode(root, PANEL_STACK)?.active === child);
}

function openPanel(child, mod) {
  if (!findNode(layout(), child)) {
    run(OPEN_MOD, { name: mod });
    return;
  }
  if (panelShows(child)) {
    run("layout.hide", { id: PANEL_ID });
    return;
  }
  run("layout.select", { stack: PANEL_STACK, child });
  run("layout.show", { id: PANEL_ID });
}

export const ACTIONS = [
  { id: "reopen", label: "Reopen", icon: REOPEN_ICON, run: () => openPanel(REOPEN_PANEL, REOPEN_MOD), on: () => panelShows(REOPEN_PANEL) },
  { id: "calendar", label: "Calendar", icon: CALENDAR_ICON, run: () => openPanel(CALENDAR_PANEL, CALENDAR_MOD), on: () => panelShows(CALENDAR_PANEL) },
];
export const STATUS_COMMAND = "herdr-app";
export const STATUS_ARGS = ["status"];
export const EVENT_APP_ERROR = "herdr status";
export const EVENT_APP_CLEARED = "herdr status cleared";
export const HEALTH_POLL_MS = 15000;
export const NOTICE_TIMEOUT_MS = 8000;
export const DOT_SIZE = 8;
export const PULSE = { from: 0.25, to: 1, period: 900 };
export const HEALTH_OK = "ok";
export const HEALTH_FAILING = "failing";
export const HEALTH_UNKNOWN = "unknown";
export const HEALTH_COLORS = { [HEALTH_OK]: "#39a380", [HEALTH_FAILING]: "#e5484d" };
export const HEALTH_TITLES = { [HEALTH_OK]: "All mods healthy", [HEALTH_FAILING]: "Mod errors", [HEALTH_UNKNOWN]: "Health unknown" };
