"""Backend for the Water Supply O&M page (the page calls this module; service.py and service_v2…v5.py re-export it).

v6: every daily flow meter reading is sent (v5 sent only the last 120 days), so earlier months show in the reports.

The page keeps one in-memory copy of the data (the same shape the prototype used) and sends every change
back through sync(); bootstrap() builds that copy from the doctypes.
"""

import re

import frappe
from frappe import _
from frappe.utils import cint, flt, getdate

from water_supply_om.wom_roles import PageRoles

ALLOWED_ROLES = PageRoles()
# Who may use Water Supply O&M is read from the Page itself - its own roles and any Custom Role made
# for it - instead of a list of names written here, so a role made later (WOM Intake / Pump / WTP
# Operator, 04-12-2026) is not refused by the backend. Operators may open the page and see the data;
# sync() saves with the user's own permissions, so each one can only write the DocTypes his role
# allows (user, 02-12-2026).
METER_KIND = {"Bulk Water Meter": "bwm", "OHT Meter": "oht", "Village Meter": "vm"}
MINUS_TYPE = {"Meter KL": "kl", "Supplied of node": "sup"}
SETTINGS_TO_C = {
	"agreement_no": "agreement", "contract_value": "contract", "revised_value": "revised", "om_share_percent": "share",
	"monthly_om_amount": "monthlyOM", "total_census_population": "totalPop", "lpcd_min": "lpcdMin", "ufw_base": "ufwBase",
	"ufw_allow": "ufwAllow", "approved_kwh_day": "approvedKwhDay", "demand_mld": "demandMLD", "gst_percent": "gst",
	"complaint_sla_days": "slaDays", "treatment_loss_allow": "treatAllow", "treatment_loss_alarm": "treatAlarm",
	"raw_ph_min": "rawPhMin", "raw_ph_max": "rawPhMax", "clear_ph_min": "clearPhMin", "clear_ph_max": "clearPhMax",
	"turbidity_warn": "tuWarn", "turbidity_max": "tuMax", "chlorine_min": "clMin", "chlorine_max": "clMax",
	"tap_chlorine_min": "tapClMin", "tap_chlorine_max": "tapClMax", "lpcd_high": "lpcdHigh", "lpcd_low": "lpcdLow",
	"min_coverage_percent": "minCoverage", "approved_kwh_day_fixed": "fixedKwhDay",
}
MANAGER_ROLES = {"System Manager", "Water Supply OM Manager"}
# WOM Settings field types the Setup page can edit (passwords and tables stay in Desk)
SETTINGS_TYPES = {"Data", "Small Text", "Float", "Currency", "Int", "Percent", "Select", "Check", "Link"}


def _guard():
	if not ALLOWED_ROLES & set(frappe.get_roles()):
		frappe.throw(_("You are not permitted to use Water Supply O&M."), frappe.PermissionError)


def _d(v):
	return str(v) if v else ""


def _norm(s):
	return re.sub(r"\s+", " ", str(s or "")).strip().lower()


def _village_ids():
	"""Village name -> the page's village id (V01, V02 ... in Sr. no. order), and back."""
	names = frappe.get_all("WOM Village", filters={"active": 1}, pluck="name", order_by="sr_no asc, name asc")
	by_name = {n: "V%02d" % (i + 1) for i, n in enumerate(names)}
	return by_name, {v: k for k, v in by_name.items()}


# ---------------------------------------------------------------- read
@frappe.whitelist()
def bootstrap():
	_guard()
	s = frappe.get_single("WOM Settings")
	zone_no = {z.name: cint(z.zone_no) for z in frappe.get_all("WOM Zone", fields=["name", "zone_no"])}
	villages = frappe.get_all(
		"WOM Village", filters={"active": 1}, order_by="sr_no asc, name asc",
		fields=["name", "sr_no", "village_name", "gram_panchayat", "block", "hsc_count", "census_population", "coverage_percent"],
	)
	meters = frappe.get_all(
		"WOM Flow Meter", filters={"active": 1}, order_by="sort_order asc, name asc",
		fields=["name", "meter_label", "meter_type", "meter_no", "mf", "location", "coverage", "diameter", "serial_no", "coordinates", "meter_kind"],
	)
	nodes = frappe.get_all("WOM Flow Chain Node", fields=["name", "zone", "level", "village", "meter"], order_by="sort_order asc, name asc")
	minus = {}
	for m in frappe.get_all("WOM Flow Chain Minus", fields=["parent", "node", "minus_type"], order_by="parent asc, idx asc"):
		minus.setdefault(m.parent, []).append({"id": m.node, "t": MINUS_TYPE.get(m.minus_type, "kl")})

	fm = {
		"zones": [{"z": cint(z.zone_no), "name": z.zone_name} for z in frappe.get_all("WOM Zone", fields=["zone_no", "zone_name"], order_by="zone_no asc")],
		"villages": [{"sr": cint(v.sr_no), "name": v.village_name, "hsc": cint(v.hsc_count), "census": cint(v.census_population), "block": v.block, "coverage": flt(v.coverage_percent)} for v in villages],
		"meters": [
			{"key": m.name, "kind": METER_KIND[m.meter_type], "label": m.meter_label or m.name, "no": cint(m.meter_no), "dia": m.diameter or "",
			 "serial": m.serial_no or "", "coord": m.coordinates or "", "loc": m.location or "", "cover": m.coverage or "", "mf": flt(m.mf) or 1}
			for m in meters if m.meter_type in METER_KIND
		],
		"nodes": [
			{"id": n.name, "lv": cint(n.level), "zone": zone_no.get(n.zone), "village": n.village, "meter": n.meter, "minus": minus.get(n.name, [])}
			for n in nodes
		],
	}
	vid, _x = _village_ids()
	return {
		"fm": fm,
		"gp": {_norm(v.village_name): v.gram_panchayat or "" for v in villages},
		"raw_meters": [{"id": m.name, "name": m.meter_label or m.name, "kind": m.meter_kind or ""} for m in meters if m.meter_type == "Intake Meter"],
		"cw_meters": [{"id": m.name, "name": m.meter_label or m.name} for m in meters if m.meter_type == "Clear Water Meter"],
		"power_meters": frappe.get_all("WOM Power Meter", filters={"active": 1}, pluck="name", order_by="sort_order asc, name asc"),
		"power_meter_list": _power_meters(),
		"settings": dict(
			{c: s.get(f) for f, c in SETTINGS_TO_C.items() if s.get(f) not in (None, "")},
			kwhPerMLD=(flt(s.approved_kwh_day) / flt(s.demand_mld)) if flt(s.demand_mld) else None,
		),
		"settings_form": _settings_form(s),
		"project": {"name": s.project_name or "", "piu": s.piu or ""},
		"erp": {"ready": _erp_ready(), "warehouse": s.get("erp_warehouse") or "", "item_group": s.get("erp_item_group") or ""},
		"db": _data(vid, s),
		"can_manage": _can_manage(),
	}


def _can_manage():
	return bool(MANAGER_ROLES & set(frappe.get_roles()))


def _power_meters():
	has_mf = frappe.get_meta("WOM Power Meter").has_field("mf")
	return [
		{"name": p.name, "sort": cint(p.sort_order), "active": cint(p.active), "mf": (flt(p.get("mf")) or 1) if has_mf else 1}
		for p in frappe.get_all("WOM Power Meter", fields=["name", "sort_order", "active"] + (["mf"] if has_mf else []), order_by="sort_order asc, name asc")
	]


def _settings_form(s):
	"""WOM Settings as sections of fields, in the doctype's own order, for the Setup page."""
	sections, cur = [], None
	for df in frappe.get_meta("WOM Settings").fields:
		if df.fieldtype == "Section Break":
			cur = {"label": df.label or "", "fields": []}
			sections.append(cur)
		elif df.fieldtype in SETTINGS_TYPES and not df.hidden:
			if cur is None:
				cur = {"label": "", "fields": []}
				sections.append(cur)
			cur["fields"].append({"f": df.fieldname, "label": df.label or df.fieldname, "type": df.fieldtype, "options": df.options or "", "value": s.get(df.fieldname)})
	return [x for x in sections if x["fields"]]


ERP_VOUCHERS = ["Purchase Receipt", "Purchase Invoice", "Stock Entry"]


def _erp_ready():
	"""The ERPNext link fields exist once the doctype update has been applied."""
	return frappe.get_meta("WOM Chemical").has_field("erp_item") and frappe.get_meta("WOM Settings").has_field("erp_warehouse")


def _link_group_items(s):
	"""Every item in the chemical item group (and its sub-groups) is a chemical: an item is linked to the
	chemical of the same name, and an item with no matching chemical is added to the chemical master."""
	group = s.get("erp_item_group") if frappe.get_meta("WOM Settings").has_field("erp_item_group") else None
	if not group or not frappe.db.exists("Item Group", group):
		return
	lft, rgt = frappe.db.get_value("Item Group", group, ["lft", "rgt"])
	groups = frappe.get_all("Item Group", filters={"lft": (">=", lft), "rgt": ("<=", rgt)}, pluck="name")
	items = frappe.get_all("Item", filters={"item_group": ("in", groups), "disabled": 0}, fields=["name", "item_name", "stock_uom"], order_by="creation asc")
	chems = frappe.get_all("WOM Chemical", fields=["name", "erp_item"])
	linked = {c.erp_item for c in chems if c.erp_item}
	by_name = {c.name.strip().lower(): c for c in chems}
	for it in items:
		if it.name in linked:
			continue
		c = by_name.get((it.item_name or "").strip().lower()) or by_name.get(it.name.strip().lower())
		if c and not c.erp_item:
			frappe.db.set_value("WOM Chemical", c.name, "erp_item", it.name)
			c.erp_item = it.name
		elif not c:
			uom = "L" if re.search(r"lit|^l$", (it.stock_uom or "").lower()) else "kg"
			frappe.get_doc({"doctype": "WOM Chemical", "chemical_name": (it.item_name or it.name).strip(), "uom": uom, "erp_item": it.name}).insert(ignore_permissions=True)
		linked.add(it.name)


def _erp_receipts(s, item_chem):
	"""Stock that reached the WTP store warehouse in ERPNext: every submitted Purchase Receipt, Purchase Invoice
	(with stock) or Stock Entry that added a mapped item there. Read only — nothing is written to ERPNext."""
	warehouse = s.get("erp_warehouse")
	if not warehouse or not item_chem:
		return []
	rows = frappe.get_all(
		"Stock Ledger Entry",
		filters={"warehouse": warehouse, "item_code": ("in", list(item_chem)), "actual_qty": (">", 0), "is_cancelled": 0,
			"voucher_type": ("in", ERP_VOUCHERS)},
		fields=["name", "posting_date", "item_code", "actual_qty", "voucher_type", "voucher_no"],
		order_by="posting_date asc, creation asc",
	)
	return [
		{"name": "ERP:" + r.name, "date": _d(r.posting_date), "chem": item_chem[r.item_code], "type": "Receipt", "qty": flt(r.actual_qty),
		 "ref": r.voucher_type + " " + r.voucher_no, "remarks": "ERPNext", "erp": 1}
		for r in rows
	]


def _data(vid, s):
	erp = _erp_ready()
	if erp:
		_link_group_items(s)
	chems = [
		{"id": c.name, "uom": c.uom, "use": c.purpose or "", "min": flt(c.min_dose), "max": flt(c.max_dose), "typ": c.typical_dose or "",
		 "reorder": flt(c.reorder_level), "open": flt(c.opening_stock), "erp_item": c.get("erp_item") or ""}
		for c in frappe.get_all("WOM Chemical", filters={"active": 1}, order_by="creation asc",
			fields=["name", "uom", "purpose", "min_dose", "max_dose", "typical_dose", "reorder_level", "opening_stock"] + (["erp_item"] if erp else []))
	]
	raw = [
		{"date": _d(r.reading_date), "time": r.reading_time or "", "meter": r.meter, "prev": flt(r.previous_reading), "curr": flt(r.current_reading),
		 "kl": flt(r.water_drawn_kl), "src": r.source or "Manual", "by": r.recorded_by or "", "remarks": r.remarks or "", "photo": r.photo or ""}
		for r in frappe.get_all("WOM Intake Reading", order_by="reading_date asc, meter asc",
			fields=["reading_date", "reading_time", "meter", "previous_reading", "current_reading", "water_drawn_kl", "source", "recorded_by", "remarks", "photo"])
	]
	dosing = {}
	for x in frappe.get_all("WOM WTP Dosing", filters={"parenttype": "WOM WTP Entry"}, fields=["parent", "chemical", "qty"], order_by="parent asc, idx asc"):
		dosing.setdefault(x.parent, []).append({"chem": x.chemical, "qty": flt(x.qty)})
	q = lambda v: None if v is None or flt(v) < 0 else flt(v)  # NOT_ENTERED (-1) -> not entered
	wtp = []
	for w in frappe.get_all("WOM WTP Entry", order_by="entry_date asc", fields=["*"]):
		e = {"date": _d(w.entry_date), "time": w.entry_time or "", "by": w.recorded_by or "", "remarks": w.remarks or "", "raw": flt(w.intake_kl),
			 "q": {"r": {"ph": q(w.raw_ph), "tu": q(w.raw_turbidity), "cl": q(w.raw_chlorine)}, "c": {"ph": q(w.clear_ph), "tu": q(w.clear_turbidity), "cl": q(w.clear_chlorine)}},
			 "dosing": dosing.get(w.name, [])}
		if w.end_reading is not None and w.cw_meter:
			e.update(meter=w.cw_meter, start=flt(w.start_reading), end=flt(w.end_reading), kl=flt(w.clear_water_kl))
		wtp.append(e)
	stock = [
		{"name": x.name, "date": _d(x.entry_date), "chem": x.chemical, "type": x.entry_type, "qty": flt(x.qty), "ref": x.reference or "", "remarks": x.remarks or ""}
		for x in frappe.get_all("WOM Chemical Stock Entry", order_by="entry_date asc, creation asc",
			fields=["name", "entry_date", "chemical", "entry_type", "qty", "reference", "remarks"])
	]
	if erp:
		stock += _erp_receipts(s, {c["erp_item"]: c["id"] for c in chems if c["erp_item"]})
	flow = {}
	for x in frappe.get_all("WOM Flow Reading",
			fields=["reading_date", "meter", "start_reading", "end_reading", "source", "status", "photo"]):
		o = {"s": flt(x.start_reading), "e": flt(x.end_reading), "src": x.source or "Manual"}
		if x.status and x.status != "Working":
			o["st"] = x.status
		if x.photo:
			o["photo"] = x.photo
		flow.setdefault(_d(x.reading_date), {})[x.meter] = o
	rows = {}
	for x in frappe.get_all("WOM Reading Sheet Row", filters={"parenttype": "WOM Reading Sheet"},
			fields=["parent", "meter", "start_reading", "end_reading", "source", "status"], order_by="parent asc, idx asc"):
		o = {"s": flt(x.start_reading), "e": flt(x.end_reading), "src": x.source or "Manual"}
		if x.status and x.status != "Working":
			o["st"] = x.status
		rows.setdefault(x.parent, {})[x.meter] = o
	sheets = {}
	for x in frappe.get_all("WOM Reading Sheet", fields=["name", "from_date", "to_date", "saved_on", "saved_by"], order_by="from_date asc"):
		f, t = _d(x.from_date), _d(x.to_date)
		sheets[f + "|" + t] = {"f": f, "t": t, "saved": _d(x.saved_on), "by": x.saved_by or "", "r": rows.get(x.name, {})}
	power = [
		{"name": x.name, "date": _d(x.reading_date), "site": x.site, "start": flt(x.start_reading), "end": flt(x.end_reading), "kwh": flt(x.kwh),
		 "fail": flt(x.power_failure_hours), "func": x.functional or "", "remarks": x.remarks or ""}
		for x in frappe.get_all("WOM Power Reading", order_by="reading_date asc",
			fields=["name", "reading_date", "site", "start_reading", "end_reading", "kwh", "power_failure_hours", "functional", "remarks"])
	]
	complaints = [
		{"id": x.name, "src": x.source or "", "name": x.caller_name or "", "mobile": x.mobile or "", "vid": vid.get(x.village, ""), "type": x.complaint_type or "",
		 "cat": x.category or "", "cdate": _d(x.complaint_date), "recv": _d(x.received_date), "res": _d(x.resolved_date), "closed": _d(x.closed_date),
		 "status": x.status or "Open", "detail": x.detail or ""}
		for x in frappe.get_all("WOM Complaint", order_by="complaint_date asc", fields=["*"])
	]
	cfg = {"pl": flt(s.pressure_limit), "unit": flt(s.power_unit_rate), "compRate": flt(s.compensation_rate), "mode": s.om_mode or "Partial", "allow": flt(s.ufw_allow)}
	wq = []
	if frappe.db.exists("DocType", "WOM Water Quality Test"):
		wq = [
			{"name": x.name, "date": _d(x.test_date), "time": x.test_time or "", "by": x.recorded_by or "", "remarks": x.remarks or "",
			 "r": {"ph": q(x.raw_ph), "tu": q(x.raw_turbidity), "cl": q(x.raw_chlorine)}, "c": {"ph": q(x.clear_ph), "tu": q(x.clear_turbidity), "cl": q(x.clear_chlorine)}}
			for x in frappe.get_all("WOM Water Quality Test", order_by="test_date asc, test_time asc, creation asc", fields=["*"])
		]
	pbill = {}
	if frappe.db.exists("DocType", "WOM Power Bill"):
		for x in frappe.get_all("WOM Power Bill", fields=["*"], order_by="bill_month asc"):
			pbill[x.bill_month] = {"kwh": flt(x.bill_kwh), "rate": flt(x.unit_rate), "fixed": flt(x.fixed_kwh), "sur": flt(x.surcharge_outstanding),
				"pf": flt(x.pf_surcharge), "other": flt(x.other_deductions), "remarks": x.remarks or ""}
	ctest = []  # pressure checks at village taps (one record per village visit, a row per house)
	if frappe.db.exists("DocType", "WOM Pressure Check"):
		prow = {}
		for x in frappe.get_all("WOM Pressure Check Row", filters={"parenttype": "WOM Pressure Check"},
				fields=["parent", "consumer_name", "point", "pressure_m", "chlorine_ppm", "photo"], order_by="parent asc, idx asc"):
			prow.setdefault(x.parent, []).append({"name": x.consumer_name or "", "point": x.point or "", "p": flt(x.pressure_m), "cl": q(x.chlorine_ppm), "photo": x.photo or ""})
		for x in frappe.get_all("WOM Pressure Check", fields=["name", "check_date", "check_time", "village", "tested_by", "remarks"],
				order_by="check_date asc, check_time asc, creation asc"):
			ctest.append({"name": x.name, "date": _d(x.check_date), "time": x.check_time or "", "village": x.village or "", "by": x.tested_by or "",
				"remarks": x.remarks or "", "rows": [dict(r, village=x.village or "") for r in prow.get(x.name, [])]})
	return {"chems": chems, "raw": raw, "wtp": wtp, "wq": wq, "stock": stock, "ctest": ctest, "power": power, "complaints": complaints, "flow": flow,
		"sheets": sheets, "pbill": pbill, "cfg": cfg}


# ---------------------------------------------------------------- write
def _date(v):
	return getdate(v) if v else None


def _num(v):
	return None if v in (None, "") else flt(v)


# Float columns cannot hold NULL, so a water quality value that was not entered is kept as -1
# (pH, turbidity and chlorine are never negative); bootstrap() turns it back into "not entered".
NOT_ENTERED = -1


def _quality(v):
	return NOT_ENTERED if v in (None, "") else flt(v)


def _upsert(doctype, filters, values, children=None):
	name = frappe.db.get_value(doctype, filters, "name")
	if name:
		doc = frappe.get_doc(doctype, name)
		doc.update(values)
	else:
		doc = frappe.get_doc(dict(filters, doctype=doctype, **values))
	for field, rows in (children or {}).items():
		doc.set(field, rows)
	doc.save() if name else doc.insert()
	return doc.name


@frappe.whitelist(methods=["POST"])
def sync(changes):
	"""Save what changed on the page. Each list holds whole records in the page's own shape."""
	_guard()
	ch = frappe.parse_json(changes) or {}
	out = {"stock": [], "wq": [], "ctest": []}
	_x, vname = _village_ids()

	for c in ch.get("chems") or []:
		_upsert("WOM Chemical", {"chemical_name": c["id"]}, {
			"uom": c.get("uom") or "kg", "purpose": c.get("use") or "", "min_dose": flt(c.get("min")), "max_dose": flt(c.get("max")),
			"typical_dose": c.get("typ") or "", "reorder_level": flt(c.get("reorder")), "opening_stock": flt(c.get("open")),
		})
	for r in ch.get("raw") or []:
		_upsert("WOM Intake Reading", {"reading_date": _date(r["date"]), "meter": r["meter"]}, {
			"reading_time": r.get("time") or "", "previous_reading": flt(r.get("prev")), "current_reading": flt(r.get("curr")),
			"water_drawn_kl": flt(r.get("kl")), "source": r.get("src") if r.get("src") in ("Manual", "Photo") else "Manual",
			"recorded_by": r.get("by") or "", "remarks": r.get("remarks") or "", "photo": r.get("photo") or "",
		})
	for w in ch.get("wtp") or []:
		qr = (w.get("q") or {}).get("r") or {}
		qc = (w.get("q") or {}).get("c") or {}
		has_meter = w.get("end") not in (None, "")
		_upsert("WOM WTP Entry", {"entry_date": _date(w["date"])}, {
			"entry_time": w.get("time") or "", "recorded_by": w.get("by") or "", "remarks": w.get("remarks") or "", "intake_kl": flt(w.get("raw")),
			"raw_ph": _quality(qr.get("ph")), "raw_turbidity": _quality(qr.get("tu")), "raw_chlorine": _quality(qr.get("cl")),
			"clear_ph": _quality(qc.get("ph")), "clear_turbidity": _quality(qc.get("tu")), "clear_chlorine": _quality(qc.get("cl")),
			"cw_meter": w.get("meter") if has_meter else None, "start_reading": _num(w.get("start")) if has_meter else None,
			"end_reading": _num(w.get("end")) if has_meter else None, "clear_water_kl": flt(w.get("kl")) if has_meter else None,
		}, {"dosing": [{"chemical": d["chem"], "qty": flt(d.get("qty"))} for d in w.get("dosing") or []]})
	for x in ch.get("stock") or []:
		doc = frappe.get_doc({
			"doctype": "WOM Chemical Stock Entry", "entry_date": _date(x["date"]), "chemical": x["chem"], "entry_type": x.get("type") or "Receipt",
			"qty": flt(x.get("qty")), "reference": x.get("ref") or "", "remarks": x.get("remarks") or "",
		}).insert()
		out["stock"].append({"cid": x.get("_cid"), "name": doc.name})
	for x in ch.get("wq") or []:  # every water quality test is a new record
		r, c = x.get("r") or {}, x.get("c") or {}
		doc = frappe.get_doc({
			"doctype": "WOM Water Quality Test", "test_date": _date(x["date"]), "test_time": x.get("time") or "", "recorded_by": x.get("by") or "",
			"remarks": x.get("remarks") or "", "raw_ph": _quality(r.get("ph")), "raw_turbidity": _quality(r.get("tu")), "raw_chlorine": _quality(r.get("cl")),
			"clear_ph": _quality(c.get("ph")), "clear_turbidity": _quality(c.get("tu")), "clear_chlorine": _quality(c.get("cl")),
		}).insert()
		out["wq"].append({"cid": x.get("_cid"), "name": doc.name})
	for x in ch.get("flow") or []:
		_upsert("WOM Flow Reading", {"reading_date": _date(x["date"]), "meter": x["key"]}, {
			"start_reading": flt(x.get("s")), "end_reading": flt(x.get("e")), "source": x.get("src") if x.get("src") in ("Manual", "Photo") else "Manual",
			"status": x.get("st") or "Working", "photo": x.get("photo") or "",
		})
	for x in ch.get("sheets") or []:
		rows = [
			{"meter": k, "start_reading": flt(r.get("s")), "end_reading": flt(r.get("e")), "source": r.get("src") or "Manual", "status": r.get("st") or "Working"}
			for k, r in (x.get("r") or {}).items()
		]
		_upsert("WOM Reading Sheet", {"from_date": _date(x["f"]), "to_date": _date(x["t"])},
			{"saved_on": _date(x.get("saved")) or getdate(), "saved_by": x.get("by") or frappe.utils.get_fullname()}, {"rows": rows})
	for p in ch.get("power") or []:
		_upsert("WOM Power Reading", {"reading_date": _date(p["date"]), "site": p.get("site") or "Main meter"}, {
			"start_reading": flt(p.get("start")), "end_reading": flt(p.get("end")), "kwh": flt(p.get("kwh")),
			"power_failure_hours": flt(p.get("fail")), "functional": p.get("func") or "", "remarks": p.get("remarks") or "",
		})
	for c in ch.get("complaints") or []:
		_upsert("WOM Complaint", {"complaint_id": c["id"]}, {
			"source": c.get("src") or "", "caller_name": c.get("name") or "", "mobile": c.get("mobile") or "", "village": vname.get(c.get("vid")) or None,
			"complaint_type": c.get("type") or "", "category": c.get("cat") or "", "complaint_date": _date(c.get("cdate")),
			"received_date": _date(c.get("recv")), "resolved_date": _date(c.get("res")), "closed_date": _date(c.get("closed")),
			"status": c.get("status") if c.get("status") in ("Open", "Assigned", "Resolved", "Closed") else "Open", "detail": c.get("detail") or "",
		})
	for x in ch.get("ctest") or []:  # every pressure check is a new record
		doc = frappe.get_doc({
			"doctype": "WOM Pressure Check", "check_date": _date(x["date"]), "check_time": x.get("time") or "", "village": x.get("village") or None,
			"tested_by": x.get("by") or "", "remarks": x.get("remarks") or "",
			"rows": [{"consumer_name": r.get("name") or "", "point": r.get("point") or "", "pressure_m": flt(r.get("p")), "chlorine_ppm": _quality(r.get("cl")),
				"photo": r.get("photo") or ""} for r in x.get("rows") or []],
		}).insert()
		out["ctest"].append({"cid": x.get("_cid"), "name": doc.name})
	for b in ch.get("pbill") or []:  # monthly electricity bill, one per month (YYYY-MM)
		ym = b.get("ym") or ""
		if not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", ym):
			continue
		_upsert("WOM Power Bill", {"bill_month": ym}, {
			"bill_kwh": flt(b.get("kwh")), "unit_rate": flt(b.get("rate")), "fixed_kwh": flt(b.get("fixed")), "surcharge_outstanding": flt(b.get("sur")),
			"pf_surcharge": flt(b.get("pf")), "other_deductions": flt(b.get("other")), "remarks": b.get("remarks") or "",
		})
	cfg = ch.get("cfg")
	if cfg and frappe.has_permission("WOM Settings", "write"):
		s = frappe.get_single("WOM Settings")
		s.update({"pressure_limit": flt(cfg.get("pl")), "power_unit_rate": flt(cfg.get("unit")), "compensation_rate": flt(cfg.get("compRate")),
			"om_mode": cfg.get("mode") if cfg.get("mode") in ("Partial", "Full") else "Partial", "ufw_allow": flt(cfg.get("allow"))})
		s.save()
	return out


# ---------------------------------------------------------------- Setup page (managers)
def _manager():
	_guard()
	if not _can_manage():
		frappe.throw(_("Only a Water Supply O&M manager can change the setup."), frappe.PermissionError)


@frappe.whitelist(methods=["POST"])
def save_settings(values):
	"""Save the fields changed on the Setup page; only field types the page can edit are accepted."""
	_manager()
	values = frappe.parse_json(values) or {}
	meta = frappe.get_meta("WOM Settings")
	s = frappe.get_single("WOM Settings")
	for f, v in values.items():
		df = meta.get_field(f)
		if not df or df.fieldtype not in SETTINGS_TYPES or df.hidden:
			continue
		if df.fieldtype in ("Float", "Currency", "Percent"):
			v = flt(v)
		elif df.fieldtype in ("Int", "Check"):
			v = cint(v)
		elif df.fieldtype == "Link":
			v = v or None
		s.set(f, v)
	s.save()
	return {"ok": True}


@frappe.whitelist(methods=["POST"])
def save_power_meters(rows):
	"""Electricity meters / sites: name, sort order, multiplying factor and active, as edited on the Setup page."""
	_manager()
	for r in frappe.parse_json(rows) or []:
		name = (r.get("name") or "").strip()
		if not name:
			continue
		values = {"sort_order": cint(r.get("sort")), "active": cint(r.get("active")), "mf": flt(r.get("mf")) or 1}
		if frappe.db.exists("WOM Power Meter", name):
			doc = frappe.get_doc("WOM Power Meter", name)
			doc.update(values)
			doc.save()
		else:
			frappe.get_doc(dict(values, doctype="WOM Power Meter", meter_name=name)).insert()
	return {"ok": True}
