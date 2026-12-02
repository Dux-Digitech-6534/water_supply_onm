"""Pump running log, version 2: everything of pump_v1, plus the TOD (time of day) slots and the data for the
pump running report (energy by TOD slot = running kW x hours, worked out on the page).

The TOD slots come from the WOM TOD Slot master. A new module, so it goes live without a restart.
"""

import json
import os

import frappe
from frappe.utils import flt, getdate

from water_supply_om.pump_v1 import (  # noqa: F401  (whitelisted in pump_v1, served from here too)
	NUMS,
	RUN,
	STATION,
	_guard,
	_ready,
	_station,
	delete_entry,
	list_entries,
	save_entry,
	seed_lab_header,
	seed_pump_stations,
)
from water_supply_om.pump_v1 import stations as _stations_v1

TOD = "WOM TOD Slot"
FIELDS = ["entry_date", "entry_time", "running_pumps", "running_kw"] + list(NUMS)
ORDER = "entry_date {0}, entry_time {0}, creation {0}"


def _hm(t):
	p = str(t or "").split(":")
	return "%02d:%02d" % (int(p[0] or 0), int(p[1] or 0)) if len(p) >= 2 else ""


def _tod():
	"""Active TOD slots in their order, or None while the master does not exist."""
	if not frappe.db.exists("DocType", TOD):
		return None
	rows = frappe.get_all(TOD, filters={"active": 1}, fields=["slot_name", "from_time", "to_time"], order_by="sort_order asc, slot_name asc")
	return [{"name": r.slot_name, "from": _hm(r.from_time), "to": _hm(r.to_time)} for r in rows]


@frappe.whitelist()
def stations():
	o = _stations_v1()
	if o.get("ready"):
		o["tod"] = _tod()
	return o


def _row(r):
	o = {"date": str(r.entry_date), "time": _hm(r.entry_time), "running_kw": flt(r.running_kw),
		"running": [x.strip() for x in (r.running_pumps or "").split(",") if x.strip()]}
	for k in NUMS:
		o[k] = None if flt(r.get(k)) < 0 else flt(r.get(k))
	return o


@frappe.whitelist()
def report_data(station, from_date, to_date):
	"""Entries of the period, oldest first, with the last entry before it (the pumps running when the period starts)."""
	_guard()
	if not _ready():
		return {"entries": [], "tod": None}
	a, z = getdate(from_date), getdate(to_date)
	if z < a:
		a, z = z, a
	before = frappe.get_all(RUN, filters={"station": station, "entry_date": ("<", a)}, fields=FIELDS, order_by=ORDER.format("desc"), limit=1)
	rows = frappe.get_all(RUN, filters={"station": station, "entry_date": ("between", [a, z])}, fields=FIELDS, order_by=ORDER.format("asc"), limit_page_length=0)
	return {"entries": [_row(r) for r in before + rows], "tod": _tod(), "station": _station(station)}


def seed_tod_slots():
	"""TOD slots from data/tod_slots.json; existing ones are left as they are.

	bench --site <site> execute water_supply_om.pump_v2.seed_tod_slots
	"""
	with open(os.path.join(os.path.dirname(__file__), "data", "tod_slots.json"), encoding="utf-8") as f:
		rows = json.load(f)
	added = 0
	for r in rows:
		if not frappe.db.exists(TOD, r["slot_name"]):
			frappe.get_doc(dict(r, doctype=TOD)).insert(ignore_permissions=True)
			added += 1
	frappe.db.commit()
	return added
