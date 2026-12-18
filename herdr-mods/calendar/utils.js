const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const CLOCK_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const EMAIL_SEPARATOR = /[,;\s]+/;
const ALL_DAY_LABEL = "all day";
const TIME_SEPARATOR = "–";
const DATE_DIGITS = 2;
const GRID_DAYS = 42;
const DAYS_IN_WEEK = 7;
const MONDAY_SHIFT = 6;
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const RANGE_SEPARATOR = " – ";
const HOURS_HALF_DAY = 12;
const AM_SUFFIX = "A";
const PM_SUFFIX = "P";

function pad(value) {
  return String(value).padStart(DATE_DIGITS, "0");
}

function parseDay(day) {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(year, month - 1, date);
}

export function localDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function addDays(day, count) {
  const date = parseDay(day);
  date.setDate(date.getDate() + count);
  return localDate(date);
}

export function monthStart(day) {
  return `${day.slice(0, 7)}-01`;
}

export function addMonths(day, count) {
  const [year, month] = day.split("-").map(Number);
  return localDate(new Date(year, month - 1 + count, 1));
}

export function monthTitle(day) {
  const date = parseDay(day);
  return `${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`;
}

export function gridDays(day) {
  const first = monthStart(day);
  const lead = (parseDay(first).getDay() + MONDAY_SHIFT) % DAYS_IN_WEEK;
  const start = addDays(first, -lead);
  return Array.from({ length: GRID_DAYS }, (_, index) => addDays(start, index));
}

export function shortDay(day) {
  const date = parseDay(day);
  return `${pad(date.getDate())} ${MONTHS[date.getMonth()]}`;
}

export function fullDay(day) {
  const date = parseDay(day);
  return `${WEEKDAYS[date.getDay()]} ${shortDay(day)}`;
}

export function coversDay(event, day) {
  if (event.all_day) return event.start_date <= day && day < event.end_date;
  return event.start_date <= day && day <= event.end_date;
}

export function spanLabel(event) {
  if (!event.all_day) return "";
  const lastDay = addDays(event.end_date, -1);
  if (lastDay <= event.start_date) return "";
  return `${shortDay(event.start_date)}${RANGE_SEPARATOR}${shortDay(lastDay)}`;
}

export function dayHeading(day, today) {
  if (day === today) return "Today";
  const tomorrow = parseDay(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  if (day === localDate(tomorrow)) return "Tomorrow";
  const date = parseDay(day);
  return `${WEEKDAYS[date.getDay()]} ${pad(date.getDate())} ${MONTHS[date.getMonth()]}`;
}

export function clock12(value) {
  const [hourText, minute] = value.split(":");
  const hour = Number(hourText);
  const suffix = hour >= HOURS_HALF_DAY ? PM_SUFFIX : AM_SUFFIX;
  return `${hour % HOURS_HALF_DAY || HOURS_HALF_DAY}:${minute}${suffix}`;
}

export function timeLabel(event) {
  if (event.all_day) return ALL_DAY_LABEL;
  return `${clock12(event.start_time)}${TIME_SEPARATOR}${clock12(event.end_time)}`;
}

function compareEvents(a, b) {
  return a.start_date.localeCompare(b.start_date)
    || Number(b.all_day) - Number(a.all_day)
    || a.start_time.localeCompare(b.start_time);
}

export function groupByDay(events) {
  const groups = [];
  for (const event of [...events].sort(compareEvents)) {
    const last = groups[groups.length - 1];
    if (last && last.day === event.start_date) last.events.push(event);
    else groups.push({ day: event.start_date, events: [event] });
  }
  return groups;
}

export function eventsOnDay(events, day) {
  return events.filter((event) => coversDay(event, day)).sort(compareEvents);
}

export function visibleEvents(events, hidden) {
  return events.filter((event) => !hidden.has(event.account));
}

export function accountLabel(account) {
  return account.split("@")[0];
}

export function parseEmails(text) {
  return text.split(EMAIL_SEPARATOR).filter((entry) => entry.includes("@"));
}

export function canEdit(event) {
  return event.organizer || !event.self_status;
}

export function fieldsFromEvent(event, today) {
  if (!event) {
    return { title: "", date: today, start_time: "", end_time: "", location: "", attendees: "" };
  }
  return {
    title: event.title,
    date: event.start_date,
    start_time: event.start_time,
    end_time: event.end_time,
    location: event.location,
    attendees: event.attendees.join(", "),
  };
}

export function validateFields(fields) {
  if (!fields.title.trim()) return "Title is required";
  if (!DATE_PATTERN.test(fields.date)) return "Date must be YYYY-MM-DD";
  const startOk = !fields.start_time || CLOCK_PATTERN.test(fields.start_time);
  const endOk = !fields.end_time || CLOCK_PATTERN.test(fields.end_time);
  if (!startOk || !endOk) return "Time must be HH:MM";
  if (fields.end_time && !fields.start_time) return "End needs a start";
  return null;
}

export function eventKey(event) {
  return `${event.account}:${event.id}`;
}

export function guestName(guest) {
  return guest.name || guest.email;
}

export function capGuests(guests, cap) {
  return { shown: guests.slice(0, cap), hidden: Math.max(guests.length - cap, 0) };
}

export function helperError({ code, stderr }) {
  const lastLine = stderr.trim().split("\n").pop();
  return lastLine || `Calendar helper exited with code ${code}`;
}
