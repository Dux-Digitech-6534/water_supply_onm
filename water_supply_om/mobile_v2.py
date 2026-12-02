"""Water Supply O&M mobile app, version 2: history() — the entries of one kind for a date range (back dates too), for
the Entries card of each screen of /wom/m and for its dashboard cards. Read only; boot and the save methods stay in
mobile_v1. A new module, so it goes live without a restart.

Who may read: a user who may enter that kind (as in mobile_v1) or who may open the O&M desk page. Pump entries follow
the user's pump stations (User Permissions), as in mobile_v1.
"""

import frappe
from frappe import _
from frappe.utils import date_diff, flt, getdate

from water_supply_om import pump_v6
from water_supply_om.mobile_v1 import MODULES, _can, _d, _desk, _q, _stations

MAX_DAYS = 366
MAX_ROWS = 500
FLOW_TYPES = ("Bulk Water Meter", "OHT Meter", "Village Meter")


def _between(a, z):
	return ["between", [a, z]]


def _labels():
	return dict(frappe.get_all("WOM Flow Meter", fields=["name", "meter_label"], as_list=True))


def _intake(a, z):
	lab = _labels()
	return [{"date": _d(r.reading_date), "time": pump_v6._hm(r.reading_time), "meter": lab.get(r.meter) or r.meter or "",
		"prev": flt(r.previous_reading), "curr": flt(r.current_reading), "kl": flt(r.water_drawn_kl), "by": r.recorded_by or "", "remarks": r.remarks or ""}
		for r in frappe.get_all(MODULES["intake"], filters={"reading_date": _between(a, z)}, order_by="reading_date desc, reading_time desc, creation desc",
			fields=["reading_date", "reading_time", "meter", "previous_reading", "current_reading", "water_drawn_kl", "recorded_by", "remarks"])]


def _pump(a, z):
	sts = _stations()
	if not sts:
		return []
	out = []
	for r in frappe.get_all(MODULES["pump"], filters={"station": ["in", sts], "entry_date": _between(a, z)},
			fields=list(dict.fromkeys(pump_v6._fields() + ["station"])), order_by="entry_date desc, entry_time desc, creation desc"):
		o = pump_v6._row(r)
		o["station"] = r.station
		out.append(o)
	return out


def _wtp(a, z):
	rows = frappe.get_all(MODULES["wtp"], filters={"entry_date": _between(a, z)}, order_by="entry_date desc",
		fields=["name", "entry_date", "cw_meter", "start_reading", "end_reading", "clear_water_kl", "remarks"])
	dos = {}
	if rows:
		for x in frappe.get_all("WOM WTP Dosing", filters={"parenttype": MODULES["wtp"], "parent": ["in", [r.name for r in rows]]},
				fields=["parent", "chemical", "qty"], order_by="parent asc, idx asc"):
			dos.setdefault(x.parent, []).append({"chem": x.chemical, "qty": flt(x.qty)})
	lab = _labels()
	return [{"date": _d(r.entry_date), "meter": lab.get(r.cw_meter) or r.cw_meter or "", "start": flt(r.start_reading), "end": flt(r.end_reading),
		"kl": flt(r.clear_water_kl), "dosing": dos.get(r.name, []), "remarks": r.remarks or ""} for r in rows]


def _wq(a, z):
	return [{"date": _d(x.test_date), "time": pump_v6._hm(x.test_time), "by": x.recorded_by or "",
		"r": {"ph": _q(x.raw_ph), "tu": _q(x.raw_turbidity), "cl": _q(x.raw_chlorine)}, "c": {"ph": _q(x.clear_ph), "tu": _q(x.clear_turbidity), "cl": _q(x.clear_chlorine)}}
		for x in frappe.get_all(MODULES["wq"], filters={"test_date": _between(a, z)}, order_by="test_date desc, test_time desc, creation desc",
			fields=["test_date", "test_time", "recorded_by", "raw_ph", "raw_turbidity", "raw_chlorine", "clear_ph", "clear_turbidity", "clear_chlorine"])]


def _flow(a, z):
	"""One line a day: meters read, of the active flow meters, and the KL they show (end − start) × MF."""
	mf = {m.name: flt(m.mf) or 1 for m in frappe.get_all("WOM Flow Meter", fields=["name", "mf"])}
	of = frappe.db.count("WOM Flow Meter", {"active": 1, "meter_type": ["in", FLOW_TYPES]})
	days = {}
	for r in frappe.get_all(MODULES["flow"], filters={"reading_date": _between(a, z)}, fields=["reading_date", "meter", "start_reading", "end_reading", "status"]):
		d = days.setdefault(_d(r.reading_date), {"date": _d(r.reading_date), "n": 0, "of": of, "kl": 0.0, "off": 0})
		d["n"] += 1
		if (r.status or "Working") != "Working":
			d["off"] += 1
		if r.start_reading is not None and r.end_reading is not None:
			d["kl"] += (flt(r.end_reading) - flt(r.start_reading)) * mf.get(r.meter, 1)
	return sorted(days.values(), key=lambda x: x["date"], reverse=True)


def _pressure(a, z):
	cs = frappe.get_all(MODULES["pressure"], filters={"check_date": _between(a, z)}, order_by="check_date desc, check_time desc, creation desc",
		fields=["name", "check_date", "check_time", "village", "tested_by"])
	rows = {}
	if cs:
		for x in frappe.get_all("WOM Pressure Check Row", filters={"parenttype": MODULES["pressure"], "parent": ["in", [c.name for c in cs]]},
				fields=["parent", "pressure_m", "chlorine_ppm"]):
			rows.setdefault(x.parent, []).append(x)
	out = []
	for c in cs:
		rs = rows.get(c.name, [])
		p = [flt(x.pressure_m) for x in rs if x.pressure_m is not None and flt(x.pressure_m) >= 0]
		cl = [q for q in (_q(x.chlorine_ppm) for x in rs) if q is not None]
		out.append({"date": _d(c.check_date), "time": pump_v6._hm(c.check_time), "village": c.village or "", "by": c.tested_by or "", "n": len(rs),
			"pmin": min(p) if p else None, "clmin": min(cl) if cl else None})
	return out


def _complaint(a, z):
	return [{"id": c.name, "name": c.caller_name or "", "village": c.village or "", "cat": c.category or "", "type": c.complaint_type or "",
		"status": c.status or "Open", "recv": _d(c.received_date), "res": _d(c.resolved_date)}
		for c in frappe.get_all(MODULES["complaint"], filters={"received_date": _between(a, z)}, order_by="received_date desc, name desc",
			fields=["name", "caller_name", "village", "category", "complaint_type", "status", "received_date", "resolved_date"])]


def _power(a, z):
	return [{"date": _d(r.reading_date), "site": r.site or "", "start": flt(r.start_reading), "end": flt(r.end_reading), "kwh": flt(r.kwh),
		"fail": flt(r.power_failure_hours), "func": r.functional or ""}
		for r in frappe.get_all(MODULES["power"], filters={"reading_date": _between(a, z)}, order_by="reading_date desc, site asc",
			fields=["reading_date", "site", "start_reading", "end_reading", "kwh", "power_failure_hours", "functional"])]


FETCH = {"intake": _intake, "pump": _pump, "wtp": _wtp, "wq": _wq, "flow": _flow, "pressure": _pressure, "complaint": _complaint, "power": _power}


@frappe.whitelist()
def history(kind, from_date, to_date):
	"""Entries of one kind from from_date to to_date (both included), newest first; at most MAX_ROWS."""
	if frappe.session.user == "Guest":
		frappe.throw(_("Please sign in."), frappe.PermissionError)
	if kind not in FETCH:
		frappe.throw(_("Unknown entry kind."))
	if not (_can(kind) or _desk()):
		frappe.throw(_("You do not have permission for this entry."), frappe.PermissionError)
	a, z = getdate(from_date), getdate(to_date)
	if not a or not z:
		frappe.throw(_("Pick the From and To dates."))
	if a > z:
		a, z = z, a
	if date_diff(z, a) >= MAX_DAYS:
		frappe.throw(_("Pick at most {0} days.").format(MAX_DAYS))
	rows = FETCH[kind](a, z)
	return {"from": str(a), "to": str(z), "rows": rows[:MAX_ROWS], "more": len(rows) > MAX_ROWS}
