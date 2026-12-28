import { View, div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { closeOverlay, panes, props, spaces, theme } from "herdr";
import { logError, notify } from "./log.js";
import { REFOCUS_MS, KEY_CLOSE, KEY_ESCAPE, KEY_ENTER, KEY_DOWN, KEY_UP, KEY_ARROW_DOWN, KEY_ARROW_UP, TITLE, HINT, NO_PANE, REMOTE_PANE, NO_AGENT, BUSY_AGENT, STATUS_WORKING, NEW_TAB_HERE, NEW_TAB_IN, SPLIT_INTO } from "./config.js";
import { newTabId, resumeElsewhere, resumePlan, targetsFor } from "./utils.js";

export default class MovePane extends View {
  init(_props, cx) {
    this.pane = panes().find((candidate) => candidate.focused && candidate.terminal) ?? null;
    const all = spaces();
    this.remote = Boolean(this.pane) && !all.some((space) => !space.machine && space.tabs.some((tab) => tab.id === this.pane.tab));
    this.targets = this.pane && !this.remote ? targetsFor(this.pane, all) : [];
    this.plan = undefined;
    this.at = 0;
    this.progress = null;
    this.error = null;
    this.handle = cx.focus_handle();
    this.handle.focus();
    cx.timer.after(REFOCUS_MS, () => this.handle.focus());
    if (this.targets.length) cx.spawn(async (cx) => {
      this.plan = await resumePlan(this.pane.terminal).catch((error) => { logError("resume plan", error); return null; });
      cx.notify();
    });
  }

  problem() {
    if (!this.pane) return NO_PANE;
    if (this.remote) return REMOTE_PANE;
    if (this.plan === null) return NO_AGENT;
    if (this.pane.status === STATUS_WORKING) return BUSY_AGENT;
    return null;
  }

  label(target, index) {
    if (target.kind === "join") return SPLIT_INTO(target.space.name, target.tab.name);
    return index === 0 ? NEW_TAB_HERE : NEW_TAB_IN(target.space.name);
  }

  move(target, cx) {
    if (this.progress || !target || !this.plan || this.problem()) return;
    const tabId = target.kind === "join" ? target.tab.id : newTabId();
    this.progress = `Resuming ${this.plan.agent.bin} in ${this.label(target, this.targets.indexOf(target))}… the old pane closes once it is up`;
    this.error = null;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        const address = await resumeElsewhere(this.plan, target.space.id, tabId, this.pane.pane);
        notify({ title: TITLE, body: `Moved to ${address}`, level: "success" });
        closeOverlay(props()?.overlay);
      } catch (error) {
        logError("move", error);
        this.error = String(error?.message || error);
        this.progress = null;
        cx.notify();
      }
    });
  }

  onKey(event, cx) {
    const key = event.key;
    const last = this.targets.length - 1;
    if (key === KEY_ESCAPE || key === KEY_CLOSE) closeOverlay(props()?.overlay);
    else if (this.progress) return;
    else if (key === KEY_DOWN || key === KEY_ARROW_DOWN) this.at = Math.min(last, this.at + 1);
    else if (key === KEY_UP || key === KEY_ARROW_UP) this.at = Math.max(0, this.at - 1);
    else if (key === KEY_ENTER) this.move(this.targets[this.at], cx);
    else if (this.targets[Number(key) - 1]) this.move(this.targets[Number(key) - 1], cx);
    else return;
    cx.notify();
    cx.stop_propagation();
  }

  row(target, index, t, cx) {
    const selected = index === this.at;
    return h_flex().id(`move-${index}`).w_full().px(10).py(7).gap(8).items_center().rounded(6)
      .border_1().border_color(selected ? t.accent : t.chrome)
      .bg(selected ? t.selected : t.chrome)
      .cursor_pointer().hover((s) => s.bg(t.hover))
      .on_click(() => this.move(target, cx))
      .child(div().w(14).text_size(11).text_color(t.muted).child(index < 9 ? String(index + 1) : ""))
      .child(div().flex_1().truncate().text_size(13).text_color(t.foreground).child(this.label(target, index)))
      .child(div().text_size(11).text_color(t.muted).child(target.kind === "join" ? "split" : "new tab"));
  }

  render(cx) {
    const t = theme();
    const problem = this.problem();
    const head = this.pane ? this.pane.name || this.pane.title || this.pane.terminal : "";
    return v_flex().id("move-pane").track_focus(this.handle)
      .on_key_down((event, cx) => this.onKey(event, cx))
      .size_full().bg(t.chrome).p(12).gap(4)
      .child(div().px(10).pb(2).text_size(15).font_semibold().text_color(t.foreground).child(TITLE))
      .child(div().px(10).pb(2).text_size(11).text_color(t.muted).truncate().child(head))
      .child(div().px(10).pb(8).text_size(11).text_color(problem ? t.blocked : t.muted).child(problem ?? HINT))
      .when(Boolean(this.progress), (el) => el.child(div().px(10).text_size(12).text_color(t.foreground).child(this.progress)))
      .when(Boolean(this.error), (el) => el.child(div().px(10).text_size(12).text_color(t.blocked).child(this.error)))
      .when(!problem && !this.progress, (el) => el.child(v_flex().id("move-pane-list").flex_1().overflow_y_scroll().gap(4)
        .children(this.targets.map((target, index) => this.row(target, index, t, cx)))));
  }
}
