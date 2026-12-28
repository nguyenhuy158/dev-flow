import { View, div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import {
  checking,
  nextCommand,
  theme,
  window,
} from "herdr";
import { exec, logError, logInfo, notify } from "./log.js";
import {
  ACTIONS,
  ACTION_ICON_SIZE,
  STATUS_COMMAND,
  STATUS_ARGS,
  EVENT_APP_CLEARED,
  EVENT_APP_ERROR,
  HEALTH_POLL_MS,
  NOTICE_TIMEOUT_MS,
  DOT_SIZE,
  PULSE,
  HEALTH_OK,
  HEALTH_FAILING,
  HEALTH_UNKNOWN,
  HEALTH_COLORS,
  HEALTH_TITLES,
} from "./config.js";
import { describeError } from "./utils.js";

export default class TabActions extends View {
  init(_props, cx) {
    this.health = HEALTH_UNKNOWN;
    this.errors = [];
    if (checking()) return;
    cx.spawn(async () => {
      for (;;) {
        const command = await nextCommand();
        ACTIONS.find((action) => action.id === command)?.run();
      }
    });
    cx.timer.every(HEALTH_POLL_MS, (cx) => this.refreshHealth(cx));
    this.refreshHealth(cx);
  }

  refreshHealth(cx) {
    if (window()?.visible === false) return;
    cx.spawn(async (cx) => {
      try {
        const result = await exec(STATUS_COMMAND, STATUS_ARGS);
        const errors = (JSON.parse(result.stdout).errors ?? []).map(describeError);
        this.logHealthChange(errors);
        this.errors = errors;
        this.health = this.errors.length > 0 ? HEALTH_FAILING : HEALTH_OK;
      } catch (error) {
        logError("read status", error);
        this.errors = [];
        this.health = HEALTH_UNKNOWN;
      }
      cx.notify();
    });
  }

  logHealthChange(errors) {
    errors.filter((error) => !this.errors.includes(error)).forEach((error) => logError(EVENT_APP_ERROR, error));
    this.errors.filter((error) => !errors.includes(error)).forEach((error) => logInfo(EVENT_APP_CLEARED, error));
  }

  announceHealth() {
    const level = this.health === HEALTH_OK ? "success" : this.health === HEALTH_FAILING ? "error" : "warning";
    notify({ title: HEALTH_TITLES[this.health], body: this.errors.join("\n"), level, timeout: NOTICE_TIMEOUT_MS });
  }

  render() {
    const t = theme();
    const stop = (_e, cx) => cx.stop_propagation();
    const button = (action) => h_flex().id(action.id).h(26).px(8).flex_none().items_center().rounded(6).text_size(12)
      .bg(action.on?.() ? t.selected : t.chrome).text_color(action.on?.() ? t.foreground : t.muted)
      .hover((s) => s.bg(t.hover).text_color(t.foreground)).on_mouse_down("left", stop).on_click(action.run)
      .when(Boolean(action.icon), (el) => el.tooltip(action.label).child(svg(action.icon).size(ACTION_ICON_SIZE)))
      .when(!action.icon, (el) => el.child(action.label));
    const dot = h_flex().id("health").size(20).flex_none().items_center().justify_center().cursor_pointer()
      .on_mouse_down("left", stop).on_click(() => this.announceHealth())
      .child(div().id("health-dot").size(DOT_SIZE).rounded(DOT_SIZE).bg(HEALTH_COLORS[this.health] ?? t.dim)
        .when(this.health !== HEALTH_OK, (el) => el.loop("opacity", PULSE)));
    return h_flex().size_full().px(6).gap(3).items_center().bg(t.chrome).border_b(1).border_color(t.border)
      .children(ACTIONS.map(button)).child(dot);
  }
}
