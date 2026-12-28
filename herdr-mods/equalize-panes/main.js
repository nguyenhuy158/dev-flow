import { View, div } from "gpui-kit";
import { appHome, checking, closeOverlay, focused, props, spaces, theme } from "herdr";
import { exec, notify } from "./log.js";
import { FAILED, MACHINE_FLAG, MESSAGES, NO_TAB, PYTHON, SCRIPT, TITLE, WARNING, WORKING } from "./config.js";

const machineOf = (tab) => spaces().find((space) => space.tabs.some((candidate) => candidate.id === tab))?.machine;

async function equalize(tab) {
  if (!tab) return { body: NO_TAB, level: WARNING };
  const machine = machineOf(tab);
  const result = await exec(PYTHON, [`${appHome()}/${SCRIPT}`, tab, ...(machine ? [MACHINE_FLAG, machine] : [])]);
  return MESSAGES[result.stdout.trim()] ?? { body: result.stderr.trim() || FAILED, level: WARNING };
}

export default class EqualizePanes extends View {
  init(_props, cx) {
    if (checking()) return;
    const tab = focused()?.tab;
    cx.spawn(async () => {
      const message = await equalize(tab).catch((error) => ({ body: String(error?.message ?? error), level: WARNING }));
      notify({ title: TITLE, ...message });
      closeOverlay(props()?.overlay);
    });
  }

  render() {
    const t = theme();
    return div().size_full().bg(t.chrome).p(16).text_size(13).text_color(t.foreground).child(WORKING);
  }
}
