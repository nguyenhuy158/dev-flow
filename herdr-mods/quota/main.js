import { View, div, image } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import { appHome, theme, checking, layout } from "herdr";
import { exec, logError } from "./log.js";
import {
  BAR_HEIGHT,
  RING_SIZE,
  DOT_SIZE,
  DOT_COUNT,
  FULL_PERCENT,
  CHIP_PADDING_X,
  CHIP_PADDING_Y,
  CHIP_RADIUS,
  CRIT_PERCENT,
  ICON_SIZE,
  NAME_WIDTH,
  NO_DATA,
  PANEL_GAP,
  PANEL_PADDING,
  PROVIDER_GAP,
  PROVIDERS,
  QUOTA_SCRIPT,
  REFRESH_MS,
  ROW_GAP,
  WINDOW_LIST_GAP,
  WARN_PERCENT,
} from "./config.js";
import { compactQuota, quotaSummary, quotaHelperError, quotaWindowLabel, quotaWindowName } from "./utils.js";

function barColor(t, percent) {
  if (percent >= CRIT_PERCENT) return t.ansi1;
  return percent >= WARN_PERCENT ? t.ansi3 : t.ansi2;
}

const DIAMETER_FACTOR = 2;
const radius = (RING_SIZE - DOT_SIZE) / DIAMETER_FACTOR;
const ringPoints = Array.from({ length: DOT_COUNT }, (_, index) => {
  const angle = DIAMETER_FACTOR * Math.PI * index / DOT_COUNT;
  return { x: radius * (1 + Math.sin(angle)), y: radius * (1 - Math.cos(angle)) };
});

export default class Quota extends View {
  init(_props, cx) {
    this.data = null;
    this.error = null;
    if (checking()) return;
    cx.timer.every(REFRESH_MS, (cx) => this.refresh(cx));
    this.refresh(cx);
  }

  refresh(cx) {
    cx.spawn(async (cx) => {
      try {
        const result = await exec("python3", [`${appHome()}/${QUOTA_SCRIPT}`, "--json"]);
        if (result.code !== 0) {
          throw new Error(quotaHelperError(result));
        }
        this.data = JSON.parse(result.stdout);
        this.error = null;
      } catch (error) {
        logError("refresh", error);
        this.error = String(error);
      }
      cx.notify();
    });
  }

  windowRow(t, window) {
    const percent = Math.min(window.percent, FULL_PERCENT);
    return h_flex().items_center().gap(ROW_GAP).text_size(12)
      .child(div().w(NAME_WIDTH).text_color(t.muted).child(quotaWindowName(window)))
      .child(
        div().flex_1().h(BAR_HEIGHT).rounded(BAR_HEIGHT).bg(t.raised).child(
          div().h(BAR_HEIGHT).w(`${percent}%`).rounded(BAR_HEIGHT).bg(barColor(t, window.percent)),
        ),
      )
      .child(div().text_color(t.foreground).child(quotaWindowLabel(window)));
  }

  providerBlock(t, provider) {
    const windows = this.data?.[provider.key]?.windows ?? [];
    const rows = windows.length
      ? windows.map((window) => this.windowRow(t, window))
      : [div().text_size(12).text_color(t.dim).child(NO_DATA)];
    return h_flex().id(provider.key).items_start().gap(PROVIDER_GAP)
      .tooltip(quotaSummary(provider, windows, this.error).tooltip)
      .px(CHIP_PADDING_X).py(CHIP_PADDING_Y).rounded(CHIP_RADIUS).border_1().border_color(t.border)
      .child(image(provider.icon).w(ICON_SIZE).h(ICON_SIZE).flex_none())
      .child(v_flex().flex_1().gap(WINDOW_LIST_GAP).children(rows));
  }

  providerRing(t, provider) {
    const windows = this.data?.[provider.key]?.windows ?? [];
    const { percent, dots, tooltip } = quotaSummary(provider, windows, this.error);
    const color = barColor(t, percent);
    const track = this.error ? t.ansi1 : t.border;
    const ring = h_flex().relative().size(RING_SIZE).flex_none().items_center().justify_center()
      .child(image(provider.icon).size(ICON_SIZE))
      .children(ringPoints.map(({ x, y }, index) =>
        div().absolute().left(x).top(y).size(DOT_SIZE).rounded(DOT_SIZE).bg(index < dots ? color : track),
      ));
    return h_flex().id(provider.key).w_full().flex_1().items_center().justify_center()
      .tooltip(tooltip).child(ring);
  }

  render(_cx) {
    const t = theme();
    const root = v_flex().size_full().justify_end().p(PANEL_PADDING).gap(PANEL_GAP);
    if (compactQuota(layout())) {
      return root.p(0).gap(0).children(PROVIDERS.map((provider) => this.providerRing(t, provider)));
    }
    if (this.error) return root.child(div().text_size(12).text_color(t.ansi1).child(this.error));
    return root.children(PROVIDERS.map((provider) => this.providerBlock(t, provider)));
  }
}
