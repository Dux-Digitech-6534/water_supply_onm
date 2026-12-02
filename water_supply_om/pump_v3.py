"""Pump running log, version 3: everything of pump_v2, plus a Stop time on each entry.

An entry = the ticked pumps run from its Start time to its Stop time (a Stop earlier than the Start = the next day).
The Stop time can be given with the entry or later (set_stop). The kW of the pumps running at the same time
(this entry + other entries that have a Start and a Stop) may not pass the station's limit. An entry without a Stop
(older entries, or one still running) is not counted for other entries. A new module, so it goes live without a restart.
"""

import datetime
import json
import re

import frappe
from frappe import _
from frappe.utils import add_days, flt, get_fullname, getdate, today

from water_supply_om.pump_v1 import NOT_ENTERED
from water_supply_om.pump_v2 import (  # noqa: F401  (whitelisted in pump_v1 / pump_v2, served from here too)
	NUMS,
	RUN,
	STATION,
	_guard,
	_hm,
	_ready,
	_station,
	_tod,
	delete_entry,
	seed_lab_header,
	seed_pump_stations,
	seed_tod_slots,
)
from water_supply_om.pump_v2 import stations as _stations_v2
from water_supply_om.service_v6 import _can_manage

TIME = r"([01]?\d|2[0-3]):[0-5]\d(:[0-5]\d)?"


def _has_stop():
	return frappe.get_meta(RUN).has_field("stop_time")


def _t(v):
	p = str(v or "").split(":")
	return datetime.time(int(p[0]), int(p[1]))


def _span(date, start, stop):
	"""(start, end) datetimes of an entry; end None = no Stop time; a Stop not after the Start = the next day."""
	s = datetime.datetime.combine(getdate(date), _t(start))
	if not stop:
		return s, None
	e = datetime.datetime.combine(getdate(date), _t(stop))
	if e <= s:
		e += datetime.timedelta(days=1)
	return s, e


def _hours(date, start, stop):
	s, e = _span(date, start, stop)
	return round((e - s).total_seconds() / 3600, 2) if e else None


def _check_kw(st, kw, s, e, skip=None):
	"""Refuse when this entry's kW + the kW of other closed entries running at the same time pass the limit."""
	if not _has_stop():
		return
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


@frappe.whitelist()
def stations():
	o = _stations_v2()
	if o.get("ready"):
		m = frappe.get_meta(RUN)
		o["labels"]["stop_time"] = m.get_label("stop_time") if _has_stop() else _("Stop time")
		o["labels"]["hours"] = _("Hours")
		o["has_stop"] = _has_stop()
	return o


def _row(r):
	o = {"name": r.name, "entry_date": str(r.entry_date), "entry_time": _hm(r.entry_time), "stop_time": _hm(r.get("stop_time")) if r.get("stop_time") else "",
		"running_pumps": r.running_pumps, "running_kw": flt(r.running_kw), "remarks": r.remarks, "recorded_by": r.recorded_by,
		"running": [x.strip() for x in (r.running_pumps or "").split(",") if x.strip()]}
	o["hours"] = _hours(r.entry_date, r.entry_time, r.get("stop_time")) if r.get("stop_time") else None
	for k in NUMS:
		o[k] = None if flt(r.get(k)) < 0 else flt(r.get(k))
	return o


@frappe.whitelist()
def list_entries(station, from_date, to_date):
	_guard()
	if not _ready():
		return []
	f = ["name", "entry_date", "entry_time", "running_pumps", "running_kw", "remarks", "recorded_by"] + list(NUMS) + (["stop_time"] if _has_stop() else [])
	rows = frappe.get_all(RUN, filters={"station": station, "entry_date": ("between", [getdate(from_date), getdate(to_date)])},
		fields=f, order_by="entry_date desc, entry_time desc, creation desc", limit_page_length=0)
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
	f = ["name", "entry_date", "entry_time", "running_pumps", "running_kw", "remarks", "recorded_by"] + list(NUMS) + (["stop_time"] if _has_stop() else [])
	before = frappe.get_all(RUN, filters={"station": station, "entry_date": ("<", a)}, fields=f, order_by="entry_date desc, entry_time desc, creation desc", limit=1)
	rows = frappe.get_all(RUN, filters={"station": station, "entry_date": ("between", [a, z])}, fields=f, order_by="entry_date asc, entry_time asc, creation asc", limit_page_length=0)
	out = []
	for r in before + rows:
		x = _row(r)
		x.update({"date": x["entry_date"], "time": x["entry_time"]})
		out.append(x)
	return {"entries": out, "tod": _tod(), "station": _station(station)}


@frappe.whitelist(methods=["POST"])
def save_entry(data):
	"""One entry = the ticked pumps running from the Start time to the Stop time (Stop may be empty, to be set later)."""
	_guard()
	x = frappe.parse_json(data) or {}
	d = getdate(x.get("date")) if x.get("date") else None
	if not d:
		frappe.throw(_("Date is required."))
	if d > getdate(today()):
		frappe.throw(_("An entry cannot be saved for a future date."))
	if d != getdate(today()) and not _can_manage():
		frappe.throw(_("Only a Water Supply O&M manager can save an entry for an earlier date."), frappe.PermissionError)
	start = str(x.get("time") or x.get("start") or "").strip()
	stop = str(x.get("stop") or "").strip()
	if not re.fullmatch(TIME, start):
		frappe.throw(_("Enter the start time."))
	if stop and not re.fullmatch(TIME, stop):
		frappe.throw(_("Enter a valid stop time."))
	if stop and _hm(stop) == _hm(start):
		frappe.throw(_("The stop time is the same as the start time."))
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
	s, e = _span(d, start, stop)
	_check_kw(st, kw, s, e)
	nums = {}
	for k in NUMS:
		v = x.get(k)
		if v in (None, ""):
			nums[k] = NOT_ENTERED
		elif flt(v) < 0:
			frappe.throw(_("Readings cannot be negative."))
		else:
			nums[k] = flt(v)
	doc = frappe.new_doc(RUN)
	doc.update(dict(entry_date=d, entry_time=start, station=st["name"], running_pumps=", ".join(run), running_kw=kw,
		remarks=str(x.get("remarks") or "").strip()[:500], recorded_by=get_fullname(), **nums))
	if stop and _has_stop():
		doc.stop_time = stop
	doc.insert()
	return {"name": doc.name}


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
	if e > datetime.datetime.now() + datetime.timedelta(minutes=5):
		frappe.throw(_("The stop time is in the future."))
	_check_kw(_station(doc.station), flt(doc.running_kw), s, e, skip=doc.name)
	doc.stop_time = stop
	doc.save()
	return {"name": doc.name, "hours": _hours(doc.entry_date, doc.entry_time, stop)}
