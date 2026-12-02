"""Water Supply O&M mobile app (/wom/m): who is signed in, what they may enter, the lists the forms need, and one
save method per kind of entry. A new module, so it goes live without a restart.

Access follows the DocType permissions (Role Permission Manager): a module is offered and saved only when the
user may create its DocType, so no role name is written here. Pump stations also follow User Permissions on
WOM Pump Station when a user has them. Every record is saved as the signed-in user, so Frappe checks the
permission again. An entry sent twice by the offline queue is saved once: by its date + meter, or by client_ref.
"""

import datetime
import re

import frappe
from frappe import _
from frappe.utils import add_days, cint, flt, get_fullname, getdate, nowdate

from water_supply_om import pump_v6
from water_supply_om.service_v6 import NOT_ENTERED, _can_manage, _num, _power_meters, _quality, _upsert

# module -> the DocType its entries are saved in
MODULES = {
	"intake": "WOM Intake Reading",
	"pump": "WOM Pump Running",
	"wtp": "WOM WTP Entry",
	"wq": "WOM Water Quality Test",
	"flow": "WOM Flow Reading",
	"pressure": "WOM Pressure Check",
	"complaint": "WOM Complaint",
	"power": "WOM Power Reading",
}
# A phone that was offline may still send yesterday's entry; earlier dates need a manager (as on the desk page).
OFFLINE_DAYS = 1
PAGE = "water_supply_om"


def _can(module):
	return bool(frappe.has_permission(MODULES[module], "create"))


def _desk():
	"""The O&M desk page (bill, reports, masters) is open to this user."""
	try:
		return bool(frappe.get_doc("Page", PAGE).is_permitted())
	except Exception:
		return False


def _need(module):
	if frappe.session.user == "Guest":
		frappe.throw(_("Please sign in."), frappe.PermissionError)
	if not _can(module):
		frappe.throw(_("You do not have permission for this entry."), frappe.PermissionError)


def _day(v):
	d = getdate(v) if v else None
	if not d:
		frappe.throw(_("Date is required."))
	t = getdate(nowdate())
	if d > t:
		frappe.throw(_("An entry cannot be saved for a future date."))
	if d < add_days(t, -OFFLINE_DAYS) and not _can_manage():
		frappe.throw(_("Only a Water Supply O&M manager can save an entry for {0}.").format(d.strftime("%d-%m-%Y")), frappe.PermissionError)
	return d


def _gps(x):
	lat, lng = flt(x.get("lat")), flt(x.get("lng"))
	ok = -90 <= lat <= 90 and -180 <= lng <= 180 and (lat or lng)
	return {"latitude": lat if ok else 0, "longitude": lng if ok else 0}


def _n(v):
	"""A meter reading as typed (no exponent: 12189148, 56922.5)."""
	return ("%.3f" % flt(v)).rstrip("0").rstrip(".")


def _ref(x):
	return str(x.get("ref") or "").strip()[:140]


def _done(doctype, ref):
	"""The record this phone already saved with this client_ref (the offline queue sent it again)."""
	return frappe.db.get_value(doctype, {"client_ref": ref}, "name") if ref else None


def _time(x):
	t = str(x.get("time") or "").strip()
	return t[:5] if re.fullmatch(r"([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?", t) else datetime.datetime.now().strftime("%H:%M")


def _d(v):
	return str(v) if v else ""


def _stations():
	"""Active pump stations this user may use (User Permissions on WOM Pump Station, when the user has any)."""
	names = frappe.get_all(pump_v6.STATION, filters={"active": 1}, order_by="sort_order asc, name asc", pluck="name")
	up = (frappe.permissions.get_user_permissions(frappe.session.user) or {}).get(pump_v6.STATION)
	if up:
		allowed = {u.get("doc") for u in up}
		names = [n for n in names if n in allowed]
	return names


def _last_intake(meter, d):
	r = frappe.get_all(MODULES["intake"], filters={"meter": meter, "reading_date": ("<", d)}, fields=["reading_date", "current_reading"],
		order_by="reading_date desc", limit=1)
	return {"date": _d(r[0].reading_date), "v": flt(r[0].current_reading)} if r else None


def _last_flow(meter, d):
	"""The meter's last end reading before d: a daily reading or a reading sheet, the later one."""
	best = None
	r = frappe.get_all(MODULES["flow"], filters={"meter": meter, "reading_date": ("<", d)}, fields=["reading_date", "end_reading"],
		order_by="reading_date desc", limit=1)
	if r:
		best = {"date": _d(r[0].reading_date), "v": flt(r[0].end_reading)}
	s = frappe.db.sql("""select sh.to_date, r.end_reading from `tabWOM Reading Sheet Row` r join `tabWOM Reading Sheet` sh on sh.name = r.parent
		where r.meter = %s and sh.to_date < %s and r.parenttype = 'WOM Reading Sheet' order by sh.to_date desc limit 1""", (meter, d), as_dict=True)
	if s and (not best or _d(s[0].to_date) >= best["date"]):
		best = {"date": _d(s[0].to_date), "v": flt(s[0].end_reading)}
	return best


def _last_cw(d):
	r = frappe.get_all(MODULES["wtp"], filters={"entry_date": ("<", d), "end_reading": ("is", "set")}, fields=["entry_date", "cw_meter", "end_reading"],
		order_by="entry_date desc", limit=1)
	return {"date": _d(r[0].entry_date), "meter": r[0].cw_meter, "v": flt(r[0].end_reading)} if r else None


def _last_power(site, d):
	r = frappe.get_all(MODULES["power"], filters={"site": site, "reading_date": ("<", d)}, fields=["reading_date", "end_reading"],
		order_by="reading_date desc", limit=1)
	return {"date": _d(r[0].reading_date), "v": flt(r[0].end_reading)} if r else None


def _q(v):
	return None if v is None or flt(v) < 0 else flt(v)


# ---------------------------------------------------------------- read
@frappe.whitelist()
def boot(date=None):
	"""Who is signed in, the modules they may enter, and for those modules the lists and the day's entries."""
	if frappe.session.user == "Guest":
		frappe.throw(_("Please sign in."), frappe.PermissionError)
	mods = {k: _can(k) for k in MODULES}
	desk = _desk()
	if not any(mods.values()) and not desk:
		frappe.throw(_("Your user has no Water Supply O&M role. Ask the admin to give you one."), frappe.PermissionError)
	d = getdate(date) if date else getdate(nowdate())
	s = frappe.get_single("WOM Settings")
	out = {
		"user": frappe.session.user, "full_name": get_fullname(), "today": nowdate(), "date": str(d), "modules": mods, "desk": desk,
		"can_manage": _can_manage(), "offline_days": OFFLINE_DAYS, "project": {"name": s.project_name or "", "piu": s.piu or ""},
		"limits": {k: flt(s.get(f)) if s.get(f) not in (None, "") else None for k, f in (
			("rawPhMin", "raw_ph_min"), ("rawPhMax", "raw_ph_max"), ("clearPhMin", "clear_ph_min"), ("clearPhMax", "clear_ph_max"),
			("tuWarn", "turbidity_warn"), ("tuMax", "turbidity_max"), ("clMin", "chlorine_min"), ("clMax", "chlorine_max"),
			("tapClMin", "tap_chlorine_min"), ("tapClMax", "tap_chlorine_max"), ("pl", "pressure_limit"), ("sla", "complaint_sla_days"))},
	}
	meters = frappe.get_all("WOM Flow Meter", filters={"active": 1}, order_by="sort_order asc, name asc",
		fields=["name", "meter_label", "meter_type", "zone", "mf", "location"])
	if mods["intake"]:
		ms = [m for m in meters if m.meter_type == "Intake Meter"]
		out["intake"] = {
			"meters": [{"id": m.name, "name": m.meter_label or m.name, "last": _last_intake(m.name, d)} for m in ms],
			"today": [{"meter": r.meter, "prev": flt(r.previous_reading), "curr": flt(r.current_reading), "kl": flt(r.water_drawn_kl), "time": r.reading_time or "",
				"by": r.recorded_by or "", "photo": r.photo or ""} for r in frappe.get_all(MODULES["intake"], filters={"reading_date": d},
				fields=["meter", "previous_reading", "current_reading", "water_drawn_kl", "reading_time", "recorded_by", "photo"])],
		}
	if mods["flow"]:
		zones = {z.name: {"no": cint(z.zone_no), "name": z.zone_name or z.name} for z in frappe.get_all("WOM Zone", fields=["name", "zone_no", "zone_name"])}
		fm = [m for m in meters if m.meter_type in ("Bulk Water Meter", "OHT Meter", "Village Meter")]
		today = {r.meter: r for r in frappe.get_all(MODULES["flow"], filters={"reading_date": d}, fields=["meter", "start_reading", "end_reading", "status", "photo"])}
		out["flow"] = {
			"zones": sorted(({"id": k, "no": v["no"], "name": v["name"]} for k, v in zones.items()), key=lambda z: z["no"]),
			"meters": [{"key": m.name, "label": m.meter_label or m.name, "type": m.meter_type, "zone": m.zone or "", "mf": flt(m.mf) or 1, "loc": m.location or "",
				"last": _last_flow(m.name, d)} for m in fm],
			"today": {k: {"s": flt(r.start_reading), "e": flt(r.end_reading), "st": r.status or "Working", "photo": r.photo or ""} for k, r in today.items()},
		}
	if mods["wtp"]:
		w = frappe.db.get_value(MODULES["wtp"], {"entry_date": d}, ["name", "cw_meter", "start_reading", "end_reading", "clear_water_kl"], as_dict=True)
		out["wtp"] = {
			"meters": [{"id": m.name, "name": m.meter_label or m.name} for m in meters if m.meter_type == "Clear Water Meter"],
			"last": _last_cw(d),
			"chems": [{"id": c.name, "uom": c.uom or "kg"} for c in frappe.get_all("WOM Chemical", filters={"active": 1}, fields=["name", "uom"], order_by="creation asc")],
			"today": {"meter": w.cw_meter, "start": _num(w.start_reading), "end": _num(w.end_reading), "kl": flt(w.clear_water_kl),
				"dosing": [{"chem": x.chemical, "qty": flt(x.qty)} for x in frappe.get_all("WOM WTP Dosing", filters={"parent": w.name, "parenttype": MODULES["wtp"]},
					fields=["chemical", "qty"], order_by="idx asc")]} if w else None,
		}
	if mods["wq"]:
		out["wq"] = {"today": [{"time": x.test_time or "", "by": x.recorded_by or "", "r": {"ph": _q(x.raw_ph), "tu": _q(x.raw_turbidity), "cl": _q(x.raw_chlorine)},
			"c": {"ph": _q(x.clear_ph), "tu": _q(x.clear_turbidity), "cl": _q(x.clear_chlorine)}} for x in frappe.get_all(MODULES["wq"], filters={"test_date": d},
			fields=["test_time", "recorded_by", "raw_ph", "raw_turbidity", "raw_chlorine", "clear_ph", "clear_turbidity", "clear_chlorine"], order_by="test_time asc, creation asc")]}
	if mods["pump"] and pump_v6._ready():
		m = frappe.get_meta(MODULES["pump"])
		nums = list(pump_v6._nums())
		order = [f.fieldname for f in m.fields]
		nums.sort(key=lambda k: order.index(k) if k in order else len(order))
		sts = []
		for n in _stations():
			st = pump_v6._station(n)
			rows = frappe.get_all(MODULES["pump"], filters={"station": n, "entry_date": d}, fields=pump_v6._fields(), order_by="entry_time asc, creation asc")
			run = pump_v6._latest(n, d, "23:59:59", False)
			st["running"] = pump_v6._row(run) if run and not pump_v6._set(run.stop_time) else None
			st["today"] = [pump_v6._row(r) for r in rows]
			sts.append(st)
		out["pump"] = {"stations": sts, "nums": nums, "labels": {k: m.get_label(k) for k in nums}}
	if mods["pressure"] or mods["complaint"]:
		out["villages"] = frappe.get_all("WOM Village", filters={"active": 1}, order_by="sr_no asc, name asc", pluck="name")
	if mods["pressure"]:
		last = frappe.db.sql("""select r.scheme, r.sample_from from `tabWOM Pressure Check Row` r join `tabWOM Pressure Check` c on c.name = r.parent
			where r.parenttype = 'WOM Pressure Check' and ifnull(r.scheme, '') != '' order by c.check_date desc, c.creation desc limit 1""", as_dict=True)
		out["pressure"] = {
			"points": [o for o in (frappe.get_meta("WOM Pressure Check Row").get_field("point").options or "").split("\n") if o],
			"scheme": last[0].scheme if last else "", "from": last[0].sample_from if last else "",
			"today": frappe.get_all(MODULES["pressure"], filters={"check_date": d}, fields=["name", "village", "check_time", "tested_by"], order_by="creation asc"),
		}
	if mods["complaint"]:
		out["complaint"] = {"open": [{"id": c.name, "name": c.caller_name or "", "mobile": c.mobile or "", "village": c.village or "", "type": c.complaint_type or "",
			"cat": c.category or "", "cdate": _d(c.complaint_date), "recv": _d(c.received_date), "status": c.status or "Open", "detail": c.detail or ""}
			for c in frappe.get_all(MODULES["complaint"], filters={"status": ("in", ("Open", "Assigned"))}, order_by="received_date asc, name asc",
				fields=["name", "caller_name", "mobile", "village", "complaint_type", "category", "complaint_date", "received_date", "status", "detail"])]}
	if mods["power"]:
		out["power"] = {"meters": [dict(p, last=_last_power(p["name"], d)) for p in _power_meters() if p["active"]],
			"today": {r.site: {"start": flt(r.start_reading), "end": flt(r.end_reading), "kwh": flt(r.kwh), "fail": flt(r.power_failure_hours), "func": r.functional or ""}
				for r in frappe.get_all(MODULES["power"], filters={"reading_date": d}, fields=["site", "start_reading", "end_reading", "kwh", "power_failure_hours", "functional"])}}
	return out


# ---------------------------------------------------------------- write
@frappe.whitelist(methods=["POST"])
def save_intake(data):
	"""One intake meter reading for a day (saved again = updated). Previous reading = the meter's last reading before that day."""
	_need("intake")
	x = frappe.parse_json(data) or {}
	d = _day(x.get("date"))
	meter = x.get("meter")
	if not meter or frappe.db.get_value("WOM Flow Meter", meter, "meter_type") != "Intake Meter":
		frappe.throw(_("Pick the intake meter."))
	curr = _num(x.get("curr"))
	if curr is None:
		frappe.throw(_("Enter the meter reading."))
	last = _last_intake(meter, d)
	prev = last["v"] if last else flt(x.get("prev"))
	if curr < prev:
		frappe.throw(_("The reading {0} is lower than the previous reading {1}.").format(_n(curr), _n(prev)))
	name = _upsert(MODULES["intake"], {"reading_date": d, "meter": meter}, dict({
		"reading_time": _time(x), "previous_reading": prev, "current_reading": curr, "water_drawn_kl": curr - prev,
		"source": "Photo" if x.get("photo") else "Manual", "recorded_by": get_fullname(), "remarks": str(x.get("remarks") or "").strip(), "photo": x.get("photo") or "",
	}, **_gps(x)))
	return {"name": name, "prev": prev, "kl": curr - prev}


@frappe.whitelist(methods=["POST"])
def save_flow(data):
	"""Readings of a day for one or more flow meters (saved again = updated). Start = the meter's last end reading."""
	_need("flow")
	x = frappe.parse_json(data) or {}
	d = _day(x.get("date"))
	out = []
	for r in x.get("rows") or []:
		key = r.get("key")
		if not key or frappe.db.get_value("WOM Flow Meter", key, "meter_type") not in ("Bulk Water Meter", "OHT Meter", "Village Meter"):
			frappe.throw(_("Unknown flow meter: {0}").format(key or ""))
		st = r.get("st") if r.get("st") in ("Working", "Not working", "Maintenance") else "Working"
		last = _last_flow(key, d)
		s = last["v"] if last else _num(r.get("s"))
		e = _num(r.get("e"))
		if e is None:
			if st == "Working":
				frappe.throw(_("Enter the reading of {0}.").format(key))
			e = s
		if s is None:
			frappe.throw(_("Enter the start reading of {0} (its first reading).").format(key))
		if st == "Working" and e < s:
			frappe.throw(_("{0}: the reading {1} is lower than the last reading {2}.").format(key, _n(e), _n(s)))
		_upsert(MODULES["flow"], {"reading_date": d, "meter": key}, dict({
			"start_reading": s, "end_reading": e, "source": "Photo" if r.get("photo") else "Manual", "status": st, "photo": r.get("photo") or "",
		}, **_gps(r)))
		out.append({"key": key, "s": s, "e": e})
	if not out:
		frappe.throw(_("Enter at least one reading."))
	return {"rows": out}


@frappe.whitelist(methods=["POST"])
def save_wtp(data):
	"""The WTP's clear-water meter reading and the chemicals dosed on a day. Only what is sent is changed."""
	_need("wtp")
	x = frappe.parse_json(data) or {}
	d = _day(x.get("date"))
	name = frappe.db.get_value(MODULES["wtp"], {"entry_date": d}, "name")
	doc = frappe.get_doc(MODULES["wtp"], name) if name else frappe.new_doc(MODULES["wtp"])
	if not name:
		doc.update({"entry_date": d, "entry_time": _time(x), "recorded_by": get_fullname(), **{f: NOT_ENTERED for f in (
			"raw_ph", "raw_turbidity", "raw_chlorine", "clear_ph", "clear_turbidity", "clear_chlorine")}})
	doc.intake_kl = flt(frappe.db.sql("select sum(water_drawn_kl) from `tabWOM Intake Reading` where reading_date = %s", d)[0][0])
	if _num(x.get("end")) is not None:
		meter = x.get("meter")
		if not meter or frappe.db.get_value("WOM Flow Meter", meter, "meter_type") != "Clear Water Meter":
			frappe.throw(_("Pick the clear-water meter."))
		last = _last_cw(d)
		start = last["v"] if last else _num(x.get("start"))
		end = _num(x.get("end"))
		if start is None:
			frappe.throw(_("Enter the start reading (the meter's first reading)."))
		if end < start:
			frappe.throw(_("The reading {0} is lower than the last reading {1}.").format(_n(end), _n(start)))
		doc.update({"cw_meter": meter, "start_reading": start, "end_reading": end, "clear_water_kl": end - start})
	if x.get("dosing") is not None:
		rows = []
		for r in x.get("dosing") or []:
			if not r.get("chem") or not frappe.db.exists("WOM Chemical", r.get("chem")):
				frappe.throw(_("Unknown chemical: {0}").format(r.get("chem") or ""))
			if flt(r.get("qty")) < 0:
				frappe.throw(_("A quantity cannot be negative."))
			if flt(r.get("qty")):
				rows.append({"chemical": r["chem"], "qty": flt(r["qty"])})
		doc.set("dosing", rows)
	doc.save() if name else doc.insert()
	return {"name": doc.name, "kl": flt(doc.clear_water_kl)}


@frappe.whitelist(methods=["POST"])
def save_wq(data):
	"""One water quality test (raw and clear water) at the WTP; a test sent twice is saved once."""
	_need("wq")
	x = frappe.parse_json(data) or {}
	ref = _ref(x)
	done = _done(MODULES["wq"], ref)
	if done:
		return {"name": done, "again": 1}
	d = _day(x.get("date"))
	r, c = x.get("r") or {}, x.get("c") or {}
	vals = [r.get("ph"), r.get("tu"), r.get("cl"), c.get("ph"), c.get("tu"), c.get("cl")]
	if all(v in (None, "") for v in vals):
		frappe.throw(_("Enter at least one value."))
	if any(v not in (None, "") and flt(v) < 0 for v in vals):
		frappe.throw(_("Values cannot be negative."))
	doc = frappe.get_doc({
		"doctype": MODULES["wq"], "test_date": d, "test_time": _time(x), "recorded_by": get_fullname(), "remarks": str(x.get("remarks") or "").strip(),
		"raw_ph": _quality(r.get("ph")), "raw_turbidity": _quality(r.get("tu")), "raw_chlorine": _quality(r.get("cl")),
		"clear_ph": _quality(c.get("ph")), "clear_turbidity": _quality(c.get("tu")), "clear_chlorine": _quality(c.get("cl")), "client_ref": ref or None,
	}).insert()
	return {"name": doc.name}


@frappe.whitelist(methods=["POST"])
def save_pressure(data):
	"""A village visit: pressure and chlorine (FRC) at the houses tested; a visit sent twice is saved once."""
	_need("pressure")
	x = frappe.parse_json(data) or {}
	ref = _ref(x)
	done = _done(MODULES["pressure"], ref)
	if done:
		return {"name": done, "again": 1}
	d = _day(x.get("date"))
	village = x.get("village")
	if not village or not frappe.db.exists("WOM Village", village):
		frappe.throw(_("Pick the village."))
	t = _time(x)
	points = frappe.get_meta("WOM Pressure Check Row").get_field("point").options.split("\n")
	stamp = d.strftime("%d%m%y") + "-" + t.replace(":", "") + "00"
	rows = []
	for i, r in enumerate(x.get("rows") or []):
		p, cl = _num(r.get("p")), _num(r.get("cl"))
		if p is None and cl is None:
			continue
		if (p is not None and p < 0) or (cl is not None and cl < 0):
			frappe.throw(_("Pressure and chlorine cannot be negative."))
		rows.append(dict({
			"consumer_name": str(r.get("name") or "").strip() or _("House {0}").format(i + 1), "mobile": str(r.get("mobile") or "").strip()[:140],
			"point": r.get("point") if r.get("point") in points else None, "pressure_m": NOT_ENTERED if p is None else p, "chlorine_ppm": _quality(cl),
			"photo": r.get("photo") or "", "scheme": str(x.get("scheme") or "").strip()[:140], "sample_from": str(x.get("from") or "").strip()[:140],
			"sample_id": "WOM-%s-%02d" % (stamp, len(rows) + 1),
		}, **_gps(r)))
	if not rows:
		frappe.throw(_("Enter the pressure or the chlorine (FRC) for at least one house."))
	doc = frappe.get_doc({"doctype": MODULES["pressure"], "check_date": d, "check_time": t, "village": village, "tested_by": get_fullname(),
		"remarks": str(x.get("remarks") or "").strip(), "rows": rows, "client_ref": ref or None}).insert()
	return {"name": doc.name, "houses": len(rows)}


@frappe.whitelist(methods=["POST"])
def save_complaint(data):
	"""A complaint by its ticket ID (saved again = updated), e.g. registered, then resolved."""
	_need("complaint")
	x = frappe.parse_json(data) or {}
	cid = str(x.get("id") or "").strip()
	if not cid:
		frappe.throw(_("Enter the complaint / ticket ID."))
	village = x.get("village") or None
	if village and not frappe.db.exists("WOM Village", village):
		frappe.throw(_("Unknown village: {0}").format(village))
	status = x.get("status") if x.get("status") in ("Open", "Assigned", "Resolved", "Closed") else "Open"
	res = getdate(x.get("res")) if x.get("res") else None
	if status in ("Resolved", "Closed") and not res:
		frappe.throw(_("Enter the resolved date."))
	vals = {k: v for k, v in {
		"source": x.get("src"), "caller_name": x.get("name"), "mobile": x.get("mobile"), "village": village, "complaint_type": x.get("type"),
		"category": x.get("cat"), "complaint_date": getdate(x.get("cdate")) if x.get("cdate") else None,
		"received_date": getdate(x.get("recv")) if x.get("recv") else None, "resolved_date": res, "status": status, "detail": x.get("detail"),
	}.items() if v not in (None, "")}
	name = _upsert(MODULES["complaint"], {"complaint_id": cid}, vals)
	return {"name": name}


@frappe.whitelist(methods=["POST"])
def save_power(data):
	"""A power meter reading for a day (saved again = updated). Start = the meter's last end reading; kWh = (end − start) × MF."""
	_need("power")
	x = frappe.parse_json(data) or {}
	d = _day(x.get("date"))
	meters = {p["name"]: p for p in _power_meters() if p["active"]}
	site = x.get("site")
	if site not in meters:
		frappe.throw(_("Pick the power meter."))
	end = _num(x.get("end"))
	if end is None:
		frappe.throw(_("Enter the meter reading."))
	last = _last_power(site, d)
	start = last["v"] if last else _num(x.get("start"))
	if start is None:
		frappe.throw(_("Enter the start reading (the meter's first reading)."))
	if end < start:
		frappe.throw(_("The reading {0} is lower than the last reading {1}.").format(_n(end), _n(start)))
	if flt(x.get("fail")) < 0:
		frappe.throw(_("Power failure hours cannot be negative."))
	kwh = (end - start) * flt(meters[site]["mf"] or 1)
	name = _upsert(MODULES["power"], {"reading_date": d, "site": site}, {
		"start_reading": start, "end_reading": end, "kwh": kwh, "power_failure_hours": flt(x.get("fail")),
		"functional": x.get("func") if x.get("func") in ("Yes", "Partial", "No") else "Yes", "remarks": str(x.get("remarks") or "").strip(),
	})
	return {"name": name, "kwh": kwh}


@frappe.whitelist(methods=["POST"])
def pump_switch(data):
	"""The ticked pumps run from this time on: the running entry stops at this time and a new one starts (as on the desk
	page). A switch sent twice by the offline queue is saved once."""
	_need("pump")
	if not pump_v6._has_stop():
		frappe.throw(_("Stop time is not set up yet."))
	x = frappe.parse_json(data) or {}
	ref = _ref(x)
	done = _done(MODULES["pump"], ref)
	if done:
		return {"started": done, "stopped": [], "again": 1}
	d = _day(x.get("date"))
	t = str(x.get("time") or "").strip()
	if not re.fullmatch(pump_v6.TIME, t):
		frappe.throw(_("Enter the time."))
	t = pump_v6._hm(t)
	station = x.get("station")
	if not station or station not in _stations():
		frappe.throw(_("Pick the pump station."))
	st = pump_v6._station(station)
	kw_of = {p["label"]: p["kw"] for p in st["pumps"]}
	asked = set(x.get("running") or [])
	unknown = asked - set(kw_of)
	if unknown:
		frappe.throw(_("Unknown pump: {0}").format(", ".join(sorted(unknown))))
	run = [p["label"] for p in st["pumps"] if p["label"] in asked]
	kw = sum(kw_of[p] for p in run)
	if kw > st["max_kw"]:
		frappe.throw(_("{0} kW cannot run together at {1} — at most {2} kW.").format("{:g}".format(kw), st["name"], "{:g}".format(st["max_kw"])))
	end = datetime.datetime.combine(d, pump_v6._t(t))
	last = pump_v6._latest(st["name"], d, "23:59:59", False)
	if last and not pump_v6._set(last.stop_time) and pump_v6._span(last.entry_date, last.entry_time, None)[0] >= end:
		frappe.throw(_("The pumps running now started at {0} — the time must be after it.").format(pump_v6._hm(last.entry_time)))
	cur = pump_v6._latest(st["name"], d, t + ":00", True)
	if cur and pump_v6._set(cur.stop_time):
		cur = None
	if cur:
		cur.station = st["name"]
		if sorted(pump_v6._pumps(cur)) == sorted(run):
			frappe.throw(_("{0} are already running since {1}.").format(" + ".join(run), pump_v6._hm(cur.entry_time)))
	elif not run:
		return {"stopped": [], "started": None, "time": t}  # nothing runs: already stopped
	nums = {}
	for k in pump_v6._nums():
		v = x.get(k) if run else None
		if v in (None, ""):
			nums[k] = NOT_ENTERED
		elif flt(v) < 0:
			frappe.throw(_("Readings cannot be negative."))
		elif k == "pf" and not 0 < flt(v) <= 1:
			frappe.throw(_("PF must be more than 0 and at most 1."))
		else:
			nums[k] = flt(v)
	stopped = pump_v6._close(cur, end) if cur else []
	started = None
	if run:
		pump_v6._check_kw(st, kw, end, None)
		doc = frappe.new_doc(MODULES["pump"])
		doc.update(dict(entry_date=d, entry_time=t, station=st["name"], running_pumps=", ".join(run), running_kw=kw,
			remarks=str(x.get("remarks") or "").strip()[:500], recorded_by=get_fullname(), client_ref=ref or None, **nums))
		doc.insert()
		doc.db_set("stop_time", None, update_modified=False)  # insert fills every empty Time field with now; this entry is still running
		started = doc.name
	return {"stopped": stopped, "started": started, "time": t}
