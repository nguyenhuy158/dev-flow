import { View, div } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { closeOverlay, focused, panes, props, run, terminals, theme } from "herdr";
import { logError } from "./log.js";
import { AGENTS, FORK_PLACE, REFOCUS_MS, KEY_CLOSE, KEY_ESCAPE, KEY_ENTER, KEY_DOWN, KEY_UP, TITLE, HINT, NO_SESSION, SHORT_ID } from "./config.js";
import { forkArgv, sourceOf } from "./utils.js";

export default class ForkAgent extends View {
  init(_props, cx) {
    const pane = panes().find((candidate) => candidate.focused);
    this.address = pane?.terminal ?? focused()?.terminal ?? null;
    this.cwd = pane?.cwd ?? focused()?.cwd ?? "";
    this.source = sourceOf(terminals().find((terminal) => terminal.address === this.address));
    this.at = 0;
    this.error = null;
    this.busy = false;
    this.handle = cx.focus_handle();
    this.handle.focus();
    cx.timer.after(REFOCUS_MS, () => this.handle.focus());
  }

  fork(target, cx) {
    if (this.busy || !this.source) return;
    this.busy = true;
    cx.notify();
    cx.spawn(async () => {
      try {
        const argv = await forkArgv(this.address, this.source, target);
        closeOverlay(props()?.overlay);
        run("terminal.open", { argv, folder: this.cwd, place: FORK_PLACE });
      } catch (error) {
        logError("fork", error);
        this.error = String(error?.stderr || error?.message || error);
        this.busy = false;
        cx.notify();
      }
    });
  }

  onKey(event, cx) {
    const key = event.key;
    if (key === KEY_ESCAPE || key === KEY_CLOSE) closeOverlay(props()?.overlay);
    else if (key === KEY_DOWN) this.at = Math.min(AGENTS.length - 1, this.at + 1);
    else if (key === KEY_UP) this.at = Math.max(0, this.at - 1);
    else if (key === KEY_ENTER) this.fork(AGENTS[this.at], cx);
    else if (AGENTS[Number(key) - 1]) this.fork(AGENTS[Number(key) - 1], cx);
    else return;
    cx.notify();
    cx.stop_propagation();
  }

  row(agent, index, t, cx) {
    const native = this.source?.agent.app === agent.app;
    return h_flex().id(`fork-${agent.app}`).w_full().px(10).py(8).gap(8).items_center().rounded(6)
      .border_1().border_color(index === this.at ? t.accent : t.chrome)
      .bg(index === this.at ? t.selected : t.chrome)
      .cursor_pointer().hover((s) => s.bg(t.hover))
      .on_click(() => this.fork(agent, cx))
      .child(div().text_size(11).text_color(t.muted).child(String(index + 1)))
      .child(div().flex_1().text_size(13).text_color(t.foreground).child(agent.label))
      .child(div().text_size(11).text_color(t.muted).child(native ? "native fork" : "handoff"));
  }

  render(cx) {
    const t = theme();
    const head = this.source ? `${this.source.agent.label} ${this.source.session.slice(0, SHORT_ID)} · ${this.cwd}` : NO_SESSION;
    return v_flex().id("fork-agent").track_focus(this.handle)
      .on_key_down((event, cx) => this.onKey(event, cx))
      .size_full().bg(t.chrome).p(12).gap(4)
      .child(div().px(10).pb(2).text_size(15).font_semibold().text_color(t.foreground).child(TITLE))
      .child(div().px(10).pb(2).text_size(11).text_color(t.muted).truncate().child(head))
      .child(div().px(10).pb(8).text_size(11).text_color(t.muted).child(HINT))
      .children(this.source ? AGENTS.map((agent, index) => this.row(agent, index, t, cx)) : [])
      .when(this.busy, (el) => el.child(div().px(10).text_size(12).text_color(t.muted).child("Forking…")))
      .when(Boolean(this.error), (el) => el.child(div().px(10).text_size(12).text_color(t.blocked).child(this.error)));
  }
}
