"""Pump running log, version 17: which days have no run on record at all.

The log is kept by hand from a register, and whole stretches go missing without anyone noticing -
at the Intake pump house nothing stands between 13-07 and 30-11, and on 05-12 every entry of the
day was taken out again. Nothing on the screen said so. The operator only found out when a save was
refused for a reason that made no sense to him (user, 30-12-2026).

missing_days() answers it plainly: from the first run ever logged at that station up to yesterday,
which days have no run touching them at all. A day counts as covered when any run overlaps it, even
one that began the evening before - a night shift is not a missing day. A run with no Stop time
reaches one day and no further, the same rule pump_v16 reads by, so one forgotten Stop cannot make
three missing weeks look entered.

Today is left out on purpose: it is still being worked, and a warning that fires every morning is a
warning nobody reads.

Everything else is pump_v16's. A new module, so it goes live without a restart.
"""

import datetime

import frappe
from frappe.utils import add_days, getdate, today

from water_supply_om import wom_pump_roles
from water_supply_om.pump_v16 import *  # noqa: F401,F403  (whitelisted below v17, served from here too)
from water_supply_om.pump_v16 import OPEN_REACH
from water_supply_om.pump_v4 import RUN, _guard
from water_supply_om.pump_v2 import _ready
from water_supply_om.pump_v6 import _span

ONE = datetime.timedelta(days=1)


@frappe.whitelist()
def missing_days(station, upto=None):
	"""{first, last, ranges: [{from, to, days}], days} — the stretches with no run on record.

	Newest stretch first, because that is the one he is most likely to be filling in.
	"""
	wom_pump_roles.guard_station(station)
	_guard()
	if not _ready():
		return {"first": None, "last": None, "ranges": [], "days": 0}

	rows = frappe.get_all(RUN, filters={"station": station}, fields=["entry_date", "entry_time", "stop_time"],
		order_by="entry_date asc, entry_time asc", limit_page_length=0)
	if not rows:
		return {"first": None, "last": None, "ranges": [], "days": 0}

	last = getdate(upto) if upto else add_days(getdate(today()), -1)
	covered = set()
	first = None
	for r in rows:
		s, e = _span(r.entry_date, r.entry_time, r.stop_time)
		if first is None or s.date() < first:
			first = s.date()
		if e is None:
			e = s + OPEN_REACH
		# the end is the moment the run stops, so a run ending at midnight does not touch that day
		fin = (e - datetime.timedelta(seconds=1)).date()
		d = s.date()
		while d <= fin and d <= last:
			covered.add(d)
			d += ONE

	if first is None or first > last:
		return {"first": str(first) if first else None, "last": str(last), "ranges": [], "days": 0}

	ranges, run_from, prev, total = [], None, None, 0
	d = first
	while d <= last:
		if d not in covered:
			total += 1
			if run_from is None:
				run_from = d
			prev = d
		elif run_from is not None:
			ranges.append({"from": str(run_from), "to": str(prev), "days": (prev - run_from).days + 1})
			run_from = None
		d += ONE
	if run_from is not None:
		ranges.append({"from": str(run_from), "to": str(prev), "days": (prev - run_from).days + 1})

	ranges.reverse()
	return {"first": str(first), "last": str(last), "ranges": ranges, "days": total}
