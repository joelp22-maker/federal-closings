#!/usr/bin/env node
'use strict';

const f = require('./index.js');

const args = process.argv.slice(2);
const cmd = args[0];

function out(v) { console.log(JSON.stringify(v, null, 2)); }

if (!cmd || cmd === '--help' || cmd === '-h') {
  console.log('federal-closings <year>             the eleven federal holidays of a year and the day off for each');
  console.log('federal-closings <YYYY-MM-DD>       is that day open or closed, and the sentence that says so');
  console.log('federal-closings add <date> <n>     the date n federal business days later (or earlier, if n is negative)');
  console.log('federal-closings between <a> <b>    federal business days after a, up to and including b');
  console.log('federal-closings closings [year]    closings the President ordered, with each order\'s sentence');
  console.log('federal-closings sources            every document read, and the day it was read');
  process.exit(0);
}

try {
  if (cmd === 'add') out({ date: f.addBusinessDays(args[1], parseInt(args[2], 10)) });
  else if (cmd === 'between') out({ business_days: f.businessDaysBetween(args[1], args[2]) });
  else if (cmd === 'closings') out(f.closings(args[1]));
  else if (cmd === 'sources') out(f.sources());
  else if (/^\d{4}$/.test(cmd)) {
    out(f.holidays(+cmd).map(function (h) {
      return { name: h.name, date: h.date, legal_date: h.legal_date, basis: h.basis };
    }).concat(f.closings(cmd).map(function (c) {
      return { name: c.name, date: c.date, half_day: c.half_day, basis: 'executive order' };
    })));
  } else out(f.day(cmd));
} catch (e) {
  console.error(e.message);
  process.exit(1);
}
