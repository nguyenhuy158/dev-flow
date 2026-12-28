# herdr-mods

Mods for the [Herdr app](https://github.com/herdrdev/herdr-app). They work on macOS and Linux.

## Mods

| Mod | What it does | How to open |
| --- | --- | --- |
| [brand](brand) | Sidebar rail and brand header | layout |
| [calendar](calendar) | Google Calendar panel. Needs setup, see its [README](calendar/README.md) | palette |
| [equalize-panes](equalize-panes) | Make pane sizes equal | palette |
| [fork-agent](fork-agent) | Fork a coding agent session | palette |
| [move-pane](move-pane) | Move an agent pane to another tab or space | palette |
| [pane-menu](pane-menu) | Pane right-click menu | layout |
| [quota](quota) | Quota bars for Codex and Claude | palette or layout |
| [reopen-tab](reopen-tab) | Reopen a closed tab | palette |
| [revive](revive) | Bring back a lost coding agent session, or fork a live one | see below |
| [spaces-plus](spaces-plus) | Spaces list with merged-branch marks | layout |
| [tab-actions](tab-actions) | Buttons for Reopen and Calendar, and a health dot | layout |

"Palette" means: open the command palette and type the mod name. "Layout" means: the mod shows only in a layout that has it, like [dev-flow.json](../herdr-layouts/dev-flow.json).

![The dev-flow layout on Linux, first start](../herdr-layouts/dev-flow.png)

## Install

You need the Herdr app 0.1.21 or newer (`herdr-app --version`), `hc` and `python3` on your PATH.

Run this in the root of this repo. It replaces mods with the same name:

```sh
git pull
APP="${HERDR_APP_HOME:-$HOME/.config/herdr-app}"
mkdir -p "$APP/mods" "$APP/layouts"
for mod in herdr-mods/*/; do
  name=$(basename "$mod")
  rm -rf "$APP/mods/$name"
  cp -R "herdr-mods/$name" "$APP/mods/$name"
done
cp herdr-layouts/dev-flow.json "$APP/layouts/"
```

To install one mod, copy only that folder. Remove the old folder first.

Then switch to the `dev-flow` layout: open the command palette and pick the layout switch. Your old layout does not change.

Check a mod:

```sh
herdr-app check ~/.config/herdr-app/mods/quota
```

## Notes

- `revive` needs Node 20 or newer. Run `node ~/.config/herdr-app/mods/revive/revive.mjs install --bash`, then the same command with `doctor`.
- `quota` reads Codex from the `codex` command. Claude bars need [OpenRig](https://www.npmjs.com/package/@openrig/cli) usage files. Without them they show no data.
- "Copy pane info" on Linux needs `wl-clipboard` or `xclip`.
- `spaces-plus` marks merged branches with the `gh` command. Log in to `gh` first.
- Errors go to `~/.config/herdr-app/logs/mods.log`.

## License

MIT. See the LICENSE file in the root of this repo. Two mods come from other projects:

- `revive`: MIT, from [dmazlum/herdr-revive](https://github.com/dmazlum/herdr-revive). See [its license](revive/LICENSE).
- `spaces-plus`: Apache-2.0, a changed copy of the `spaces` mod in [herdrdev/herdr-app](https://github.com/herdrdev/herdr-app). See [its license](spaces-plus/LICENSE).
