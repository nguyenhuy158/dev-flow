import { View, div, svg, image } from "gpui-kit";
import {
  h_flex,
  v_flex,
  ScrollHandle,
  InputState,
  Input,
} from "gpui-base";
import { createMotion, MOTION_PENDING, target } from "./vim-nav.js";
import {
  exec as probe,
  checking,
  closeOverlay,
  layout,
  props,
  run,
  spaces,
  theme,
} from "herdr";
import { exec, logError } from "./log.js";
import {
  HC,
  HC_ARGS,
  SHELL,
  SHELL_FLAGS,
  CLAUDE_APP,
  TRANSCRIPT_TEST,
  APP_LABEL,
  SESSION_LABEL,
  APPS,
  MAX_INSPECTED,
  FINISHED,
  TAB_LABEL,
  SPACE_LABEL,
  REMOTE_MARK,
  MAX_ROWS,
  MAX_HISTORY,
  MAX_REOPENED,
  HISTORY_KEY,
  REOPENED_KEY,
  HEADER_CHILDREN,
  SEARCH_KEY,
  SEARCH_PLACEHOLDER,
  REFOCUS_MS,
  PANEL_ID,
  PANEL_STACK,
  PANEL_CHILD,
  VISIBILITY_TICK_MS,
  KEY_ESCAPE,
  KEY_ENTER,
  KEY_OPEN_VI,
  KEY_QUIT_VI,
  AGENTS,
  LOADING_LABEL,
  NO_AGENT_ICON,
  ROW_ICON_SIZE,
  CHIP_ICON_SIZE,
  CHIP_SIZE,
  PICKER_TOOLTIP,
  TITLE,
  KEY_HINT,
} from "./config.js";
import {
  tabName,
  spaceName,
  details,
  addressNumber,
  searchText,
  resumeArgv,
  agentNote,
  ago,
} from "./utils.js";

const findNode = (node, id) => {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = findNode(child, id);
    if (found) return found;
  }
  return null;
};

const panelShows = () => {
  const root = layout();
  const panel = findNode(root, PANEL_ID);
  return Boolean(panel && !panel.hidden && findNode(root, PANEL_STACK)?.active === PANEL_CHILD);
};

const dismiss = () => {
  const overlay = props()?.overlay;
  if (overlay) closeOverlay(overlay);
  else run("layout.hide", { id: PANEL_ID });
};

const agentIcon = (agent, size) => (agent.tint ? svg(agent.icon) : image(agent.icon)).size(size).flex_none();

const liveSpaceIds = () => new Set(spaces().map((space) => space.id));

const liveTabIds = () => new Set(spaces().flatMap((space) => space.tabs.map((tab) => tab.id)));

const recentFinished = (terminals) => terminals
  .filter((terminal) => terminal.state === FINISHED && !terminal.address.includes(REMOTE_MARK))
  .sort((a, b) => addressNumber(b) - addressNumber(a))
  .slice(0, MAX_INSPECTED);

const inspect = async (terminal) => JSON.parse((await exec(HC, ["get", terminal.address, "--json"])).stdout);

const lastAgent = (terminals) => {
  const labelled = terminals
    .filter((terminal) => APPS[terminal.labels?.[APP_LABEL]] && terminal.labels?.[SESSION_LABEL])
    .sort((x, y) => y.finished_ms - x.finished_ms)[0];
  return labelled ? { app: labelled.labels[APP_LABEL], session: labelled.labels[SESSION_LABEL] } : null;
};

const hasTranscript = async (agent) => {
  if (agent.app !== CLAUDE_APP) return true;
  const result = await probe(SHELL, [SHELL_FLAGS, TRANSCRIPT_TEST, SHELL, agent.session]).catch(() => ({ code: 1 }));
  return result.code === 0;
};

const closedTabs = (terminals, live) => {
  const byTab = new Map();
  for (const terminal of terminals) {
    const tabId = terminal.labels?.[TAB_LABEL];
    if (terminal.state !== FINISHED || !tabId || live.has(tabId)) continue;
    byTab.set(tabId, [...(byTab.get(tabId) ?? []), terminal]);
  }
  return [...byTab.values()]
    .map((group) => {
      const last = group.reduce((x, y) => (y.finished_ms > x.finished_ms ? y : x));
      return {
        tabId: group[0].labels[TAB_LABEL],
        name: tabName(last),
        space: { id: last.labels[SPACE_LABEL], name: spaceName(last) },
        folder: last.cwd,
        address: last.address,
        exitCode: last.exit_code,
        reason: last.reason,
        startedAt: Math.min(...group.map((terminal) => terminal.created_ms)),
        closedAt: last.finished_ms,
        agent: lastAgent(group),
      };
    });
};

const readSaved = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "[]");
  } catch {
    return [];
  }
};

const writeSaved = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
};

const mergeHistory = (saved, fresh, reopened) => {
  const byTab = new Map();
  for (const row of [...saved, ...fresh]) if (!reopened.includes(row.tabId)) byTab.set(row.tabId, row);
  return [...byTab.values()].sort((x, y) => y.closedAt - x.closedAt).slice(0, MAX_HISTORY);
};

export default class ReopenTab extends View {
  init(_props, cx) {
    this.rows = null;
    this.query = "";
    this.searching = false;
    this.search = InputState.new({ placeholder: SEARCH_PLACEHOLDER });
    this.search.on("change", (_event, cx) => {
      this.query = this.search.value().trim().toLowerCase();
      this.at = 0;
      cx.notify();
    });
    this.search.on("focus", (_event, cx) => { this.searching = true; cx.notify(); });
    this.search.on("blur", (_event, cx) => { this.searching = false; cx.notify(); });
    this.search.on("submit", () => this.leaveSearch());
    this.history = [];
    this.error = null;
    this.at = 0;
    this.motion = createMotion();
    this.handle = cx.focus_handle();
    this.scroll = ScrollHandle.new();
    this.handle.focus();
    cx.timer.after(REFOCUS_MS, () => this.handle.focus());
    if (checking()) return;
    this.shown = panelShows();
    this.load(cx);
    cx.timer.every(VISIBILITY_TICK_MS, (cx) => {
      const shown = panelShows();
      if (shown && !this.shown) {
        this.handle.focus();
        this.load(cx);
      }
      this.shown = shown;
    });
  }

  load(cx) {
    this.error = null;
    cx.spawn(async () => {
      try {
        const result = await exec(HC, HC_ARGS);
        const details = await Promise.all(recentFinished(JSON.parse(result.stdout).terminals).map(inspect));
        this.history = mergeHistory(readSaved(HISTORY_KEY), closedTabs(details, liveTabIds()), readSaved(REOPENED_KEY));
        writeSaved(HISTORY_KEY, this.history);
        this.rows = await Promise.all(this.history.map(async (row) => (row.agent && !(await hasTranscript(row.agent)) ? { ...row, agent: null } : row)));
      } catch (error) {
        logError("history", error);
        this.error = String(error?.message ?? error);
        this.rows = [];
      }
      cx.notify();
    });
  }

  reopen(row, argv) {
    writeSaved(HISTORY_KEY, (this.history ?? []).filter((saved) => saved.tabId !== row.tabId));
    writeSaved(REOPENED_KEY, [...readSaved(REOPENED_KEY), row.tabId].slice(-MAX_REOPENED));
    dismiss();
    const request = { name: row.name || undefined, folder: row.folder };
    if (row.space?.id && liveSpaceIds().has(row.space.id)) request.space = row.space.id;
    if (argv) request.argv = argv;
    run("tab.new", request);
  }

  visibleRows() {
    if (this.rows === null) return [];
    return this.query ? this.rows.filter((row) => searchText(row).includes(this.query)) : this.rows.slice(0, MAX_ROWS);
  }

  leaveSearch() {
    this.search.blur();
    this.handle.focus();
  }

  jump(index, cx) {
    this.at = index;
    this.scroll.scroll_to_item(this.at + HEADER_CHILDREN);
    cx.notify();
  }

  onKey(event, cx) {
    const key = event.key;
    if (this.searching) {
      if (event.keystroke === KEY_ESCAPE) {
        this.search.set_value("");
        this.leaveSearch();
        cx.stop_propagation();
      }
      return;
    }
    const visible = this.visibleRows();
    const row = visible[this.at];
    const count = visible.length;
    if (key === SEARCH_KEY) {
      this.search.focus();
      cx.stop_propagation();
      return;
    }
    const motion = this.motion.feed(event.keystroke);
    if (motion === MOTION_PENDING) {
      cx.stop_propagation();
      return;
    }
    if (motion) {
      if (count) this.jump(target(motion, this.at, count), cx);
    } else if (key === KEY_ESCAPE || key === KEY_QUIT_VI) dismiss();
    else if ((key === KEY_ENTER || key === KEY_OPEN_VI) && row) this.reopen(row, resumeArgv(row.agent));
    else if (row && AGENTS[Number(key) - 1]) this.reopen(row, AGENTS[Number(key) - 1].argv);
    else return;
    cx.stop_propagation();
  }

  chip(row, agent, t) {
    return div().id(`reopen-${row.closedAt}-${agent.label}`).size(CHIP_SIZE).flex_none().flex().items_center().justify_center()
      .rounded(6).text_color(t.muted).cursor_pointer()
      .hover((s) => s.bg(t.hover).text_color(t.foreground))
      .tooltip(`${PICKER_TOOLTIP} ${agent.label}`)
      .on_click((event) => { event.stop_propagation?.(); this.reopen(row, agent.argv); })
      .child(agentIcon(agent, CHIP_ICON_SIZE));
  }

  row(row, index, t) {
    return h_flex().id(`reopen-${row.closedAt}`).w_full().px(10).py(8).gap(8).items_center().rounded(6)
      .border_1().border_color(index === this.at ? t.accent : t.chrome)
      .bg(index === this.at ? t.selected : t.chrome)
      .cursor_pointer().hover((s) => s.bg(t.hover))
      .tooltip(details(row))
      .on_click(() => this.reopen(row, resumeArgv(row.agent)))
      .child(div().flex_none().text_color(t.muted).child(agentIcon(row.agent ? APPS[row.agent.app] : { icon: NO_AGENT_ICON, tint: true }, ROW_ICON_SIZE)))
      .child(v_flex().flex_1().min_w(0).gap(2)
        .child(div().text_size(13).text_color(t.foreground).truncate().child(row.name || "(unnamed tab)"))
        .child(h_flex().gap(6).items_center().min_w(0)
          .when(Boolean(row.space?.name), (el) => el.child(div().flex_none().px(5).rounded(4).bg(t.input).text_size(10).text_color(t.dim).child(row.space.name)))
          .child(div().flex_1().min_w(0).text_size(11).text_color(t.muted).truncate().child(`${ago(row.closedAt)} · ${agentNote(row.agent)}${row.folder}`))))
      .child(h_flex().flex_none().gap(2).children(AGENTS.map((agent) => this.chip(row, agent, t))));
  }

  render() {
    const t = theme();
    const visible = this.visibleRows();
    const body = this.rows === null
      ? [div().px(10).text_size(12).text_color(t.muted).child(LOADING_LABEL)]
      : this.error
        ? [div().px(10).text_size(12).text_color(t.blocked).child(this.error)]
        : visible.length === 0
          ? [div().px(10).text_size(12).text_color(t.muted).child(this.query ? "No match" : "No closed tab found")]
          : visible.map((row, index) => this.row(row, index, t));
    return v_flex().id("reopen-tab").track_focus(this.handle).track_scroll(this.scroll)
      .on_key_down((event, cx) => this.onKey(event, cx))
      .size_full().bg(t.chrome).p(12).gap(4).overflow_y_scrollbar()
      .child(div().px(10).pb(6).text_size(15).font_semibold().text_color(t.foreground).child(TITLE))
      .child(div().px(10).pb(8).text_size(11).text_color(t.muted).child(KEY_HINT))
      .child(div().px(10).pb(8).child(Input.new(this.search).h(30).px(10).rounded(6).border_1().border_color(this.searching ? t.accent : t.border).bg(t.surface).text_size(12).text_color(t.foreground)))
      .children(body);
  }
}
