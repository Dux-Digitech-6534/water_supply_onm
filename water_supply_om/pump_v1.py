"""Pump running log at the intake and at the WTP: which pumps run at a time, with the energy meter (KWH, KVAH)
and flow meter readings at that time.

The pumps, their kW and the most kW that may run together come from the WOM Pump Station master (one station
per site). A new module, so it goes live without a restart.
"""

import json
import os
import re

import frappe
from frappe import _
from frappe.utils import flt, get_fullname, getdate, today

from water_supply_om.service_v6 import _can_manage, _guard

STATION, RUN = "WOM Pump Station", "WOM Pump Running"
NUMS = ("kwh", "kvah", "flow_meter")
LABELS = ("entry_date", "entry_time", "station", "running_pumps", "running_kw") + NUMS + ("remarks", "recorded_by")
NOT_ENTERED = -1  # Float columns are NOT NULL: -1 = not entered (as in the service)


def _ready():
	return bool(frappe.db.exists("DocType", STATION) and frappe.db.exists("DocType", RUN))


def _station(name):
	d = frappe.get_doc(STATION, name)
	return {"name": d.name, "site": d.site, "max_kw": flt(d.max_running_kw), "pumps": [{"label": p.pump_label, "kw": flt(p.kw)} for p in d.pumps if p.active]}


@frappe.whitelist()
def stations():
	"""Active pump stations with their active pumps, and the labels of the running log."""
	_guard()
	if not _ready():
		return {"ready": False}
	m = frappe.get_meta(RUN)
	names = frappe.get_all(STATION, filters={"active": 1}, order_by="sort_order asc, name asc", pluck="name")
	return {"ready": True, "stations": [_station(n) for n in names], "labels": {f: m.get_label(f) for f in LABELS}, "can_manage": _can_manage()}


@frappe.whitelist()
def list_entries(station, from_date, to_date):
	_guard()
	if not _ready():
		return []
	rows = frappe.get_all(RUN, filters={"station": station, "entry_date": ("between", [getdate(from_date), getdate(to_date)])},
		fields=["name", "entry_date", "entry_time", "running_pumps", "running_kw", "remarks", "recorded_by"] + list(NUMS),
		order_by="entry_date desc, entry_time desc, creation desc", limit_page_length=0)
	for r in rows:
		r.entry_date = str(r.entry_date)
		r.entry_time = str(r.entry_time or "")[:5].rjust(5, "0") if r.entry_time else ""
		for k in NUMS:
			r[k] = None if flt(r[k]) < 0 else flt(r[k])
		r.running = [x.strip() for x in (r.running_pumps or "").split(",") if x.strip()]
	return rows


@frappe.whitelist(methods=["POST"])
def save_entry(data):
	"""One entry = the pumps running at that time. The kW of the running pumps may not pass the station's limit."""
	_guard()
	x = frappe.parse_json(data) or {}
	d = getdate(x.get("date")) if x.get("date") else None
	if not d:
		frappe.throw(_("Date is required."))
	if d > getdate(today()):
		frappe.throw(_("An entry cannot be saved for a future date."))
	if d != getdate(today()) and not _can_manage():
		frappe.throw(_("Only a Water Supply O&M manager can save an entry for an earlier date."), frappe.PermissionError)
	t = str(x.get("time") or "").strip()
	if not re.fullmatch(r"([01]?\d|2[0-3]):[0-5]\d(:[0-5]\d)?", t):
		frappe.throw(_("Enter the time."))
	if not x.get("station") or not frappe.db.exists(STATION, x.get("station")):
		frappe.throw(_("Pick the pump station."))
	st = _station(x.get("station"))
	kw_of = {p["label"]: p["kw"] for p in st["pumps"]}
	asked = set(x.get("running") or [])
	unknown = asked - set(kw_of)
	if unknown:
		frappe.throw(_("Unknown pump: {0}").format(", ".join(sorted(unknown))))
	run = [p["label"] for p in st["pumps"] if p["label"] in asked]  # in the master's order
	kw = sum(kw_of[p] for p in run)
	if kw > st["max_kw"]:
		frappe.throw(_("{0} kW cannot run together at {1} — at most {2} kW.").format("{:g}".format(kw), st["name"], "{:g}".format(st["max_kw"])))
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
	doc.update(dict(entry_date=d, entry_time=t, station=st["name"], running_pumps=", ".join(run), running_kw=kw,
		remarks=str(x.get("remarks") or "").strip()[:500], recorded_by=get_fullname(), **nums))
	doc.insert()
	return {"name": doc.name}


@frappe.whitelist(methods=["POST"])
def delete_entry(name):
	_guard()
	if not _can_manage():
		frappe.throw(_("Only a Water Supply O&M manager can delete an entry."), frappe.PermissionError)
	frappe.delete_doc(RUN, name)
	return {"deleted": name}


def seed_pump_stations():
	"""Pump stations from data/pump_stations.json; existing ones are left as they are.

	bench --site <site> execute water_supply_om.pump_v1.seed_pump_stations
	"""
	with open(os.path.join(os.path.dirname(__file__), "data", "pump_stations.json"), encoding="utf-8") as f:
		rows = json.load(f)
	added = 0
	for r in rows:
		if not frappe.db.exists(STATION, r["station_name"]):
			frappe.get_doc(dict(r, doctype=STATION)).insert(ignore_permissions=True)
			added += 1
	frappe.db.commit()
	return added


def seed_lab_header():
	"""Lab report header lines (data/lab_report_header.txt) into WOM Settings, only when the field is empty.

	bench --site <site> execute water_supply_om.pump_v1.seed_lab_header
	"""
	s = frappe.get_single("WOM Settings")
	if not s.meta.has_field("lab_report_header") or (s.get("lab_report_header") or "").strip():
		return 0
	with open(os.path.join(os.path.dirname(__file__), "data", "lab_report_header.txt"), encoding="utf-8") as f:
		s.lab_report_header = f.read().strip()
	s.save(ignore_permissions=True)
	frappe.db.commit()
	return 1
