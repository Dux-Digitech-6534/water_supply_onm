"""Pump running log, version 15: a save looks forward as well as back.

On 05-12-2026 Mahesh Prasad typed four runs at the Intake pump house within four minutes, and typed
them out of order: 13:00, then 14:45, then 17:32, and 10:30 last of all. The app took 10:30 and left
it OPEN, sitting underneath the three entries that already followed it (user, 29-12-2026).

Both halves of that came from the same habit: every save only ever looked backwards.

  * switch() asked "what was running before 10:30?", found nothing, and so started a run with no
    Stop time - never once asking whether an entry already stood AFTER 10:30. An open run is not a
    harmless mistake: its hours count as nothing in the report and the bill, and _check_kw skips it
    because it only weighs entries whose Stop time is set.

  * _check_kw() itself, when the new run has no end (e is None), gathers only the runs that had
    already begun at that instant - `a < s + 1 second`. So P2 at 30 kW passed at 10:30, though
    P2 + P3 at 45 kW stood at 14:45 and 30 + 45 is 75 kW at a house whose limit is 60.

v15 works out where the new run really ends before it writes anything: the earlier of the moment
the covering run ended and the moment the next entry on record begins. That one figure closes the
new entry, and goes to _check_kw as its end, so both holes shut together.

A run cannot be stored as longer than a day - a Stop time is a clock reading, not a date - so when
the next entry is further off than that, the save is refused and says so, rather than guessing.

switch() is rewritten here rather than wrapped, because the correction belongs in the middle of it.
save_flow() needed one line: its new entry inherits the same ending.

Everything else is pump_v14's. A new module, so it goes live without a restart.
"""

import datetime
import re

import frappe
from frappe import _
from frappe.utils import flt, get_fullname, getdate, today

from water_supply_om import pump_v6, wom_pump_roles
from water_supply_om.pump_v14 import *  # noqa: F401,F403  (whitelisted below v15, served from here too)
from water_supply_om.pump_v14 import _covering
from water_supply_om.pump_v1 import NOT_ENTERED
from water_supply_om.pump_v4 import RUN, STATION, TIME, _guard, _has_stop, _station
from water_supply_om.pump_v2 import _ready
from water_supply_om.pump_v6 import (DAY, _check_kw, _close, _fields, _hm, _nums,
	_pumps, _set, _span, _t)
from water_supply_om.pump_v10 import _open
from water_supply_om.pump_v12 import _num


def _next(station, d, t):
	"""The entry of that station which starts first after day d, time t."""
	cols = ", ".join("`%s`" % f for f in _fields())
	r = frappe.db.sql("select %s from `tab%s` where station=%%s and (entry_date > %%s or (entry_date = %%s and entry_time > %%s)) "
		"order by entry_date asc, entry_time asc, creation asc limit 1" % (cols, RUN), (station, d, d, t + ":00"), as_dict=True)
	return r[0] if r else None


def _ends_at(st_name, d, t, end, e0):
	"""When the run starting at (d, t) really ends: whichever comes first of the end of the run it
	is cut out of and the start of the next entry already on record. None = nothing follows it."""
	fin = e0
	nxt = _next(st_name, d, t)
	if nxt:
		n = _span(nxt.entry_date, nxt.entry_time, None)[0]
		if fin is None or n < fin:
			fin = n
	if fin is not None and fin - end > DAY:
		frappe.throw(_("The next entry at {0} is on {1}. An entry saved at {2} would have to run until then, "
			"and a Stop time cannot reach that far. Put the entries in one after the other, or correct that one first.").format(
			st_name, fin.strftime("%d-%m-%Y %H:%M"), _hm(t)))
	return fin


@frappe.whitelist(methods=["POST"])
def switch(data):
	"""The ticked pumps run from this time on: the run going on is stopped here and a new one starts."""
	x = frappe.parse_json(data) or {}
	wom_pump_roles.guard_station(x.get("station"))
	d = getdate(x.get("date")) if x.get("date") else None
	with _open(d):
		return _switch(x, d)


def _switch(x, d):
	_guard()
	if not _has_stop():
		frappe.throw(_("Stop time is not set up yet."))
	if not d:
		frappe.throw(_("Date is required."))
	if d > getdate(today()):
		frappe.throw(_("An entry cannot be saved for a future date."))
	if d != getdate(today()) and not pump_v6._can_manage():
		frappe.throw(_("Only a Water Supply O&M manager can save an entry for an earlier date."), frappe.PermissionError)

	t = str(x.get("time") or "").strip()
	if not re.fullmatch(TIME, t):
		frappe.throw(_("Enter the time."))
	t = _hm(t)
	if not x.get("station") or not frappe.db.exists(STATION, x.get("station")):
		frappe.throw(_("Pick the pump station."))
	st = _station(x.get("station"))
	kw_of = {p["label"]: p["kw"] for p in st["pumps"]}
	asked = set(x.get("running") or [])
	unknown = asked - set(kw_of)
	if unknown:
		frappe.throw(_("Unknown pump: {0}").format(", ".join(sorted(unknown))))
	run = [p["label"] for p in st["pumps"] if p["label"] in asked]
	kw = sum(kw_of[p] for p in run)
	if kw > st["max_kw"]:
		frappe.throw(_("{0} kW cannot run together at {1} — at most {2} kW.").format(
			"{:g}".format(kw), st["name"], "{:g}".format(st["max_kw"])))
	end = datetime.datetime.combine(d, _t(t))

	cur, s0, e0 = _covering(st["name"], d, t)
	if cur:
		cur.station = st["name"]
		if s0 >= end:
			frappe.throw(_("That run starts at {0} — the time must be after it.").format(_hm(cur.entry_time)))
		if sorted(_pumps(cur)) == sorted(run):
			frappe.throw(_("{0} are already running since {1}.").format(" + ".join(run), _hm(cur.entry_time)))
	elif not run:
		frappe.throw(_("Tick the pumps that are running."))

	nums = {}
	for k in _nums():
		v = x.get(k) if run else None
		if v in (None, ""):
			nums[k] = NOT_ENTERED
		elif flt(v) < 0:
			frappe.throw(_("Readings cannot be negative."))
		elif k == "pf" and not 0 < flt(v) <= 1:
			frappe.throw(_("PF must be more than 0 and at most 1."))
		else:
			nums[k] = flt(v)

	# where this new state ends, worked out before a single row is written
	fin = _ends_at(st["name"], d, t, end, e0) if run else None

	stopped = []
	if cur:
		if e0 is None:
			stopped = _close(cur, end)  # the run was open: pump_v6's path, midnight splitting and all
		else:
			doc0 = frappe.get_doc(RUN, cur.name)
			doc0.stop_time = t  # the run had already stopped; its tail passes to the new entry
			doc0.save()
			stopped = [doc0.name]

	started = None
	if run:
		_check_kw(st, kw, end, fin)
		doc = frappe.new_doc(RUN)
		doc.update(dict(entry_date=d, entry_time=t, station=st["name"], running_pumps=", ".join(run), running_kw=kw,
			remarks=str(x.get("remarks") or "").strip()[:500], recorded_by=get_fullname(), **nums))
		doc.insert()
		# insert stamps every empty Time field with the clock; put the real ending back on it
		doc.db_set("stop_time", fin.strftime("%H:%M") if fin else None, update_modified=False)
		started = doc.name
	return {"stopped": stopped, "started": started, "time": t, "running": run, "running_kw": kw,
		"stop_time": fin.strftime("%H:%M") if fin else "", "sealed": bool(fin)}


def _write(x, d):
	"""A reading on a run that is not being touched. As pump_v14, but the new entry can no longer be
	left open when an entry already stands after it."""
	_guard()
	if not _ready() or not _has_stop():
		frappe.throw(_("The pump log is not set up yet."))
	if not d:
		frappe.throw(_("Date is required."))
	if d > getdate(today()):
		frappe.throw(_("An entry cannot be saved for a future date."))

	t = str(x.get("time") or "").strip()
	if not re.fullmatch(TIME, t):
		frappe.throw(_("Enter the time."))
	t = _hm(t)
	if not x.get("station") or not frappe.db.exists(STATION, x.get("station")):
		frappe.throw(_("Pick the pump station."))
	st = _station(x.get("station"))
	end = datetime.datetime.combine(d, _t(t))

	cur, s0, e0 = _covering(st["name"], d, t)
	if not cur or not _pumps(cur):
		frappe.throw(_("No pump was running at {0}. A reading belongs to a run.").format(_hm(t)))
	run = _pumps(cur)
	if s0 >= end:
		frappe.throw(_("That run starts at {0} — the time must be after it.").format(_hm(cur.entry_time)))

	if not [k for k in _nums() if x.get(k) not in (None, "")]:
		frappe.throw(_("Put in the flow meter reading."))
	carry = {k: (flt(cur.get(k)) if flt(cur.get(k)) >= 0 else None) for k in _nums()}
	nums = {k: _num(x, k, carry) for k in _nums()}

	kw = flt(cur.running_kw)
	fin = _ends_at(st["name"], d, t, end, e0)

	if e0 is None:
		stopped = _close(cur, end)
	else:
		doc0 = frappe.get_doc(RUN, cur.name)
		doc0.stop_time = t
		doc0.save()
		stopped = [doc0.name]

	_check_kw(st, kw, end, fin)
	doc = frappe.new_doc(RUN)
	doc.update(dict(entry_date=d, entry_time=t, station=st["name"], running_pumps=", ".join(run), running_kw=kw,
		remarks=str(x.get("remarks") or "").strip()[:500], recorded_by=get_fullname(), **nums))
	doc.insert()
	doc.db_set("stop_time", fin.strftime("%H:%M") if fin else None, update_modified=False)
	return {"stopped": stopped, "started": doc.name, "time": t, "running": run, "running_kw": kw,
		"stop_time": fin.strftime("%H:%M") if fin else "", "inside": e0 is not None,
		"started_at": _hm(cur.entry_time),
		"carried": [k for k in _nums() if x.get(k) in (None, "") and nums[k] != NOT_ENTERED]}


@frappe.whitelist(methods=["POST"])
def save_flow(data):
	"""A reading on a run that is not being touched — the one open now, or one that has passed."""
	x = frappe.parse_json(data) or {}
	wom_pump_roles.guard_station(x.get("station"))
	d = getdate(x.get("date")) if x.get("date") else None
	with _open(d):
		if d and d != getdate(today()):
			if not pump_v6._can_manage():
				frappe.throw(_("Only a Water Supply O&M manager can save an entry for an earlier date."), frappe.PermissionError)
		return _write(x, d)
