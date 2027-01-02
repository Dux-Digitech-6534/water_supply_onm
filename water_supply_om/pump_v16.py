"""Pump running log, version 16: an open run means "end not known yet", not "running for weeks".

v15 shut a real hole - an entry typed in before ones that already stood after it was left open, and
swallowed them - but it shut it with a refusal, and the refusal fell on honest work. On 30-12-2026
the operator was putting 04-12 back in from the register. He had reached the night run, 22:30, and
the app stopped him: the next entry on record is 27-12, three weeks off, further than a Stop time
can reach. But he was not describing a three-week run. He was describing a night, and the entry that
would have closed it was the very next one he was about to type.

So v16 takes the other road. Nothing is refused:

  * when the next entry on record begins within a day, the new entry is still sealed there, exactly
    as v15 does - that is what kept 05-12 from going wrong; and
  * when it is further off, the entry is simply left open, because its end really is not known yet,
    and the next switch he types will close it, the way the log has always worked.

What made an open run dangerous was never the empty Stop time. It was that every reader treated it
as running from then until the end of time, so one forgotten Stop on 12-07 put P2 on top of all 63
entries that followed it. An open run now reaches one day and no further: past that, nothing was
running as far as the log is concerned, and the entries three weeks later are left in peace.

Everything else is pump_v15's. A new module, so it goes live without a restart.
"""

import datetime
import re

import frappe
from frappe import _
from frappe.utils import flt, get_fullname, getdate, today

from water_supply_om import pump_v6, wom_pump_roles
from water_supply_om.pump_v15 import *  # noqa: F401,F403  (whitelisted below v16, served from here too)
from water_supply_om.pump_v15 import _next
from water_supply_om.pump_v1 import NOT_ENTERED
from water_supply_om.pump_v4 import RUN, STATION, TIME, _guard, _has_stop, _station
from water_supply_om.pump_v2 import _ready
from water_supply_om.pump_v6 import DAY, _check_kw, _close, _hm, _latest, _nums, _pumps, _row, _set, _span, _t
from water_supply_om.pump_v10 import _open
from water_supply_om.pump_v12 import _num

# How far a run with no Stop time reaches. A Stop time is a clock reading, so a run cannot be stored
# as longer than this anyway; letting an open one reach further only ever told a lie.
OPEN_REACH = DAY


def _covering(station, d, t):
	"""The entry whose run covers day d at time t, with its (start, end). (None, None, None) if none."""
	r = _latest(station, d, t + ":59", False)
	if not r:
		return None, None, None
	s, e = _span(r.entry_date, r.entry_time, r.stop_time)
	at = datetime.datetime.combine(getdate(d), _t(t))
	if e is None:
		if at - s > OPEN_REACH:
			return None, None, None  # open, but that was a day ago and more: nothing is known of now
	elif at >= e:
		return None, None, None  # that run had already stopped
	return r, s, e


def _ends_at(st_name, d, t, end, e0):
	"""When the run starting at (d, t) ends: the earlier of the end of the run it is cut out of and
	the start of the next entry on record. None when nothing close enough follows - then the entry
	stays open, and whichever switch is typed next will close it."""
	fin = e0
	nxt = _next(st_name, d, t)
	if nxt:
		n = _span(nxt.entry_date, nxt.entry_time, None)[0]
		if fin is None or n < fin:
			fin = n
	if fin is not None and fin - end > DAY:
		return None
	return fin


@frappe.whitelist()
def state_at(station, date=None, time=None):
	"""The run going on at that day and time, whether or not it has since stopped."""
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

	fin = _ends_at(st["name"], d, t, end, e0) if run else None

	stopped = []
	if cur:
		if e0 is None:
			stopped = _close(cur, end)
		else:
			doc0 = frappe.get_doc(RUN, cur.name)
			doc0.stop_time = t
			doc0.save()
			stopped = [doc0.name]

	started = None
	if run:
		_check_kw(st, kw, end, fin)
		doc = frappe.new_doc(RUN)
		doc.update(dict(entry_date=d, entry_time=t, station=st["name"], running_pumps=", ".join(run), running_kw=kw,
			remarks=str(x.get("remarks") or "").strip()[:500], recorded_by=get_fullname(), **nums))
		doc.insert()
		doc.db_set("stop_time", fin.strftime("%H:%M") if fin else None, update_modified=False)
		started = doc.name
	return {"stopped": stopped, "started": started, "time": t, "running": run, "running_kw": kw,
		"stop_time": fin.strftime("%H:%M") if fin else "", "sealed": bool(fin)}


def _write(x, d):
	"""A reading on a run that is not being touched."""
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
