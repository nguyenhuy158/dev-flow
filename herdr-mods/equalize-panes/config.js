export const PYTHON = "python3";
export const SCRIPT = "mods/equalize-panes/equalize_panes.py";
export const MACHINE_FLAG = "--machine";
export const TITLE = "Equalize panes";
export const WORKING = "Equalizing panes…";
export const SUCCESS = "success";
export const WARNING = "warning";
export const FAILED = "Could not equalize the panes";
export const NO_TAB = "No tab to equalize";
export const MESSAGES = {
  equalized: { body: "Panes equalized", level: SUCCESS },
  already_even: { body: "Panes are already even", level: SUCCESS },
  one_pane: { body: "Nothing to equalize: the tab has one pane", level: WARNING },
};
