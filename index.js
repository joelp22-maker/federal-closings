'use strict';

const data = require('./data.json');

const FIRST_YEAR = 2021; // the statute has listed these eleven holidays since June 2021
const LAST_YEAR = 2099;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

// ---- dates as 'YYYY-MM-DD', arithmetic in UTC so no time zone can move a day

function iso(y, m, d) {
  return new Date(Date.UTC(y, m - 1, d)).toISOString().slice(0, 10);
}

function norm(date) {
  if (date instanceof Date) return iso(date.getFullYear(), date.getMonth() + 1, date.getDate());
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(date));
  if (!m) throw new TypeError('a date is "YYYY-MM-DD" or a Date, got ' + JSON.stringify(date));
  const out = iso(+m[1], +m[2], +m[3]);
  if (out !== m[0]) throw new RangeError('not a calendar date: ' + m[0]);
  return out;
}

function dow(s) { return new Date(s + 'T00:00:00Z').getUTCDay(); }

function shift(s, n) {
  const t = new Date(s + 'T00:00:00Z');
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
}

function nth(year, month, weekday, n) { // n-th weekday of a month; n = -1 is the last
  if (n > 0) {
    const first = iso(year, month, 1);
    return shift(first, ((weekday - dow(first) + 7) % 7) + 7 * (n - 1));
  }
  const last = iso(year, month + 1, 0);
  return shift(last, -((dow(last) - weekday + 7) % 7));
}

// ---- the eleven legal public holidays of 5 U.S.C. 6103(a), in the statute's order

const RULES = [
  ["New Year's Day", function (y) { return iso(y, 1, 1); }, true],
  ['Birthday of Martin Luther King, Jr.', function (y) { return nth(y, 1, 1, 3); }],
  ["Washington's Birthday", function (y) { return nth(y, 2, 1, 3); }],
  ['Memorial Day', function (y) { return nth(y, 5, 1, -1); }],
  ['Juneteenth National Independence Day', function (y) { return iso(y, 6, 19); }, true],
  ['Independence Day', function (y) { return iso(y, 7, 4); }, true],
  ['Labor Day', function (y) { return nth(y, 9, 1, 1); }],
  ['Columbus Day', function (y) { return nth(y, 10, 1, 2); }],
  ['Veterans Day', function (y) { return iso(y, 11, 11); }, true],
  ['Thanksgiving Day', function (y) { return nth(y, 11, 4, 4); }],
  ['Christmas Day', function (y) { return iso(y, 12, 25); }, true],
];

// A holiday on a Saturday is taken the Friday before, on a Sunday the Monday after,
// for employees on a Monday-to-Friday week. OPM's printed schedules follow this.
function dayOff(legal) {
  const d = dow(legal);
  return d === 6 ? shift(legal, -1) : d === 0 ? shift(legal, 1) : legal;
}

const PRINTED = {}; // schedule year -> name -> OPM's row
data.holidays.forEach(function (h) {
  (PRINTED[h.schedule_year] = PRINTED[h.schedule_year] || {})[h.name] = h;
});

const YEARS = {};

/**
 * The eleven legal public holidays of a year, with the day federal employees have off.
 * 2026 to 2028 carry the date OPM prints (basis "opm"); other years from 2021 are
 * computed from the statute (basis "computed") and say so.
 */
function holidays(year) {
  year = Number(year);
  if (!Number.isInteger(year) || year < FIRST_YEAR || year > LAST_YEAR) {
    throw new RangeError('holidays are held for ' + FIRST_YEAR + ' to ' + LAST_YEAR + ', got ' + year);
  }
  if (!YEARS[year]) {
    YEARS[year] = RULES.map(function (r) {
      const legal = r[1](year);
      const p = (PRINTED[year] || {})[r[0]];
      const row = {
        name: r[0],
        legal_date: legal,
        date: p ? p.date : (r[2] ? dayOff(legal) : legal),
        in_lieu: false,
        year: year,
        basis: p ? 'opm' : 'computed',
        source: p ? p.source : data.statute.source,
        quote: p ? p.quote : data.statute.quote,
        document: p ? p.document : data.statute.document,
      };
      row.in_lieu = row.date !== row.legal_date;
      if (p) row.page = p.page;
      return row;
    });
  }
  return YEARS[year].map(function (h) { return Object.assign({}, h); });
}

const CLOSINGS = {};
data.closings.forEach(function (c) { CLOSINGS[c.date] = c; });

/** Closings the President ordered, 1997 on, as the table holds them; all, or one year's. */
function closings(year) {
  return data.closings
    .filter(function (c) { return year == null || c.date.slice(0, 4) === String(year); })
    .map(function (c) { return Object.assign({}, c); });
}

function holidayOn(s) {
  const y = +s.slice(0, 4);
  // New Year's Day of the next year can be taken on 31 December of this one.
  const years = [y, y + 1].filter(function (v) { return v >= FIRST_YEAR && v <= LAST_YEAR; });
  for (let i = 0; i < years.length; i++) {
    const hit = holidays(years[i]).filter(function (h) { return h.date === s; })[0];
    if (hit) return hit;
  }
  return null;
}

/**
 * What a date is for federal offices: open or closed, why, and the sentence that says so.
 *   day('2026-12-24') -> { open: false, reason: 'closing by executive order', quote: 'All executive departments ...' }
 */
function day(date) {
  const s = norm(date);
  const y = +s.slice(0, 4);
  const out = { date: s, weekday: WEEKDAYS[dow(s)], open: true, half_day: false, reason: null, name: null };
  const c = CLOSINGS[s];
  const h = y >= FIRST_YEAR && y <= LAST_YEAR ? holidayOn(s) : null;
  if (h) {
    Object.assign(out, { open: false, reason: 'legal public holiday', name: h.name, legal_date: h.legal_date,
      basis: h.basis, source: h.source, quote: h.quote, document: h.document });
  } else if (c) {
    Object.assign(out, { open: c.half_day, half_day: c.half_day, reason: 'closing by executive order',
      name: c.name, source: c.source, quote: c.quote, document: c.document });
  } else if (out.weekday === 'Saturday' || out.weekday === 'Sunday') {
    Object.assign(out, { open: false, reason: 'weekend' });
  }
  if (!h && (y < FIRST_YEAR || y > LAST_YEAR)) out.holidays_not_held = true;
  return out;
}

/** True when federal offices are closed all day: a weekend, a holiday's day off, or a full-day ordered closing. */
function isClosed(date) {
  const d = day(date);
  if (d.holidays_not_held) throw new RangeError('holidays are held for ' + FIRST_YEAR + ' to ' + LAST_YEAR + ', got ' + d.date);
  return !d.open;
}

/**
 * Monday to Friday and not a holiday. A full-day closing ordered by the President is not a
 * business day unless { orderedClosings: false }; a half-day closing is always one.
 */
function isBusinessDay(date, opts) {
  const d = day(date);
  if (d.holidays_not_held) throw new RangeError('holidays are held for ' + FIRST_YEAR + ' to ' + LAST_YEAR + ', got ' + d.date);
  if (d.reason === 'closing by executive order' && opts && opts.orderedClosings === false) return true;
  return d.open;
}

/** The date n business days after (or, with a negative n, before) a date. */
function addBusinessDays(date, n, opts) {
  let s = norm(date);
  if (!Number.isInteger(n)) throw new TypeError('n is a whole number of days');
  const step = n < 0 ? -1 : 1;
  for (let left = Math.abs(n); left > 0;) {
    s = shift(s, step);
    if (isBusinessDay(s, opts)) left--;
  }
  return s;
}

/** The first business day after a date. */
function nextBusinessDay(date, opts) { return addBusinessDays(date, 1, opts); }

/** Business days after `from`, up to and including `to`. */
function businessDaysBetween(from, to, opts) {
  let s = norm(from);
  const end = norm(to);
  if (end < s) return -businessDaysBetween(end, s, opts);
  let n = 0;
  while (s < end) {
    s = shift(s, 1);
    if (isBusinessDay(s, opts)) n++;
  }
  return n;
}

/** Where every date came from, and the day the table was last read against its sources. */
function sources() {
  const seen = {};
  const out = [{ document: data.statute.document, source: data.statute.source }];
  data.holidays.concat(data.closings).forEach(function (r) {
    if (!seen[r.source]) { seen[r.source] = 1; out.push({ document: r.document, source: r.source }); }
  });
  return { read: data.read, table: data.table, opm_years: data.opm_years.slice(), documents: out };
}

module.exports = {
  holidays: holidays,
  closings: closings,
  day: day,
  isClosed: isClosed,
  isBusinessDay: isBusinessDay,
  addBusinessDays: addBusinessDays,
  nextBusinessDay: nextBusinessDay,
  businessDaysBetween: businessDaysBetween,
  sources: sources,
};
