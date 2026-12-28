import { View, div, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { run, props, closeOverlay, theme, keys, terminals, spaces, panes, window } from "herdr";
import { exec, notify } from "./log.js";
import { RIGHT_CLICK_LABEL, RIGHT_CLICK_PROGRAM, COPY_INFO, COPY_SCRIPT, SHELL, SHELL_FLAGS, ICON_DIR, ICON_COPY, OPEN_MOD, TAB_TARGET, MACOS, MAC_KEYS, OTHER_KEYS, COPY_FAILED, EQUALIZE_MOD, EQUALIZE_LABEL, ICON_EQUALIZE } from "./config.js";
import { paneInfo, shortcutLabel } from "./utils.js";

const tabItems = (target) => [
  ["Rename", "tab.rename", { id: target.id }],
  ["New tab", "tab.new", { space: target.space }],
  ["Close", "tab.close", { id: target.id }],
];

function items() {
  const tg = props()?.target ?? {};
  if (props()?.tab === TAB_TARGET) return tabItems(tg);
  const all = terminals();
  const term = all.find((t) => t.address === tg.terminal);
  const parent = term?.parent && all.find((t) => t.address === term.parent);
  const toProgram = term?.labels?.[RIGHT_CLICK_LABEL] === RIGHT_CLICK_PROGRAM;
  const inTab = panes().some((pane) => pane.pane === tg.pane);
  return [
    ["Copy pane info", COPY_INFO, {}],
    ...(inTab
      ? [
          ["Rename", "pane.rename", { pane: tg.pane }],
          ["Split right", "pane.split", { direction: "right", pane: tg.pane }],
          ["Split down", "pane.split", { direction: "down", pane: tg.pane }],
          [EQUALIZE_LABEL, OPEN_MOD, { name: EQUALIZE_MOD }],
          ["Zoom", "pane.zoom", { pane: tg.pane }],
        ]
      : []),
    ...(term
      ? [
          toProgram
            ? ["Use Herdr right-click menu", "terminal.right_click", { terminal: term.address, to: "menu" }]
            : ["Send right-clicks to pane", "terminal.right_click", { terminal: term.address, to: "program" }],
        ]
      : []),
    ...(parent ? [[`Send back to ${parent.name || parent.address}`, "terminal.park", { terminal: term.address }]] : []),
    ...(inTab ? [["Close pane", "pane.close", { pane: tg.pane }]] : []),
  ];
}

function targetInfo() {
  const tg = props()?.target ?? {};
  const pane = panes().find((p) => p.pane === tg.pane) ?? { pane: tg.pane };
  const term = terminals().find((t) => t.address === tg.terminal);
  const space = spaces().find((s) => s.tabs.some((t) => t.id === pane.tab));
  const tab = space?.tabs.find((t) => t.id === pane.tab);
  return paneInfo({ pane, term, space, tab });
}

async function copyInfo() {
  const text = targetInfo();
  const copied = await exec(SHELL, [SHELL_FLAGS, COPY_SCRIPT, SHELL, text]).catch(() => null);
  if (copied?.code === 0) notify({ title: "Pane info copied", body: text.split("\n")[0], level: "success" });
  else notify({ title: "Could not copy pane info", body: copied?.stderr || COPY_FAILED, level: "error" });
}

function icon(command, args) {
  if (command === COPY_INFO) return ICON_COPY;
  if (command === OPEN_MOD && args.name === EQUALIZE_MOD) return ICON_EQUALIZE;
  const name = command.endsWith(".close") ? "x" : command.endsWith(".rename") ? "square-pen" : command.endsWith(".new") ? "plus" : command === "pane.split" ? (args.direction === "down" ? "panel-bottom" : "panel-right") : command === "pane.zoom" ? "square" : "terminal";
  return `${ICON_DIR}/${name}.svg`;
}

function shortcut(name, args) {
  const value = args && Object.values(args)[0];
  const names = window()?.platform === MACOS ? MAC_KEYS : OTHER_KEYS;
  return shortcutLabel(keys().find((b) => b.section === "global" && (b.action === name || b.action === `${name}:${value}`))?.keys, names);
}

export default class PaneMenu extends View {
  init(_props, cx) {
    this.at = 0;
    this.handle = cx.focus_handle();
    this.handle.focus();
  }

  choose(i) {
    const it = items()[i];
    if (!it) return;
    closeOverlay(props()?.overlay);
    if (it[1] === COPY_INFO) copyInfo();
    else run(it[1], it[2]);
  }

  render() {
    const t = theme();
    const list = items();
    return v_flex()
      .id("pane-menu")
      .track_focus(this.handle)
      .w_full()
      .min_h(0)
      .p(5)
      .bg(t.popover)
      .text_size(12.8)
      .on_key_down((e, cx) => {
        if (e.key === "down") this.at = (this.at + 1) % list.length;
        else if (e.key === "up") this.at = (this.at + list.length - 1) % list.length;
        else if (e.key === "enter") this.choose(this.at);
        else if (e.key === "escape") closeOverlay(props().overlay);
        else return;
        cx.notify();
      })
      .children(
        list.map((it, i) =>
          v_flex()
            .when(i === 1 || (i > 0 && it[1].endsWith(".close")), (el) => el.child(div().mx(7).my(4).h(1).bg(t.border)))
            .child(
              h_flex()
                .id(`mi-${i}`)
                .h(31)
                .px(8)
                .gap(9)
                .rounded(7)
                .items_center()
                .justify_between()
                .text_color(t.foreground)
                .when(i === this.at, (el) => el.bg(t.selected))
                .hover((s) => s.bg(t.hover))
                .on_click(() => this.choose(i))
                .child(svg(icon(it[1], it[2])).size(14).flex_none().text_color(t.muted))
                .child(div().flex_1().child(it[0]))
                .child(div().text_size(11).text_color(t.dim).child(shortcut(it[1], it[2]))),
            ),
        ),
      );
  }
}
