'use strict';

const assert = require('assert');
const f = require('./index.js');
const data = require('./data.json');

let n = 0;
function check(name, fn) { fn(); n++; console.log('ok ' + name); }

check('the rule reproduces every date OPM prints', function () {
  assert.strictEqual(data.holidays.length, 33);
  data.holidays.forEach(function (h) {
    const row = f.holidays(h.schedule_year).filter(function (r) { return r.name === h.name; })[0];
    assert.ok(row, h.name + ' ' + h.schedule_year);
    assert.strictEqual(row.basis, 'opm');
    assert.strictEqual(row.date, h.date);
    // the same date falls out of the statute's rule and the weekend shift
    const legal = row.legal_date;
    const dow = new Date(legal + 'T00:00:00Z').getUTCDay();
    const t = new Date(legal + 'T00:00:00Z');
    t.setUTCDate(t.getUTCDate() + (dow === 6 ? -1 : dow === 0 ? 1 : 0));
    assert.strictEqual(t.toISOString().slice(0, 10), h.date, h.name + ' ' + h.schedule_year);
  });
});

check('eleven holidays a year, in the statute\'s order', function () {
  const y = f.holidays(2027);
  assert.strictEqual(y.length, 11);
  assert.strictEqual(y[0].name, "New Year's Day");
  assert.strictEqual(y[10].name, 'Christmas Day');
  assert.strictEqual(y[10].legal_date, '2027-12-25');
  assert.strictEqual(y[10].date, '2027-12-24');
  assert.strictEqual(y[10].in_lieu, true);
});

check('New Year\'s Day 2028 is taken on 31 December 2027', function () {
  assert.strictEqual(f.holidays(2028)[0].date, '2027-12-31');
  const d = f.day('2027-12-31');
  assert.strictEqual(d.open, false);
  assert.strictEqual(d.name, "New Year's Day");
});

check('a year OPM has not printed is computed and says so', function () {
  const y = f.holidays(2030);
  assert.strictEqual(y[4].name, 'Juneteenth National Independence Day');
  assert.strictEqual(y[4].date, '2030-06-19');
  assert.strictEqual(y[4].basis, 'computed');
  assert.strictEqual(y[9].date, '2030-11-28'); // fourth Thursday of November
  assert.strictEqual(f.holidays(2021)[5].date, '2021-07-05'); // 4 July 2021 was a Sunday
});

check('Christmas Eve 2026 is closed by order, with the sentence', function () {
  const d = f.day('2026-12-24');
  assert.strictEqual(d.open, false);
  assert.strictEqual(d.reason, 'closing by executive order');
  assert.ok(d.quote.indexOf('December 24, 2026') > 0);
  assert.ok(/federalregister\.gov/.test(d.source));
  assert.strictEqual(f.isBusinessDay('2026-12-24'), false);
  assert.strictEqual(f.isBusinessDay('2026-12-24', { orderedClosings: false }), true);
});

check('a half-day closing stays a business day', function () {
  const d = f.day('2015-12-24');
  assert.strictEqual(d.half_day, true);
  assert.strictEqual(d.open, true);
});

check('every closing\'s date is inside its own quoted sentence', function () {
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August',
    'September', 'October', 'November', 'December'];
  f.closings().forEach(function (c) {
    const p = c.date.split('-');
    assert.ok(c.quote.indexOf(months[+p[1] - 1] + ' ' + (+p[2]) + ', ' + p[0]) >= 0, c.date);
  });
  assert.strictEqual(f.closings(2025).length, 3);
});

check('business days step over a holiday, a closing and a weekend', function () {
  // Wed 23 Dec 2026 -> Thu 24 closed by order, Fri 25 Christmas, weekend -> Mon 28
  assert.strictEqual(f.nextBusinessDay('2026-12-23'), '2026-12-28');
  assert.strictEqual(f.addBusinessDays('2026-12-28', -1), '2026-12-23');
  assert.strictEqual(f.businessDaysBetween('2026-12-23', '2026-12-31'), 4);
  assert.strictEqual(f.businessDaysBetween('2026-12-31', '2026-12-23'), -4);
  assert.strictEqual(f.addBusinessDays('2027-01-15', 1), '2027-01-19'); // MLK Day is Monday 18 January
});

check('a weekend is closed and a plain Tuesday is open', function () {
  assert.strictEqual(f.isClosed('2027-03-06'), true);
  assert.strictEqual(f.day('2027-03-06').reason, 'weekend');
  assert.strictEqual(f.isClosed('2027-03-09'), false);
  assert.strictEqual(f.isClosed(new Date(2027, 6, 5)), true); // Independence Day observed
});

check('what is not held is refused, not guessed', function () {
  assert.throws(function () { f.holidays(2019); }, RangeError);
  assert.throws(function () { f.isBusinessDay('2019-07-04'); }, RangeError);
  assert.throws(function () { f.day('2027-02-30'); }, RangeError);
  assert.strictEqual(f.day('1998-12-24').half_day, true); // an old closing can still be read
});

check('sources names the statute, OPM and every order', function () {
  const s = f.sources();
  assert.ok(/govinfo\.gov/.test(s.documents[0].source));
  assert.strictEqual(s.documents.length, 21);
  assert.deepStrictEqual(s.opm_years, [2026, 2027, 2028]);
});

console.log(n + ' checks passed');
