import { View, div, image, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import {
  theme,
  run,
  window,
  shared,
  setShared,
  layout,
} from "herdr";
import {
  SIDEBAR_ID,
  RAIL_MAX_PX,
  DEFAULT_WIDTH_PX,
  MACOS_RAIL_PX,
  OTHER_RAIL_PX,
  MACOS_TRAFFIC_LIGHTS_PX,
  LOGO_PX,
  ICON_PX,
  BUTTON_PX,
} from "./config.js";
import { find } from "./utils.js";

const narrow = () => (find(layout(), SIDEBAR_ID)?.size?.px ?? Infinity) < RAIL_MAX_PX;

function toggleSidebar() {
  const width = find(layout(), SIDEBAR_ID)?.size?.px;
  if (!narrow()) setShared("sidebar.width", width);
  setShared("sidebar.collapsed", !narrow());
  const railPx = window()?.platform === "macos" ? MACOS_RAIL_PX : OTHER_RAIL_PX;
  run("layout.resize", { id: SIDEBAR_ID, px: narrow() ? (shared("sidebar.width") ?? DEFAULT_WIDTH_PX) : railPx });
}

export default class Brand extends View {
  button(id, icon, action) {
    const t = theme();
    return div().id(id).size(BUTTON_PX).flex_none().flex().items_center().justify_center().rounded(6).text_color(t.muted)
      .hover(s => s.bg(t.hover).text_color(t.foreground))
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation()).on_click(action)
      .child(svg(`mods/brand/${icon}.svg`).size(ICON_PX));
  }

  render() {
    const t = theme();
    const collapsed = narrow();
    const onMacRail = collapsed && window()?.platform === "macos";
    return h_flex().size_full().bg(t.chrome).pl(collapsed ? 6 : 14).pr(10).gap(4).items_center()
      .when(window()?.platform === "macos" && !window()?.fullscreen && !collapsed, el => el.pl(MACOS_TRAFFIC_LIGHTS_PX))
      .when(!collapsed, el => el.child(h_flex().flex_1().items_center().child(image("mods/brand/logo.svg").size(LOGO_PX))))
      .when(!collapsed, el => el.child(this.button("search", "search", () => run("mod.open", { name: "picker" }))))
      .when(!onMacRail, el => el.child(this.button("sidebar-toggle", "sidebar", toggleSidebar)));
  }
}
