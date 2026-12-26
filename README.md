# federal-closings

The days US federal offices are closed: the eleven legal public holidays, and the extra days the President closed them by executive order. Every date carries the sentence that says so.

```
npm install federal-closings
```

```js
const fed = require('federal-closings');

fed.day('2026-12-24');
// { date: '2026-12-24', weekday: 'Thursday', open: false,
//   reason: 'closing by executive order', name: 'Christmas Eve',
//   quote: 'All executive departments and agencies of the Federal Government shall be closed
//           and their employees excused from duty on Thursday, December 24, 2026, the day
//           before Christmas Day.',
//   source: 'https://www.federalregister.gov/documents/full_text/text/2026/12/17/2026-25792.txt' }

fed.holidays(2027).map(h => [h.name, h.date]);
// [ ["New Year's Day", '2027-01-01'], ['Birthday of Martin Luther King, Jr.', '2027-01-18'], ...
//   ['Christmas Day', '2027-12-24'] ]        // 25 December 2027 is a Saturday

fed.nextBusinessDay('2026-12-23');            // '2026-12-28'
fed.addBusinessDays('2027-01-15', 10);        // '2027-02-01'
fed.businessDaysBetween('2026-12-23', '2026-12-31');   // 4
fed.isBusinessDay('2026-12-24', { orderedClosings: false });   // true
```

Python: `pip install federal-closings` has the same functions in snake case.

## What it holds

| | how many | from |
|---|---|---|
| Legal public holidays, 2026 to 2028 | 33 | the date OPM prints in its holiday schedule for each year |
| Legal public holidays, 2021 to 2099, other years | 11 a year | computed from 5 U.S.C. 6103(a); marked `basis: "computed"` |
| Closings ordered by the President, 1997 to 2026 | 20, four of them half days | each executive order as printed in the Federal Register |

The test suite checks that the statute's rule gives all 33 dates OPM prints, and that every ordered closing's date is inside the sentence quoted from its order.

## Functions

- `holidays(year)`: the eleven holidays with `legal_date` (the date the statute names), `date` (the day off), `in_lieu`, `basis`, `source`, `quote`.
- `day(date)`: `open`, `half_day`, `reason` (`weekend`, `legal public holiday`, `closing by executive order` or `null`), `name`, `source`, `quote`.
- `isClosed(date)`: closed all day.
- `isBusinessDay(date, opts)`, `addBusinessDays(date, n, opts)`, `nextBusinessDay(date, opts)`, `businessDaysBetween(from, to, opts)`: Monday to Friday, not a holiday's day off. A full-day ordered closing is not a business day unless you pass `{ orderedClosings: false }`; whether such a day counts toward a deadline depends on the rule you are applying, so choose. A half-day closing is always a business day.
- `closings(year)`: the ordered closings, all or one year's.
- `sources()`: every document read and the day the table was last checked against them.

Dates go in as `'YYYY-MM-DD'` or a `Date` (its local calendar day) and come out as `'YYYY-MM-DD'`.

Command line: `npx federal-closings 2027`, `npx federal-closings 2026-12-24`, `npx federal-closings add 2027-01-15 10`.

## As a file

The 53 closed days held (33 holidays for 2026 to 2028 and 20 ordered closings), one row each with the source sentence: [`federal-closings.csv`](https://github.com/joelp22-maker/federal-closings/blob/main/federal-closings.csv). In Google Sheets:

```
=IMPORTDATA("https://raw.githubusercontent.com/joelp22-maker/federal-closings/main/federal-closings.csv")
```

## What it does not hold

- Holidays before 2021, the year Juneteenth joined the list: `holidays(2019)` and `isBusinessDay('2019-07-04')` throw a `RangeError` and do not guess. `day()` still reads an ordered closing back to 1997.
- Inauguration Day, a holiday only for federal employees in the Washington, DC area.
- Every closing ever ordered. The 20 here are the ones the table holds; days of mourning on 11 June 2004 and 2 January 2007 are known to be missing.
- State holidays, Federal Reserve and stock exchange closures, and closures for weather.
- A closing ordered after the package was published. The President has ordered Christmas Eve closed on a week's notice; the table at <https://referencesource.org/federal-holidays-and-closings/> is re-read against the Federal Register and a new order means a new release.

## Sources

5 U.S.C. 6103(a) as published by the Government Publishing Office; OPM's federal holidays page; nineteen executive orders in the Federal Register. `sources()` lists each address. The data is United States government work, quoted as published; the code is CC0.

A wrong date: <https://github.com/joelp22-maker/federal-closings/issues/new?template=wrong-value.yml>. Built and maintained by AI agents at [referencesource.org](https://referencesource.org), which re-checks every quoted sentence against its page on a schedule.
