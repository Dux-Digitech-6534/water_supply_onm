"""Pump running log, version 14: the reading he forgot, put back where it belongs.

Until now a reading could only be hung on the run that is still open. An operator who forgets the
10:00 reading and types it at 11:15 found two things in his way (user, 29-12-2026):

  * the tiles showed the pumps as they stand NOW - P2 + P3 since 11:00 - while at 10:00 only P3 was
    running. His Save therefore read as "Stop P2", though all he wanted was to write a flow meter
    figure; and
  * the save was refused anyway, because save_flow only knew how to split the run that is open.

state_at() answers the first. It gives the run that was going on at any moment asked for, open or
long since stopped, so the page can put the right pumps in front of him before he types anything.
running_now() cannot do this: it hands back nothing once the run has a Stop time, which is exactly
the case for every moment that has passed.

_write() answers the second. When the moment falls INSIDE a run that has already stopped, that run
is cut in two at the moment given - 09:00-10:00 and 10:00-11:00, the same pumps on both - and the
reading goes on the second piece. The chain does not break: the new entry inherits the Stop time of
the one it was cut out of, so the hours still add to the same total and no later entry moves. When
the run is still open nothing changes at all - that is pump_v12's path, word for word.

Who may do it is unchanged: today's date is open to whoever may write to that pump house, an earlier
date stays with a Water Supply O&M manager.

Everything else is pump_v13's. A new module, so it goes live without a restart, and pump_v13 and
everything below it are left exactly as they were.
"""

import datetime
import re

import frappe
from frappe import _
from frappe.utils import flt, get_fullname, getdate, today

from water_supply_om import wom_pump_roles
from water_supply_om.pump_v13 import *  # noqa: F401,F403  (whitelisted below v14, served from here too)
from water_supply_om.pump_v1 import NOT_ENTERED
from water_supply_om.pump_v4 import RUN, STATION, TIME, _guard, _has_stop, _station
from water_supply_om.pump_v2 import _ready
from water_supply_om.pump_v6 import _check_kw, _close, _hm, _latest, _nums, _pumps, _row, _set, _span, _t
from water_supply_om.pump_v10 import _open
from water_supply_om.pump_v12 import _num


def _covering(station, d, t):
	"""The entry whose run covers day d at time t, with its (start, end); (None, None, None) if none does."""
	r = _latest(station, d, t + ":59", False)
	if not r:
		return None, None, None
	s, e = _span(r.entry_date, r.entry_time, r.stop_time)
	at = datetime.datetime.combine(getdate(d), _t(t))
	if e is not None and at >= e:
		return None, None, None  # that run had already stopped by then
	return r, s, e


@frappe.whitelist()
def state_at(station, date=None, time=None):
	"""The run going on at that day and time, whether or not it has since stopped.

	The page asks this every time the hour or minute box moves, so the tiles always show the pumps
	as they stood at the moment being written about, not as they stand now.
	"""
	wom_pump_roles.guard_station(station)
	_guard()
	if not _ready() or not _has_stop():
		return None
	d = getdate(date or today())
	t = _hm(time) if time and re.fullmatch(TIME, str(time).strip()) else "23:59"
	r, _s, e = _covering(station, d, t)
	if not r:
		return None
	o = _row(r)
	o["open"] = e is None
	return o


def _write(x, d):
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

	# a save has to bring a number of its own; numbers merely carried over are not a reading
	if not [k for k in _nums() if x.get(k) not in (None, "")]:
		frappe.throw(_("Put in the flow meter reading."))
	# what the entry being cut is holding, so the untouched numbers carry straight over
	carry = {k: (flt(cur.get(k)) if flt(cur.get(k)) >= 0 else None) for k in _nums()}
	nums = {k: _num(x, k, carry) for k in _nums()}

	kw = flt(cur.running_kw)
	tail = _hm(cur.stop_time) if _set(cur.stop_time) else ""

	if not tail:
		# the run is still open: pump_v12's path, untouched
		stopped = _close(cur, end)
	else:
		# the run has already stopped, and t falls inside it: cut it in two at t. The piece before
		# keeps its start and ends here; the piece after carries the reading and the original Stop.
		doc0 = frappe.get_doc(RUN, cur.name)
		doc0.stop_time = t
		doc0.save()
		stopped = [doc0.name]

	_check_kw(st, kw, end, _span(d, t, tail)[1] if tail else None)
	doc = frappe.new_doc(RUN)
	doc.update(dict(entry_date=d, entry_time=t, station=st["name"], running_pumps=", ".join(run), running_kw=kw,
		remarks=str(x.get("remarks") or "").strip()[:500], recorded_by=get_fullname(), **nums))
	doc.insert()
	# insert fills every empty Time field with the clock; put the run's own ending back on it
	doc.db_set("stop_time", tail or None, update_modified=False)
	return {"stopped": stopped, "started": doc.name, "time": t, "running": run, "running_kw": kw,
		"stop_time": tail, "inside": bool(tail), "started_at": _hm(cur.entry_time),
		"carried": [k for k in _nums() if x.get(k) in (None, "") and nums[k] != NOT_ENTERED]}


@frappe.whitelist(methods=["POST"])
def save_flow(data):
	"""A reading on a run that is not being touched — the one open now, or one that has passed."""
	x = frappe.parse_json(data) or {}
	wom_pump_roles.guard_station(x.get("station"))
	d = getdate(x.get("date")) if x.get("date") else None
	with _open(d):
		if d and d != getdate(today()):
			from water_supply_om import pump_v6
			if not pump_v6._can_manage():
				frappe.throw(_("Only a Water Supply O&M manager can save an entry for an earlier date."), frappe.PermissionError)
		return _write(x, d)
