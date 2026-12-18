import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex, ScrollHandle } from "gpui-base";
import { checking, closeOverlay, exec, notify, props, run, setShared, shared, theme } from "herdr";

const SHELL = "zsh";
const SHELL_FLAGS = "-lc";
const JSON_START = "{";
const OPEN_COMMAND = "open";
const COPY_COMMAND = 'printf %s "$1" | pbcopy';
const COPY_SHELL = "sh";
const COPY_SHELL_FLAGS = "-c";
const COPY_SHELL_NAME = "copy";
const AGENT_ARGV = ["claude"];
const REFOCUS_MS = 600;
const KEY_CLOSE = ["escape", "q"];
const KEY_REFRESH = "r";
const DEFAULT_TIMEOUT_MS = 60000;
const STALE_MS = 20000;
const ACTION_FRESH_MS = 120000;
const TICK_MS = 15000;
const NOTICE_TIMEOUT_MS = 6000;
const LOADING = "Loading…";
const CONFIRM_SUFFIX = "?";
const CACHE_PREFIX = "overlay.cache.";
const SAFE_URL = /^https?:\/\/[^\s]+$/;
const ICON_DIR = "mods/status-plus";
const ICON_SIZE = 14;
const ACTION_ICONS = {
  Open: `${ICON_DIR}/external-link.svg`,
  "Review gate": `${ICON_DIR}/external-link.svg`,
  "Open rule": `${ICON_DIR}/external-link.svg`,
  Deploy: `${ICON_DIR}/rocket.svg`,
  "Rerun failed": `${ICON_DIR}/rotate-ccw.svg`,
  Investigate: "mods/workspace-chrome/search.svg",
  "Copy URL": `${ICON_DIR}/copy.svg`,
  "Copy name": `${ICON_DIR}/copy.svg`,
  Request: `${ICON_DIR}/send.svg`,
};
const ICON_REFRESH = `${ICON_DIR}/refresh-cw.svg`;
const ICON_BACK = `${ICON_DIR}/arrow-left.svg`;
const KIND_OPEN = "open";
const KIND_COPY = "copy";
const KIND_AGENT = "agent";
const KIND_SHELL = "shell";
const KIND_VIEW = "view";
const VIEW_TIMEOUT_MS = 150000;
const WORKING = "Working…";
const BACK_LABEL = "Back";
const MS_PER_SECOND = 1000;
const SECONDS_PER_MINUTE = 60;
const MINUTES_PER_HOUR = 60;
const HOURS_PER_DAY = 24;

export function toneColor(t, tone) {
  if (tone === "bad") return t.ansi1;
  if (tone === "warn") return t.ansi3;
  if (tone === "ok") return t.ansi2;
  if (tone === "run") return t.accent;
  return t.dim;
}

export async function runScript(command, timeout = DEFAULT_TIMEOUT_MS) {
  const args = Array.isArray(command)
    ? [SHELL_FLAGS, 'exec "$@"', "herdr-helper", ...command]
    : [SHELL_FLAGS, command];
  const result = await exec(SHELL, args, { timeout });
  if (result.code !== 0) {
    throw new Error(result.stderr.trim() || `Helper exited with code ${result.code}`);
  }
  return JSON.parse(result.stdout.slice(result.stdout.indexOf(JSON_START)));
}

export function readCache(key) {
  return shared(CACHE_PREFIX + key) ?? null;
}

export async function refreshCache(key, fetcher) {
  const data = await fetcher();
  if (!data?.error) setShared(CACHE_PREFIX + key, { at: Date.now(), data });
  return data;
}

export function isStale(cached) {
  return !cached || Date.now() - cached.at > STALE_MS;
}

export function formatAge(at) {
  const seconds = Math.floor((Date.now() - at) / MS_PER_SECOND);
  if (seconds < SECONDS_PER_MINUTE) return "just now";
  const minutes = Math.floor(seconds / SECONDS_PER_MINUTE);
  if (minutes < MINUTES_PER_HOUR) return `${minutes}m ago`;
  const hours = Math.floor(minutes / MINUTES_PER_HOUR);
  return hours < HOURS_PER_DAY ? `${hours}h ago` : `${Math.floor(hours / HOURS_PER_DAY)}d ago`;
}

export function makeListOverlay(config) {
  return class ListOverlay extends View {
    init(_props, cx) {
      const cached = readCache(config.id);
      this.data = cached?.data ?? null;
      this.updatedAt = cached?.at ?? null;
      this.error = null;
      this.loading = false;
      this.confirming = null;
      this.sub = null;
      this.handle = cx.focus_handle();
      this.scroll = ScrollHandle.new();
      this.handle.focus();
      cx.timer.after(REFOCUS_MS, () => this.handle.focus());
      if (checking()) return;
      cx.timer.every(TICK_MS, (cx) => {
        if (config.autoRefresh && !this.sub && isStale(readCache(config.id))) this.load(cx);
        cx.notify();
      });
      if (isStale(cached)) this.load(cx);
    }

    load(cx) {
      if (this.loading) return;
      this.loading = true;
      cx.notify();
      cx.spawn(async (cx) => {
        try {
          const data = await refreshCache(config.id, () => runScript(config.command, config.timeout));
          this.error = data.error ?? null;
          if (!data.error) {
            this.data = data;
            this.updatedAt = Date.now();
          }
        } catch (error) {
          this.error = String(error?.message ?? error);
        }
        this.loading = false;
        cx.notify();
      });
    }

    perform(action, cx) {
      if (action.kind === KIND_OPEN) {
        if (!SAFE_URL.test(action.url ?? "")) {
          notify({ title: config.title, body: "Refused to open a non-http(s) link", level: "error", timeout: NOTICE_TIMEOUT_MS });
          return;
        }
        closeOverlay(props()?.overlay);
        exec(OPEN_COMMAND, [action.url]);
      } else if (action.kind === KIND_COPY) {
        exec(COPY_SHELL, [COPY_SHELL_FLAGS, COPY_COMMAND, COPY_SHELL_NAME, action.text]);
        notify({ title: config.title, body: action.done ?? "Copied", level: "info", timeout: NOTICE_TIMEOUT_MS });
      } else if (action.kind === KIND_AGENT) {
        closeOverlay(props()?.overlay);
        run("tab.new", { name: action.name, folder: action.folder, argv: AGENT_ARGV, task: action.task });
      } else if (action.kind === KIND_VIEW) {
        this.sub = { title: action.title ?? config.title, rows: [], loading: true };
        cx.notify();
        cx.spawn(async (cx) => {
          let next;
          try {
            const data = await runScript(action.command, VIEW_TIMEOUT_MS);
            next = data.error
              ? { title: action.title ?? config.title, rows: [{ key: "error", tone: "bad", title: data.error, subtitle: "", trailing: "", actions: [] }], loading: false }
              : { ...data, loading: false };
          } catch (error) {
            next = { title: action.title ?? config.title, rows: [{ key: "error", tone: "bad", title: String(error?.message ?? error), subtitle: "", trailing: "", actions: [] }], loading: false };
          }
          this.sub = next;
          cx.notify();
        });
      } else if (action.kind === KIND_SHELL) {
        cx.spawn(async (cx) => {
          const result = await exec(SHELL, [SHELL_FLAGS, action.command], { timeout: DEFAULT_TIMEOUT_MS });
          const failed = result.code !== 0;
          notify({
            title: config.title,
            body: failed ? String(result.stderr).slice(0, 200) || "Failed" : action.done ?? "Done",
            level: failed ? "error" : "info",
            timeout: NOTICE_TIMEOUT_MS,
          });
          this.load(cx);
        });
      }
    }

    canAct() {
      return !this.loading && !this.error && this.updatedAt !== null && Date.now() - this.updatedAt < ACTION_FRESH_MS;
    }

    leaveSub(cx) {
      this.sub = null;
      this.confirming = null;
      this.load(cx);
    }

    press(row, action, cx) {
      const guarded = action.kind === KIND_SHELL || action.kind === KIND_VIEW;
      if (guarded && !this.sub && !this.canAct()) {
        notify({ title: config.title, body: "Refresh first: the list is loading, failed or older than 2 minutes", level: "warning", timeout: NOTICE_TIMEOUT_MS });
        return;
      }
      const id = `${row.key}:${action.label}`;
      if (action.confirm && this.confirming !== id) {
        this.confirming = id;
        cx.notify();
        return;
      }
      this.confirming = null;
      this.perform(action, cx);
    }

    button(row, action, t) {
      const id = `${row.key}:${action.label}`;
      const asking = this.confirming === id;
      const locked = (action.kind === KIND_SHELL || action.kind === KIND_VIEW) && !this.sub && !this.canAct();
      const icon = ACTION_ICONS[action.label];
      const iconOnly = Boolean(icon) && !asking;
      return div().id(`${config.id}-${id}`).px(iconOnly ? 6 : 8).py(iconOnly ? 4 : 3).rounded(6).text_size(11).flex_none()
        .flex().items_center().justify_center()
        .border_1().border_color(asking ? t.ansi3 : t.input).text_color(asking ? t.ansi3 : locked ? t.dim : t.muted)
        .cursor_pointer().hover((s) => s.bg(t.hover))
        .when(iconOnly, (el) => el.tooltip(action.label))
        .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
        .on_click((_e, cx) => this.press(row, action, cx))
        .child(asking ? `${action.label}${CONFIRM_SUFFIX}` : iconOnly ? svg(icon).size(ICON_SIZE) : action.label);
    }

    row(row, t) {
      const actions = row.actions ?? [];
      return h_flex().id(`${config.id}-${row.key}`).w_full().px(10).py(8).gap(8).items_center().rounded(6)
        .child(div().size(8).flex_none().rounded_full().bg(toneColor(t, row.tone)))
        .child(v_flex().flex_1().min_w(0).gap(2)
          .child(div().text_size(13).text_color(t.foreground).truncate().child(row.title))
          .child(div().text_size(11).text_color(t.muted).truncate().child(row.subtitle)))
        .child(div().text_size(11).text_color(t.dim).flex_none().child(row.trailing ?? ""))
        .children(actions.map((action) => this.button(row, action, t)));
    }

    status(t) {
      const age = this.updatedAt ? `Updated ${formatAge(this.updatedAt)}` : "Not updated yet";
      const note = this.loading ? " · refreshing…" : "";
      const refresh = div().id(`${config.id}-refresh`).px(8).py(3).rounded(6).text_size(11).flex_none()
        .border_1().border_color(t.input).text_color(this.loading ? t.dim : t.muted)
        .when(!this.loading, (el) => el.cursor_pointer().hover((s) => s.bg(t.hover)).on_click((_e, cx) => this.load(cx)))
        .flex().items_center().justify_center().tooltip("Refresh (r)")
        .child(svg(ICON_REFRESH).size(ICON_SIZE));
      return h_flex().px(10).pb(8).gap(8).items_center()
        .child(div().flex_1().text_size(11).text_color(t.muted).child(`${age}${note}`))
        .child(refresh);
    }

    renderSub(t) {
      const back = div().id(`${config.id}-back`).px(8).py(3).rounded(6).text_size(11).flex_none()
        .border_1().border_color(t.input).text_color(t.muted)
        .cursor_pointer().hover((s) => s.bg(t.hover))
        .on_click((_e, cx) => this.leaveSub(cx))
        .flex().items_center().justify_center().tooltip(BACK_LABEL)
        .child(svg(ICON_BACK).size(ICON_SIZE));
      const body = this.sub.loading
        ? [div().px(10).text_size(12).text_color(t.muted).child(WORKING)]
        : this.sub.rows.map((row) => this.row(row, t));
      return v_flex().id(`${config.id}-sub`).track_focus(this.handle).track_scroll(this.scroll)
        .on_key_down((event, cx) => {
          if (KEY_CLOSE.includes(event.key)) {
            this.leaveSub(cx);
            cx.stop_propagation();
          }
        })
        .size_full().bg(t.chrome).p(12).gap(4).overflow_y_scrollbar()
        .child(div().px(10).pb(6).text_size(15).font_semibold().text_color(t.foreground).child(this.sub.title))
        .child(h_flex().px(10).pb(8).child(back))
        .children(body);
    }

    render() {
      const t = theme();
      if (this.sub) return this.renderSub(t);
      const rows = this.data?.rows ?? [];
      const banner = this.error ? [div().px(10).pb(6).text_size(12).text_color(t.blocked).child(this.error)] : [];
      const body = this.data === null
        ? [div().px(10).text_size(12).text_color(t.muted).child(this.error ? "No data" : LOADING)]
        : rows.length === 0
          ? [div().px(10).text_size(12).text_color(t.muted).child(config.empty)]
          : rows.map((row) => this.row(row, t));
      return v_flex().id(config.id).track_focus(this.handle).track_scroll(this.scroll)
        .on_key_down((event, cx) => {
          if (KEY_CLOSE.includes(event.key)) {
            closeOverlay(props()?.overlay);
            cx.stop_propagation();
          } else if (event.key === KEY_REFRESH) {
            this.load(cx);
            cx.stop_propagation();
          }
        })
        .size_full().bg(t.chrome).p(12).gap(4).overflow_y_scrollbar()
        .child(div().px(10).pb(6).text_size(15).font_semibold().text_color(t.foreground).child(config.title))
        .child(div().px(10).pb(4).text_size(11).text_color(t.muted).child(config.hint))
        .child(this.status(t))
        .children(banner)
        .children(body);
    }
  };
}
