import { View, div, svg } from "gpui-kit";
import { h_flex, v_flex, InputState, Input } from "gpui-base";
import { appHome, checking, props, run, theme, window } from "herdr";
import { exec, logError } from "./log.js";
import {
  ACCENT_BAR_HEIGHT_TIMED,
  ACCENT_BAR_WIDTH,
  ACCOUNT_COLOR_INDEXES,
  BANNER_HEIGHT,
  BUTTON_RADIUS,
  BUTTON_SIZE,
  CALENDAR_SCRIPT,
  CELL_GAP,
  CELL_HEIGHT,
  CELL_RADIUS,
  CHIP_PADDING_X,
  CHIP_PADDING_Y,
  CHIP_RADIUS,
  CONFIRM_DECLINE_LABEL,
  CONFIRM_DELETE_LABEL,
  CONFIRM_MS,
  DAYS_AHEAD,
  DAY_BADGE_SIZE,
  DETAIL_GAP,
  DOCK_ID,
  DOT_SIZE,
  FORM_FIELDS,
  GUEST_CAP,
  GUEST_STATUS,
  ICONS,
  HEADER_PADDING_X,
  HEADER_PADDING_Y,
  HIDE_COMMAND,
  ICON_SIZE,
  INPUT_HEIGHT,
  INPUT_PADDING_X,
  INPUT_RADIUS,
  MODE_AGENDA,
  MODE_MONTH,
  MONTH_DOT_CAP,
  NO_ACCOUNT_HINT,
  NO_EVENTS,
  HTTPS_PREFIX,
  OPEN_SCRIPT,
  OPEN_SHELL,
  OPEN_SHELL_FLAGS,
  ORGANIZER_LABEL,
  PANEL_GAP,
  PANEL_PADDING,
  PANEL_RADIUS,
  REFRESH_MS,
  RETRY_MS,
  RESPONSE_ACCEPTED,
  RESPONSE_DECLINED,
  RESPONSE_TENTATIVE,
  ROW_GAP,
  ROW_PADDING,
  ROW_RADIUS,
  RSVP_LABELS,
  SMALL_TEXT_SIZE,
  STATUS_PENDING,
  TEXT_SIZE,
  TIME_ARROW_SIZE,
  TIME_COLUMN_WIDTH,
  TINY_TEXT_SIZE,
  TODAY_LABEL,
  VIEW_FORM,
  VIEW_LIST,
  WEEKDAY_HEADS,
} from "./config.js";
import {
  accountLabel,
  addMonths,
  canEdit,
  capGuests,
  clock12,
  dayHeading,
  eventKey,
  eventsOnDay,
  fieldsFromEvent,
  fullDay,
  gridDays,
  groupByDay,
  guestName,
  helperError,
  localDate,
  monthStart,
  monthTitle,
  parseEmails,
  spanLabel,
  timeLabel,
  validateFields,
  visibleEvents,
} from "./utils.js";

function logUi(message) {
  exec("python3", [`${appHome()}/${CALENDAR_SCRIPT}`, "log", "--message", message]).catch(() => {});
}

function clickable(element, handler, label) {
  return element.cursor_pointer()
    .on_mouse_down("left", (_e, cx) => cx.stop_propagation())
    .on_click((event, cx) => {
      cx.stop_propagation();
      logUi(`click ${label}`);
      handler(event, cx);
    });
}

export default class Calendar extends View {
  init(_props, cx) {
    this.events = [];
    this.accounts = [];
    this.errors = {};
    this.error = null;
    this.loading = false;
    this.hidden = new Set();
    const today = localDate(new Date());
    this.mode = props()?.mode === MODE_MONTH ? MODE_MONTH : MODE_AGENDA;
    this.anchor = monthStart(today);
    this.selectedDay = today;
    this.view = VIEW_LIST;
    this.editing = null;
    this.formAccount = null;
    this.pending = null;
    this.expanded = null;
    this.retrying = false;
    this.inputs = {};
    for (const field of FORM_FIELDS) {
      this.inputs[field.key] = InputState.new({ placeholder: field.placeholder });
      this.inputs[field.key].on("submit", (_e, cx) => this.save(cx));
    }
    if (checking()) return;
    cx.timer.every(REFRESH_MS, (cx) => {
      if (window()?.visible !== false) this.refresh(cx);
    });
    this.refresh(cx);
  }

  async invoke(args) {
    const result = await exec("python3", [`${appHome()}/${CALENDAR_SCRIPT}`, ...args]);
    if (result.code !== 0) throw new Error(helperError(result));
    return JSON.parse(result.stdout);
  }

  range() {
    if (this.mode === MODE_MONTH) {
      const days = gridDays(this.anchor);
      return { start: days[0], count: days.length };
    }
    return { start: localDate(new Date()), count: DAYS_AHEAD };
  }

  async load() {
    const { start, count } = this.range();
    const data = await this.invoke(["list", "--start", start, "--days", String(count)]);
    const failed = new Set(Object.keys(data.errors));
    const stale = this.events.filter((event) => failed.has(event.account));
    this.events = [...data.events, ...stale];
    this.accounts = data.accounts;
    this.errors = data.errors;
  }

  refresh(cx) {
    cx.spawn(async (cx) => {
      this.loading = true;
      cx.notify();
      try {
        await this.load();
        this.error = null;
      } catch (error) {
        logError("calendar", error);
        this.error = String(error);
      }
      this.loading = false;
      cx.notify();
      if ((Object.keys(this.errors).length || this.error) && !this.retrying) {
        this.retrying = true;
        cx.timer.after(RETRY_MS, (cx) => {
          this.retrying = false;
          this.refresh(cx);
        });
      }
    });
  }

  act(cx, args) {
    cx.spawn(async (cx) => {
      try {
        await this.invoke(args);
        this.view = VIEW_LIST;
        await this.load();
        this.error = null;
      } catch (error) {
        logError("calendar", error);
        this.error = String(error);
      }
      cx.notify();
    });
  }

  respond(cx, event, response) {
    this.act(cx, ["rsvp", "--account", event.account, "--id", event.id, "--response", response]);
  }

  remove(cx, event) {
    this.act(cx, ["delete", "--account", event.account, "--id", event.id]);
  }

  confirmed(key, action) {
    return (_e, cx) => {
      if (this.pending === key) {
        this.pending = null;
        action(cx);
      } else {
        this.pending = key;
        cx.timer.after(CONFIRM_MS, (cx) => {
          if (this.pending === key) {
            this.pending = null;
            cx.notify();
          }
        });
      }
      cx.notify();
    };
  }

  openForm(event, cx) {
    const fields = fieldsFromEvent(event, this.mode === MODE_MONTH ? this.selectedDay : localDate(new Date()));
    for (const field of FORM_FIELDS) this.inputs[field.key].set_value(fields[field.key]);
    this.editing = event;
    this.formAccount = event ? event.account : this.accounts[0] ?? null;
    this.error = null;
    this.view = VIEW_FORM;
    this.inputs.title.focus();
    cx.notify();
  }

  closeForm(cx) {
    this.view = VIEW_LIST;
    this.error = null;
    cx.notify();
  }

  save(cx) {
    const fields = {};
    for (const field of FORM_FIELDS) fields[field.key] = this.inputs[field.key].value().trim();
    const problem = validateFields(fields) ?? (this.formAccount ? null : "Pick an account");
    if (problem) {
      this.error = problem;
      cx.notify();
      return;
    }
    const payload = JSON.stringify({ ...fields, attendees: parseEmails(fields.attendees) });
    const target = this.editing ? ["update", "--id", this.editing.id] : ["create"];
    this.act(cx, [...target, "--account", this.formAccount, "--fields", payload]);
  }

  accountColor(t, account) {
    const slot = Math.max(this.accounts.indexOf(account), 0);
    return t[`ansi${ACCOUNT_COLOR_INDEXES[slot % ACCOUNT_COLOR_INDEXES.length]}`];
  }

  iconButton(t, id, icon, tip, onClick, color) {
    return clickable(h_flex().id(id).w(BUTTON_SIZE).h(BUTTON_SIZE).flex_none().items_center().justify_center()
      .rounded(BUTTON_RADIUS).hover((s) => s.bg(t.raised)).tooltip(tip)
      .child(svg(icon).size(ICON_SIZE).text_color(color ?? t.muted)), onClick, id);
  }

  confirmButton(t, id, label, onClick) {
    return clickable(h_flex().id(id).h(BUTTON_SIZE).px(CHIP_PADDING_X).flex_none().items_center().rounded(BUTTON_RADIUS)
      .bg(t.ansi1).text_size(SMALL_TEXT_SIZE).text_color(t.background).child(label), onClick, id);
  }

  responseButton(t, event, key, icon, tip, response, activeColor) {
    const active = event.self_status === response;
    const id = `${key}:${event.account}:${event.id}`;
    if (response === RESPONSE_DECLINED && this.pending === id) {
      return this.confirmButton(t, id, CONFIRM_DECLINE_LABEL, this.confirmed(id, (cx) => this.respond(cx, event, response)));
    }
    const onClick = response === RESPONSE_DECLINED
      ? this.confirmed(id, (cx) => this.respond(cx, event, response))
      : (_e, cx) => this.respond(cx, event, response);
    return this.iconButton(t, id, icon, tip, onClick, active ? activeColor : t.muted);
  }

  rsvpButtons(t, event) {
    return [
      this.responseButton(t, event, "yes", ICONS.check, "Accept", RESPONSE_ACCEPTED, t.ansi2),
      this.responseButton(t, event, "maybe", ICONS.maybe, "Maybe", RESPONSE_TENTATIVE, t.ansi3),
      this.responseButton(t, event, "no", ICONS.x, "Decline", RESPONSE_DECLINED, t.ansi1),
    ];
  }

  manageButtons(t, event) {
    const actions = [];
    if (canEdit(event)) {
      actions.push(this.iconButton(t, `edit:${eventKey(event)}`, ICONS.edit, "Edit", (_e, cx) => this.openForm(event, cx)));
    }
    const deleteId = `del:${eventKey(event)}`;
    actions.push(this.pending === deleteId
      ? this.confirmButton(t, deleteId, CONFIRM_DELETE_LABEL, this.confirmed(deleteId, (cx) => this.remove(cx, event)))
      : this.iconButton(t, deleteId, ICONS.trash, "Delete", this.confirmed(deleteId, (cx) => this.remove(cx, event))));
    return actions;
  }

  rowActions(t, event) {
    const row = h_flex().gap(2).flex_none().items_center();
    if (event.self_status === STATUS_PENDING) return row.children(this.rsvpButtons(t, event));
    const answer = RSVP_LABELS[event.self_status];
    if (answer) return row.child(div().text_size(SMALL_TEXT_SIZE).text_color(t[answer.color]).child(answer.text));
    return row.children(this.manageButtons(t, event));
  }

  detailLine(t, event) {
    const parts = [div().flex_none().text_color(this.accountColor(t, event.account)).child(accountLabel(event.account))];
    if (event.location) {
      parts.push(h_flex().gap(4).items_center().min_w(0)
        .child(svg(ICONS.place).size(ICON_SIZE - 2).text_color(t.dim))
        .child(div().truncate().child(event.location)));
    }
    if (event.attendees.length) {
      parts.push(h_flex().gap(4).items_center().flex_none()
        .child(svg(ICONS.people).size(ICON_SIZE - 2).text_color(t.dim))
        .child(div().child(String(event.attendees.length))));
    }
    return h_flex().gap(ROW_GAP).text_size(SMALL_TEXT_SIZE).text_color(t.dim).children(parts);
  }

  openUrl(cx, url) {
    if (!url.startsWith(HTTPS_PREFIX)) return;
    cx.spawn(async () => {
      await exec(OPEN_SHELL, [OPEN_SHELL_FLAGS, OPEN_SCRIPT, OPEN_SHELL, url]);
    });
  }

  guestRow(t, guest) {
    const status = GUEST_STATUS[guest.status] ?? GUEST_STATUS.needsAction;
    return h_flex().gap(6).items_center().min_w(0)
      .child(svg(ICONS[status.icon]).size(ICON_SIZE - 2).text_color(t[status.color]).flex_none())
      .child(div().truncate().text_color(t.foreground).child(guestName(guest)));
  }

  eventDetail(t, event) {
    const { shown, hidden } = capGuests(event.guests, GUEST_CAP);
    const lines = [div().text_color(t.muted).child(`${event.start_date}  ${timeLabel(event)}`)];
    if (event.organizer_name) lines.push(div().text_color(t.muted).child(`${ORGANIZER_LABEL}: ${event.organizer_name}`));
    for (const line of event.description ? event.description.split("\n") : []) {
      lines.push(div().text_color(t.foreground).child(line));
    }
    lines.push(...shown.map((guest) => this.guestRow(t, guest)));
    if (hidden) lines.push(div().text_color(t.dim).child(`+${hidden}`));
    const links = [];
    if (event.meet_link) {
      links.push(this.iconButton(t, `meet:${eventKey(event)}`, ICONS.meet, "Join Meet", (_e, cx) => this.openUrl(cx, event.meet_link)));
    }
    if (event.link) {
      links.push(this.iconButton(t, `gcal:${eventKey(event)}`, ICONS.link, "Open in Google Calendar", (_e, cx) => this.openUrl(cx, event.link)));
    }
    const invited = event.self_status ? this.rsvpButtons(t, event) : [];
    lines.push(h_flex().gap(2).children([...invited, ...this.manageButtons(t, event), ...links]));
    const indent = ROW_PADDING + ACCENT_BAR_WIDTH + ROW_GAP;
    return v_flex().gap(DETAIL_GAP).pl(indent).pr(ROW_PADDING).pb(ROW_PADDING).text_size(SMALL_TEXT_SIZE).children(lines);
  }

  timeColumn(t, event, color) {
    return v_flex().w(TIME_COLUMN_WIDTH).flex_none().items_center().text_size(SMALL_TEXT_SIZE)
      .child(div().text_color(color).child(clock12(event.start_time)))
      .child(svg(ICONS.down).size(TIME_ARROW_SIZE).text_color(t.dim))
      .child(div().text_color(t.muted).child(clock12(event.end_time)));
  }

  eventRow(t, event) {
    const pending = event.self_status === STATUS_PENDING;
    const color = this.accountColor(t, event.account);
    const key = eventKey(event);
    const open = this.expanded === key;
    const head = clickable(h_flex().id(`row:${key}`).gap(ROW_GAP).items_center().p(ROW_PADDING)
      .child(div().w(ACCENT_BAR_WIDTH).h(ACCENT_BAR_HEIGHT_TIMED).flex_none().rounded(ACCENT_BAR_WIDTH).bg(color))
      .child(this.timeColumn(t, event, color))
      .child(v_flex().flex_1().min_w(0).gap(2)
        .child(div().truncate().text_size(TEXT_SIZE).text_color(event.self_status === RESPONSE_DECLINED ? t.dim : t.foreground).child(event.title))
        .child(this.detailLine(t, event)))
      .child(this.rowActions(t, event)), (_e, cx) => {
      this.expanded = open ? null : key;
      cx.notify();
    }, `row:${key}`);
    return v_flex().id(`card:${key}`).rounded(ROW_RADIUS).border_1().border_color(color).bg(pending ? t.raised : t.background)
      .child(head)
      .children(open ? [this.eventDetail(t, event)] : []);
  }

  toggleExpanded(key) {
    return (_e, cx) => {
      this.expanded = this.expanded === key ? null : key;
      cx.notify();
    };
  }

  allDayBanner(t, event) {
    const key = eventKey(event);
    const color = this.accountColor(t, event.account);
    const declined = event.self_status === RESPONSE_DECLINED;
    const answer = RSVP_LABELS[event.self_status];
    const tags = [spanLabel(event), event.self_status === STATUS_PENDING ? "?" : answer?.text ?? ""].filter(Boolean);
    const head = clickable(h_flex().id(`row:${key}`).gap(ROW_GAP).items_center().h(BANNER_HEIGHT).px(ROW_PADDING)
      .rounded(ROW_RADIUS).bg(declined ? t.raised : color)
      .child(div().flex_1().min_w(0).truncate().text_size(TEXT_SIZE).text_color(declined ? t.dim : t.background).child(event.title))
      .children(tags.map((tag) => div().flex_none().text_size(SMALL_TEXT_SIZE).text_color(declined ? t.dim : t.background).child(tag))),
    this.toggleExpanded(key), `row:${key}`);
    const open = this.expanded === key;
    return v_flex().id(`card:${key}`).gap(4).child(head)
      .children(open ? [v_flex().rounded(ROW_RADIUS).border_1().border_color(color).pt(ROW_PADDING).child(this.eventDetail(t, event))] : []);
  }

  eventCards(t, events) {
    return events.map((event) => (event.all_day ? this.allDayBanner(t, event) : this.eventRow(t, event)));
  }

  openDay(day, cx) {
    this.mode = MODE_MONTH;
    this.selectedDay = day;
    this.anchor = monthStart(day);
    this.events = [];
    this.refresh(cx);
  }

  setMode(mode, cx) {
    this.mode = mode;
    this.anchor = monthStart(this.selectedDay);
    this.events = [];
    this.refresh(cx);
  }

  shiftMonth(count, cx) {
    this.anchor = addMonths(this.anchor, count);
    this.events = [];
    this.refresh(cx);
  }

  goToday(cx) {
    const today = localDate(new Date());
    this.selectedDay = today;
    this.anchor = monthStart(today);
    this.events = [];
    this.refresh(cx);
  }

  selectDay(day, cx) {
    this.selectedDay = day;
    if (monthStart(day) !== this.anchor) {
      this.anchor = monthStart(day);
      this.events = [];
      this.refresh(cx);
      return;
    }
    cx.notify();
  }

  dayCell(t, day, today, visible) {
    const events = eventsOnDay(visible, day);
    const inMonth = monthStart(day) === this.anchor;
    const isToday = day === today;
    const selected = day === this.selectedDay;
    const dots = events.slice(0, MONTH_DOT_CAP).map((event) => div().size(DOT_SIZE).rounded_full().bg(this.accountColor(t, event.account)));
    const extra = events.length - MONTH_DOT_CAP;
    const badge = div().w(DAY_BADGE_SIZE).h(DAY_BADGE_SIZE).flex().items_center().justify_center().rounded_full()
      .bg(isToday ? t.accent : t.background).text_size(SMALL_TEXT_SIZE)
      .text_color(isToday ? t.accent_foreground : inMonth ? t.foreground : t.dim)
      .child(String(Number(day.slice(8))));
    return clickable(v_flex().id(`day:${day}`).flex_1().h(CELL_HEIGHT).items_center().gap(3).py(3).rounded(CELL_RADIUS)
      .border_1().border_color(selected ? t.accent : t.background)
      .child(badge)
      .child(h_flex().gap(CELL_GAP).items_center().children([
        ...dots,
        ...(extra > 0 ? [div().text_size(TINY_TEXT_SIZE).text_color(t.dim).child(`+${extra}`)] : []),
      ])), (_e, cx) => this.selectDay(day, cx), `day:${day}`);
  }

  monthNav(t) {
    return h_flex().gap(4).items_center()
      .child(this.iconButton(t, "prev-month", ICONS.prev, "Previous month", (_e, cx) => this.shiftMonth(-1, cx)))
      .child(div().flex_1().flex().justify_center().text_size(TEXT_SIZE).font_semibold().text_color(t.foreground).child(monthTitle(this.anchor)))
      .child(this.iconButton(t, "next-month", ICONS.next, "Next month", (_e, cx) => this.shiftMonth(1, cx)))
      .child(clickable(h_flex().id("today").h(BUTTON_SIZE).px(CHIP_PADDING_X).items_center().rounded(BUTTON_RADIUS)
        .border_1().border_color(t.border).text_size(SMALL_TEXT_SIZE).text_color(t.muted).child(TODAY_LABEL),
      (_e, cx) => this.goToday(cx), "today"));
  }

  accountChip(t, account) {
    const off = this.hidden.has(account);
    return clickable(h_flex().id(`chip:${account}`).gap(4).items_center().px(CHIP_PADDING_X).py(CHIP_PADDING_Y)
      .rounded(CHIP_RADIUS).border_1().border_color(off ? t.border : this.accountColor(t, account))
      .bg(off ? t.background : this.accountColor(t, account))
      .text_size(SMALL_TEXT_SIZE).text_color(off ? t.dim : t.background).tooltip(account)
      .child(accountLabel(account)), (_e, cx) => {
      if (off) this.hidden.delete(account);
      else this.hidden.add(account);
      cx.notify();
    });
  }

  formAccountChip(t, account) {
    const selected = this.formAccount === account;
    return clickable(h_flex().id(`pick:${account}`).px(CHIP_PADDING_X).py(CHIP_PADDING_Y).rounded(CHIP_RADIUS).border_1()
      .border_color(selected ? this.accountColor(t, account) : t.border)
      .text_size(SMALL_TEXT_SIZE).text_color(selected ? t.foreground : t.dim).tooltip(account)
      .child(accountLabel(account)), (_e, cx) => {
      this.formAccount = account;
      cx.notify();
    });
  }

  header(t) {
    const inForm = this.view === VIEW_FORM;
    const title = inForm ? (this.editing ? "Edit event" : "New event") : "Calendar";
    const actions = inForm
      ? [
        this.iconButton(t, "save", ICONS.check, "Save", (_e, cx) => this.save(cx), t.ansi2),
        this.iconButton(t, "cancel", ICONS.x, "Cancel", (_e, cx) => this.closeForm(cx)),
      ]
      : [
        this.iconButton(t, "mode", this.mode === MODE_MONTH ? ICONS.agendaView : ICONS.monthView,
          this.mode === MODE_MONTH ? "Agenda" : "Month", (_e, cx) => this.setMode(this.mode === MODE_MONTH ? MODE_AGENDA : MODE_MONTH, cx)),
        this.iconButton(t, "refresh", ICONS.refresh, "Refresh", (_e, cx) => this.refresh(cx)),
        this.iconButton(t, "new", ICONS.plus, "New event", (_e, cx) => this.openForm(null, cx)),
        ...(props()?.overlay ? [] : [this.iconButton(t, "hide", ICONS.hide, "Hide", () => run(HIDE_COMMAND, { id: DOCK_ID }))]),
      ];
    return h_flex().gap(ROW_GAP).items_center().flex_none().px(HEADER_PADDING_X).py(HEADER_PADDING_Y)
      .border_b(1).border_color(t.border)
      .child(svg(ICONS.calendar).size(ICON_SIZE + 2).text_color(this.loading ? t.accent : t.muted))
      .child(div().text_size(TEXT_SIZE).font_semibold().text_color(t.foreground).child(title))
      .child(div().flex_1())
      .children(actions);
  }

  accountBar(t) {
    const chips = h_flex().gap(4).flex_wrap().children(this.accounts.map((account) => this.accountChip(t, account)));
    const failures = Object.entries(this.errors).map(([account, message]) =>
      div().text_size(SMALL_TEXT_SIZE).text_color(t.ansi1).child(`${accountLabel(account)}: ${message}`));
    return [chips, ...failures];
  }

  listBody(t) {
    if (!this.accounts.length) return [div().text_size(TEXT_SIZE).text_color(t.dim).child(NO_ACCOUNT_HINT)];
    const groups = groupByDay(visibleEvents(this.events, this.hidden));
    const today = localDate(new Date());
    const days = groups.length
      ? groups.map((group) => v_flex().gap(4)
        .child(clickable(div().id(`heading:${group.day}`).text_size(SMALL_TEXT_SIZE).font_semibold().text_color(t.muted)
          .child(dayHeading(group.day, today)), (_e, cx) => this.openDay(group.day, cx), `heading:${group.day}`))
        .children(this.eventCards(t, group.events)))
      : [div().text_size(TEXT_SIZE).text_color(t.dim).child(NO_EVENTS)];
    return [...this.accountBar(t), v_flex().id("days").flex_1().gap(PANEL_GAP).overflow_y_scrollbar().children(days)];
  }

  monthBody(t) {
    if (!this.accounts.length) return [div().text_size(TEXT_SIZE).text_color(t.dim).child(NO_ACCOUNT_HINT)];
    const days = gridDays(this.anchor);
    const today = localDate(new Date());
    const visible = visibleEvents(this.events, this.hidden);
    const heads = h_flex().gap(CELL_GAP).children(WEEKDAY_HEADS.map((label, index) =>
      div().id(`head:${index}`).flex_1().flex().justify_center().text_size(SMALL_TEXT_SIZE).text_color(t.dim).child(label)));
    const weeks = Array.from({ length: days.length / WEEKDAY_HEADS.length }, (_, week) =>
      h_flex().gap(CELL_GAP).children(days.slice(week * WEEKDAY_HEADS.length, (week + 1) * WEEKDAY_HEADS.length)
        .map((day) => this.dayCell(t, day, today, visible))));
    const dayEvents = eventsOnDay(visible, this.selectedDay);
    const dayPanel = v_flex().id("day-panel").flex_1().min_h(0).gap(4).overflow_y_scrollbar()
      .child(div().text_size(SMALL_TEXT_SIZE).font_semibold().text_color(t.muted).child(fullDay(this.selectedDay)))
      .children(dayEvents.length ? this.eventCards(t, dayEvents) : [div().text_size(TEXT_SIZE).text_color(t.dim).child(NO_EVENTS)]);
    return [...this.accountBar(t), this.monthNav(t), heads, v_flex().gap(CELL_GAP).children(weeks), dayPanel];
  }

  formBody(t) {
    const inputs = FORM_FIELDS.map((field) =>
      Input.new(this.inputs[field.key]).h(INPUT_HEIGHT).px(INPUT_PADDING_X).rounded(INPUT_RADIUS)
        .border_1().border_color(t.border).bg(t.surface).text_size(TEXT_SIZE).text_color(t.foreground));
    const accounts = this.editing
      ? []
      : [h_flex().gap(4).flex_wrap().children(this.accounts.map((account) => this.formAccountChip(t, account)))];
    return [...accounts, ...inputs];
  }

  render(_cx) {
    const t = theme();
    const listing = this.mode === MODE_MONTH ? this.monthBody(t) : this.listBody(t);
    const body = this.view === VIEW_FORM ? this.formBody(t) : listing;
    const error = this.error
      ? [div().text_size(SMALL_TEXT_SIZE).text_color(t.ansi1).child(this.error)]
      : [];
    return v_flex().id("calendar-panel").size_full().rounded(PANEL_RADIUS).bg(t.background).border_1().border_color(t.border)
      .child(this.header(t))
      .child(v_flex().flex_1().min_h(0).p(PANEL_PADDING).gap(PANEL_GAP).children(error).children(body));
  }
}
