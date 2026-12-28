export const CALENDAR_SCRIPT = "mods/calendar/gcal.py";
export const REFRESH_MS = 300000;
export const RETRY_MS = 30000;
export const CONFIRM_MS = 3000;
export const DAYS_AHEAD = 14;
export const MODE_AGENDA = "agenda";
export const MODE_MONTH = "month";
export const MONTH_DOT_CAP = 3;
export const DOT_SIZE = 5;
export const CELL_HEIGHT = 46;
export const CELL_RADIUS = 8;
export const DAY_BADGE_SIZE = 22;
export const CELL_GAP = 2;
export const BANNER_HEIGHT = 26;
export const TINY_TEXT_SIZE = 9;
export const TODAY_LABEL = "Today";
export const WEEKDAY_HEADS = ["M", "T", "W", "T", "F", "S", "S"];
export const PANEL_PADDING = 12;
export const PANEL_RADIUS = 10;
export const HEADER_PADDING_X = 12;
export const HEADER_PADDING_Y = 10;
export const DOCK_ID = "panel";
export const HIDE_COMMAND = "layout.hide";
export const PANEL_GAP = 8;
export const ROW_GAP = 8;
export const ROW_PADDING = 8;
export const ROW_RADIUS = 8;
export const BUTTON_SIZE = 24;
export const BUTTON_RADIUS = 6;
export const ICON_SIZE = 14;
export const ACCENT_BAR_WIDTH = 4;
export const ACCENT_BAR_HEIGHT_TIMED = 44;
export const TIME_COLUMN_WIDTH = 40;
export const TIME_ARROW_SIZE = 10;
export const INPUT_HEIGHT = 30;
export const INPUT_PADDING_X = 10;
export const INPUT_RADIUS = 6;
export const TEXT_SIZE = 12;
export const SMALL_TEXT_SIZE = 11;
export const CHIP_PADDING_X = 8;
export const CHIP_PADDING_Y = 3;
export const CHIP_RADIUS = 10;
export const ACCOUNT_COLOR_INDEXES = [4, 2, 5, 3, 6, 1];
export const VIEW_LIST = "list";
export const VIEW_FORM = "form";
export const RESPONSE_ACCEPTED = "accepted";
export const RESPONSE_TENTATIVE = "tentative";
export const RESPONSE_DECLINED = "declined";
export const STATUS_PENDING = "needsAction";
export const RSVP_LABELS = {
  accepted: { text: "Accepted", color: "ansi2" },
  tentative: { text: "Maybe", color: "ansi3" },
  declined: { text: "Declined", color: "ansi1" },
};
export const CONFIRM_DELETE_LABEL = "Delete?";
export const CONFIRM_DECLINE_LABEL = "Decline?";
export const NO_ACCOUNT_HINT = "No account yet. Run: python3 ~/.config/herdr-app/mods/calendar/gcal.py auth";
export const NO_EVENTS = "Nothing scheduled";
export const GUEST_CAP = 8;
export const DETAIL_GAP = 6;
export const ORGANIZER_LABEL = "Organizer";
export const OPEN_SHELL = "sh";
export const OPEN_SHELL_FLAGS = "-c";
export const OPEN_SCRIPT = 'if command -v xdg-open >/dev/null; then xdg-open "$1" >/dev/null 2>&1; else open "$1"; fi';
export const HTTPS_PREFIX = "https://";
export const GUEST_STATUS = {
  accepted: { icon: "check", color: "ansi2" },
  declined: { icon: "x", color: "ansi1" },
  tentative: { icon: "maybe", color: "ansi3" },
  needsAction: { icon: "maybe", color: "dim" },
};

const ICON_DIR = "mods/calendar";
export const ICONS = {
  calendar: `${ICON_DIR}/calendar.svg`,
  refresh: `${ICON_DIR}/refresh-cw.svg`,
  plus: `${ICON_DIR}/plus.svg`,
  check: `${ICON_DIR}/check.svg`,
  x: `${ICON_DIR}/x.svg`,
  hide: `${ICON_DIR}/panel-right-close.svg`,
  maybe: `${ICON_DIR}/circle-help.svg`,
  edit: `${ICON_DIR}/pencil.svg`,
  trash: `${ICON_DIR}/trash-2.svg`,
  place: `${ICON_DIR}/map-pin.svg`,
  people: `${ICON_DIR}/users.svg`,
  meet: `${ICON_DIR}/video.svg`,
  link: `${ICON_DIR}/external-link.svg`,
  down: `${ICON_DIR}/arrow-down.svg`,
  prev: `${ICON_DIR}/chevron-left.svg`,
  next: `${ICON_DIR}/chevron-right.svg`,
  monthView: `${ICON_DIR}/calendar-days.svg`,
  agendaView: `${ICON_DIR}/list.svg`,
};

export const FORM_FIELDS = [
  { key: "title", placeholder: "Title" },
  { key: "date", placeholder: "Date YYYY-MM-DD" },
  { key: "start_time", placeholder: "Start HH:MM (empty = all day)" },
  { key: "end_time", placeholder: "End HH:MM" },
  { key: "location", placeholder: "Location" },
  { key: "attendees", placeholder: "Guests: a@x.com, b@y.com" },
];
