import { layout, panes, run, spaces } from "herdr";

const PR_BOARD_TAB_NAME = "PRs";
const PR_BOARD_MOD = "pr-board";
const PANEL_ID = "panel";
const PANEL_STACK = "panel-body";
const LAUNCHD_PANEL = "launchd";
const REOPEN_PANEL = "reopen";
const CALENDAR_PANEL = "calendar";
const COMMITMENTS_TAB_NAME = "Commitments";
const COMMITMENTS_MOD = "commitments";
const LAUNCHD_ICON = "mods/workspace-chrome/clock.svg";
const PR_BOARD_ICON = "mods/status-plus/pull-request.svg";
const REOPEN_ICON = "mods/status-plus/rotate-ccw.svg";
const CALENDAR_ICON = "mods/calendar/calendar.svg";
const COMMITMENTS_ICON = "mods/status-plus/list-todo.svg";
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

function togglePanel(child) {
  if (panelShows(child)) {
    run("layout.hide", { id: PANEL_ID });
    return;
  }
  run("layout.select", { stack: PANEL_STACK, child });
  run("layout.show", { id: PANEL_ID });
}
function openCommitments() {
  const space = spaces().find((item) => item.active);
  const tabIds = new Set((space?.tabs ?? []).map((tab) => tab.id));
  const board = panes().find((pane) => pane.mod === COMMITMENTS_MOD && tabIds.has(pane.tab));
  if (board) run("tab.select", { id: board.tab });
  else run("tab.new", { name: COMMITMENTS_TAB_NAME, mod: COMMITMENTS_MOD });
}

function openPrBoard() {
  const board = panes().find((pane) => pane.mod === PR_BOARD_MOD);
  if (board) run("tab.select", { id: board.tab });
  else run("tab.new", { name: PR_BOARD_TAB_NAME, mod: PR_BOARD_MOD });
}

export const ACTIONS = [
  { id: "reopen", label: "Reopen", icon: REOPEN_ICON, run: () => togglePanel(REOPEN_PANEL), on: () => panelShows(REOPEN_PANEL) },
  { id: "pr-board", label: "PRs", icon: PR_BOARD_ICON, run: openPrBoard },
  { id: "calendar", label: "Calendar", icon: CALENDAR_ICON, run: () => togglePanel(CALENDAR_PANEL), on: () => panelShows(CALENDAR_PANEL) },
  { id: "commitments", label: "Commitments", icon: COMMITMENTS_ICON, run: openCommitments },
  { id: "launchd", label: "Launchd", icon: LAUNCHD_ICON, run: () => togglePanel(LAUNCHD_PANEL), on: () => panelShows(LAUNCHD_PANEL) },
];
export const STATUS_COMMAND = "herdr-app";
export const STATUS_ARGS = ["status"];
export const HEALTH_POLL_MS = 15000;
export const NOTICE_TIMEOUT_MS = 8000;
export const DOT_SIZE = 8;
export const PULSE = { from: 0.25, to: 1, period: 900 };
export const HEALTH_OK = "ok";
export const HEALTH_FAILING = "failing";
export const HEALTH_UNKNOWN = "unknown";
export const HEALTH_COLORS = { [HEALTH_OK]: "#39a380", [HEALTH_FAILING]: "#e5484d" };
export const HEALTH_TITLES = { [HEALTH_OK]: "All mods healthy", [HEALTH_FAILING]: "Mod errors", [HEALTH_UNKNOWN]: "Health unknown" };
