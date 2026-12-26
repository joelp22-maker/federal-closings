#!/usr/bin/env python3
"""Build the data file of the `federal-closings` package from our own table.

Source: /federal-holidays-and-closings/data.json, the published table (61
records: OPM's printed day off for each legal public holiday of 2026 to 2028,
and each closing the President ordered that the table holds, with the order's
sentence from the Federal Register).

  python3 ops/data/build-federal-closings.py            # print a summary
  python3 ops/data/build-federal-closings.py --write    # write data.json into
                                                        # the npm and Python folders
  python3 ops/packages/federal-closings/build_data.py   # the same, for tools/packagedata.py

Every date is checked on the way through: a holiday's date must be the table's
`day_off`, on the weekday OPM prints; a closing's date must appear, as
"Month D, YYYY", inside the sentence quoted from the order. A record that fails
stops the build.
"""
import csv
import datetime as dt
import json
import os
import re
import subprocess
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PATH = "/federal-holidays-and-closings/data.json"
OUT = [
    os.path.join(ROOT, "ops/packages/federal-closings/npm/data.json"),
    os.path.join(ROOT, "ops/packages/federal-closings/python/src/federal_closings/data.json"),
]
MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August",
          "September", "October", "November", "December"]
DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


def table() -> dict:
    # The copy the last render wrote, when it is there and whole; the live site
    # otherwise (a render in progress can leave the file half written).
    try:
        with open(os.path.join(ROOT, "site", PATH.strip("/"))) as f:
            t = json.load(f)
        if t.get("records"):
            return t
    except (OSError, ValueError):
        pass
    out = subprocess.run(
        [sys.executable, os.path.join(ROOT, "tools", "mcpcall.py"), "--get", PATH, "--full"],
        capture_output=True, text=True, timeout=120, cwd=ROOT)
    body = out.stdout
    return json.loads(body[body.index("{"):])


def month_day(text: str):
    m = re.search(r"(%s) (\d{1,2})" % "|".join(MONTHS), text)
    if not m:
        raise SystemExit("no month and day in %r" % text)
    return MONTHS.index(m.group(1)) + 1, int(m.group(2)), m.group(0)


def build() -> dict:
    t = table()
    holidays, closings, statute = [], [], None
    for r in t["records"]:
        kind = r["kind"]
        if kind == "not a legal public holiday":
            statute = statute or {"source": r["source"], "quote": r["source_quote"],
                                  "document": r["document"]}
            continue
        if kind == "legal public holiday":
            d = dt.date.fromisoformat(r["day_off"])
            mo, day, _ = month_day(r["observed"])
            if (d.month, d.day) != (mo, day) or not r["observed"].startswith(DAYS[d.weekday()]):
                raise SystemExit("holiday %s: day_off %s is not %r" % (r["id"], d, r["observed"]))
            holidays.append({
                "date": d.isoformat(),
                "name": r["legal_name"].replace("’", "'"),
                "schedule_year": int(r["id"][-4:]),
                "source": r["source"], "quote": r["source_quote"], "document": r["document"],
                "page": r["url"],
            })
        elif kind == "closing by executive order":
            year = int(r["id"][-4:])
            mo, day, printed = month_day(r["observed"])
            d = dt.date(year, mo, day)
            if "%s, %d" % (printed, year) not in r["source_quote"]:
                raise SystemExit("closing %s: %s, %d is not in the order's sentence" % (r["id"], printed, year))
            weekday = r["observed"].split(",")[0]
            if weekday in DAYS and weekday != DAYS[d.weekday()]:
                raise SystemExit("closing %s: %s is not a %s" % (r["id"], d, weekday))
            closings.append({
                "date": d.isoformat(),
                "name": re.sub(r" \d{4}$", "", r["holiday_year"]),
                "half_day": "last half" in r["answer"],
                "source": r["source"], "quote": r["source_quote"], "document": r["document"],
                "page": r["url"],
            })
        else:
            raise SystemExit("a kind this build has not met: %r" % kind)
    holidays.sort(key=lambda h: h["date"])
    closings.sort(key=lambda c: c["date"])
    return {
        "read": t["last_verified"],
        "table": "https://referencesource.org/federal-holidays-and-closings/",
        "statute": statute,
        "opm_years": sorted({h["schedule_year"] for h in holidays}),
        "holidays": holidays,
        "closings": closings,
    }


def main():
    data = build()
    print("read %s: %d holidays printed by OPM for %s; %d closings ordered by the President, %s to %s (%d half days)" % (
        data["read"], len(data["holidays"]), data["opm_years"], len(data["closings"]),
        data["closings"][0]["date"], data["closings"][-1]["date"],
        sum(1 for c in data["closings"] if c["half_day"])))
    if "--write" in sys.argv:
        for p in OUT:
            os.makedirs(os.path.dirname(p), exist_ok=True)
            with open(p, "w") as f:
                json.dump(data, f, indent=1, ensure_ascii=False)
                f.write("\n")
            print("wrote", os.path.relpath(p, ROOT))
        # One file for a spreadsheet or a data frame, kept in the repository beside
        # the package: every closed day held, one row each.
        rows = [dict(h, kind="legal public holiday", half_day=False) for h in data["holidays"]]
        rows += [dict(c, kind="closing by executive order") for c in data["closings"]]
        rows.sort(key=lambda r: r["date"])
        p = os.path.join(ROOT, "ops/packages/federal-closings/npm/federal-closings.csv")
        with open(p, "w", newline="") as f:
            w = csv.writer(f)
            w.writerow(["date", "weekday", "name", "kind", "half_day", "document", "source", "quote"])
            for r in rows:
                w.writerow([r["date"], DAYS[dt.date.fromisoformat(r["date"]).weekday()], r["name"], r["kind"],
                            "yes" if r["half_day"] else "no", r["document"], r["source"], r["quote"]])
        print("wrote", os.path.relpath(p, ROOT), len(rows), "rows")


if __name__ == "__main__":
    main()
