"""Pump running log, version 6: everything of pump_v5, plus PF (power factor) with the readings.

PF is taken and shown only once the WOM Pump Running doctype has the pf field (0 < PF <= 1; empty = not entered).
Entries saved before the field existed read PF 0 = not entered. A new module, so it goes live without a restart.
"""

import datetime
import re

import frappe
from frappe import _
from frappe.utils import add_days, flt, get_fullname, getdate, today

from water_supply_om.pump_v1 import NOT_ENTERED
from water_supply_om.pump_v4 import (  # noqa: F401  (whitelisted in pump_v1 … pump_v4, served from here too)
	NUMS,
	RUN,
	STATION,
	TIME,
	_can_manage,
	_guard,
	_has_stop,
	_station,
	delete_entry,
	save_entry,
	seed_lab_header,
	seed_pump_stations,
	seed_tod_slots,
)
from water_supply_om.pump_v4 import stations as _stations_v4
from water_supply_om.pump_v2 import _ready, _tod

DAY = datetime.timedelta(days=1)
BASE = ["name", "entry_date", "entry_time", "stop_time", "running_pumps", "running_kw", "remarks", "recorded_by", "creation"]


def _nums():
	"""The readings of an entry: KWH, KVAH, Flow meter, and PF once the doctype has it."""
	return tuple(NUMS) + (("pf",) if frappe.get_meta(RUN).has_field("pf") else ())


def _fields():
	return BASE + list(_nums())


@frappe.whitelist()
def stations():
	o = _stations_v4()
	if o.get("ready"):
		m = frappe.get_meta(RUN)
		o["nums"] = list(_nums())
		for k in o["nums"]:
			o["labels"][k] = m.get_label(k)
	return o


def _set(v):
	"""A Time value is there (00:00 comes back as a zero timedelta, which is falsy)."""
	return v is not None and str(v).strip() != ""


def _hm(t):
	if not _set(t):
		return ""
	p = str(t).split(":")
	return "%02d:%02d" % (int(p[0] or 0), int(p[1] or 0)) if len(p) >= 2 else ""


def _t(v):
	p = _hm(v).split(":")
	return datetime.time(int(p[0]), int(p[1]))


def _span(date, start, stop):
	"""(start, end) datetimes of an entry; end None = no Stop time; a Stop not after the Start = the next day."""
	s = datetime.datetime.combine(getdate(date), _t(start))
	if not _set(stop):
		return s, None
	e = datetime.datetime.combine(getdate(date), _t(stop))
	if e <= s:
		e += DAY
	return s, e


def _hours(date, start, stop):
	s, e = _span(date, start, stop)
	return round((e - s).total_seconds() / 3600, 2) if e else None


def _check_kw(st, kw, s, e, skip=None):
	"""Refuse when this entry's kW + the kW of other closed entries running at the same time pass the limit."""
	rows = frappe.get_all(RUN, filters={"station": st["name"], "entry_date": (">=", add_days(s.date(), -1)), "stop_time": ("is", "set")},
		fields=["name", "entry_date", "entry_time", "stop_time", "running_kw"], limit_page_length=0)
	spans = []
	for r in rows:
		if r.name == skip:
			continue
		a, b = _span(r.entry_date, r.entry_time, r.stop_time)
		if b and a < (e or s + datetime.timedelta(seconds=1)) and s < b:
			spans.append((a, b, flt(r.running_kw)))
	for t in [s] + [a for a, b, k in spans if a > s]:
		if e and t >= e:
			continue
		tot = kw + sum(k for a, b, k in spans if a <= t < b)
		if tot > st["max_kw"] + 1e-9:
			frappe.throw(_("At {0} the pumps running together would be {1} kW at {2} — at most {3} kW.").format(
				t.strftime("%d-%m-%Y %H:%M"), "{:g}".format(tot), st["name"], "{:g}".format(st["max_kw"])))


def _pumps(r):
	return [x.strip() for x in (r.running_pumps or "").split(",") if x.strip()]


def _row(r):
	stop = r.get("stop_time")
	o = {"name": r.name, "entry_date": str(r.entry_date), "entry_time": _hm(r.entry_time), "stop_time": _hm(stop),
		"running_pumps": r.running_pumps, "running_kw": flt(r.running_kw), "remarks": r.remarks, "recorded_by": r.recorded_by,
		"running": _pumps(r), "hours": _hours(r.entry_date, r.entry_time, stop) if _set(stop) else None}
	for k in _nums():
		v = flt(r.get(k))
		o[k] = None if v < 0 or (k == "pf" and v <= 0) else v
	return o


@frappe.whitelist()
def list_entries(station, from_date, to_date):
	_guard()
	if not _ready():
		return []
	rows = frappe.get_all(RUN, filters={"station": station, "entry_date": ("between", [getdate(from_date), getdate(to_date)])},
		fields=_fields(), order_by="entry_date desc, entry_time desc, creation desc", limit_page_length=0)
	return [_row(r) for r in rows]


@frappe.whitelist()
def report_data(station, from_date, to_date):
	"""Entries of the period, oldest first, with the last entry before it."""
	_guard()
	if not _ready():
		return {"entries": [], "tod": None}
	a, z = getdate(from_date), getdate(to_date)
	if z < a:
		a, z = z, a
	before = frappe.get_all(RUN, filters={"station": station, "entry_date": ("<", a)}, fields=_fields(), order_by="entry_date desc, entry_time desc, creation desc", limit=1)
	rows = frappe.get_all(RUN, filters={"station": station, "entry_date": ("between", [a, z])}, fields=_fields(), order_by="entry_date asc, entry_time asc, creation asc", limit_page_length=0)
	out = []
	for r in before + rows:
		x = _row(r)
		x.update({"date": x["entry_date"], "time": x["entry_time"]})
		out.append(x)
	return {"entries": out, "tod": _tod(), "station": _station(station)}


@frappe.whitelist(methods=["POST"])
def set_stop(name, stop_time):
	"""Set (or change) the Stop time of an entry — the day of the entry or the day after, or a manager for older ones."""
	_guard()
	if not _has_stop():
		frappe.throw(_("Stop time is not set up yet."))
	doc = frappe.get_doc(RUN, name)
	stop = str(stop_time or "").strip()
	if not re.fullmatch(TIME, stop):
		frappe.throw(_("Enter a valid stop time."))
	if _hm(stop) == _hm(doc.entry_time):
		frappe.throw(_("The stop time is the same as the start time."))
	if getdate(doc.entry_date) < getdate(add_days(today(), -1)) and not _can_manage():
		frappe.throw(_("Only a Water Supply O&M manager can change an older entry."), frappe.PermissionError)
	s, e = _span(doc.entry_date, doc.entry_time, stop)
	_check_kw(_station(doc.station), flt(doc.running_kw), s, e, skip=doc.name)
	doc.stop_time = _hm(stop)
	doc.save()
	return {"name": doc.name, "hours": _hours(doc.entry_date, doc.entry_time, stop)}


def _latest(station, d, t, strict):
	"""The latest entry of the station that starts before (strict) or at the day d, time t."""
	cols = ", ".join("`%s`" % f for f in _fields())
	r = frappe.db.sql("select %s from `tab%s` where station=%%s and (entry_date < %%s or (entry_date = %%s and entry_time %s %%s)) "
		"order by entry_date desc, entry_time desc, creation desc limit 1" % (cols, RUN, "<" if strict else "<="), (station, d, d, t), as_dict=True)
	return r[0] if r else None


@frappe.whitelist()
def running_now(station, date=None, time=None):
	"""The entry running at that day and time: the latest entry, when it has no Stop time yet."""
	_guard()
	if not _ready() or not _has_stop():
		return None
	d = getdate(date or today())
	t = _hm(time) if time and re.fullmatch(TIME, str(time).strip()) else "23:59"
	r = _latest(station, d, t + ":59", False)
	return _row(r) if r and not _set(r.stop_time) else None


def _close(cur, end):
	"""Stop the running entry at end; a run of a day or more is cut at midnight into one entry per day."""
	s0, _e = _span(cur.entry_date, cur.entry_time, None)
	doc = frappe.get_doc(RUN, cur.name)
	if end - s0 < DAY:
		doc.stop_time = end.strftime("%H:%M")
		doc.save()
		return [doc.name]
	doc.stop_time = "00:00"
	doc.save()
	names, d = [doc.name], s0.date() + DAY
	while d <= end.date():
		if d == end.date() and end.time() == datetime.time(0, 0):
			break
		c = frappe.new_doc(RUN)
		c.update(dict(entry_date=d, entry_time="00:00", stop_time="00:00" if d < end.date() else end.strftime("%H:%M"), station=cur.get("station") or doc.station,
			running_pumps=cur.running_pumps, running_kw=flt(cur.running_kw), remarks="", recorded_by=cur.recorded_by, **{k: NOT_ENTERED for k in _nums()}))
		c.insert()
		names.append(c.name)
		d += DAY
	return names


@frappe.whitelist(methods=["POST"])
def switch(data):
	"""The ticked pumps run from this time on: the running entry is stopped at this time and a new one starts."""
	_guard()
	if not _has_stop():
		frappe.throw(_("Stop time is not set up yet."))
	x = frappe.parse_json(data) or {}
	d = getdate(x.get("date")) if x.get("date") else None
	if not d:
		frappe.throw(_("Date is required."))
	if d > getdate(today()):
		frappe.throw(_("An entry cannot be saved for a future date."))
	if d != getdate(today()) and not _can_manage():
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
		frappe.throw(_("{0} kW cannot run together at {1} — at most {2} kW.").format("{:g}".format(kw), st["name"], "{:g}".format(st["max_kw"])))
	end = datetime.datetime.combine(d, _t(t))
	last = _latest(st["name"], d, "23:59:59", False)
	if last and not _set(last.stop_time) and _span(last.entry_date, last.entry_time, None)[0] >= end:
		frappe.throw(_("The pumps running now started at {0} — the time must be after it.").format(_hm(last.entry_time)))
	cur = _latest(st["name"], d, t + ":00", True)
	if cur and _set(cur.stop_time):
		cur = None
	if cur:
		cur.station = st["name"]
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
	stopped = _close(cur, end) if cur else []
	started = None
	if run:
		_check_kw(st, kw, end, None)
		doc = frappe.new_doc(RUN)
		doc.update(dict(entry_date=d, entry_time=t, station=st["name"], running_pumps=", ".join(run), running_kw=kw,
			remarks=str(x.get("remarks") or "").strip()[:500], recorded_by=get_fullname(), **nums))
		doc.insert()
		doc.db_set("stop_time", None, update_modified=False)  # insert fills every empty Time field with now; this entry is still running
		started = doc.name
	return {"stopped": stopped, "started": started, "time": t}
