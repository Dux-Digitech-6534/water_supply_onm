"""v13: a month's electricity bill can hold one row per connection.

Until now a WOM Power Bill was named after its month, so a second bill typed for
the same month replaced the first one instead of adding to it.  The month record
now carries a child table (bill_lines), one row per electricity connection, and
the record's own totals are the sum of those rows.  Nothing was removed: the
parent fields keep the same meaning, so every report that already reads them
(powerMonth, the O&M bill, the exports) works unchanged.
"""

import re

import frappe  # noqa: F401
from frappe.utils import cint, flt

from water_supply_om.service_v12 import *  # noqa: F401,F403
from water_supply_om.service_v12 import bootstrap as _bootstrap_v12
from water_supply_om.service_v11 import sync as _sync_v11
from water_supply_om.service_v6 import _manager

CHILD = "WOM Power Bill Line"
FIELD = "bill_lines"
YM = re.compile(r"\d{4}-(0[1-9]|1[0-2])")


def _lines_by_month():
	"""{ '2026-04': [ {conn, cno, kwh, sur, pf, other, remarks}, ... ] }"""
	out = {}
	if not frappe.db.exists("DocType", CHILD):
		return out
	for r in frappe.get_all(
		CHILD,
		filters={"parenttype": "WOM Power Bill"},
		fields=["parent", "connection", "consumer_no", "kwh", "surcharge", "pf_surcharge", "other_deductions", "bill_file", "remarks"],
		order_by="parent asc, idx asc",
	):
		out.setdefault(r.parent, []).append({
			"conn": r.connection or "",
			"cno": r.consumer_no or "",
			"kwh": flt(r.kwh),
			"sur": flt(r.surcharge),
			"pf": flt(r.pf_surcharge),
			"other": flt(r.other_deductions),
			"doc": r.bill_file or "",
			"remarks": r.remarks or "",
		})
	return out


@frappe.whitelist()
def bootstrap():
	o = _bootstrap_v12()
	if o is not None:
		o["power_meter_list"] = _power_meters_v13()
	pbill = ((o or {}).get("db") or {}).get("pbill") or {}
	lines = _lines_by_month()
	for ym, b in pbill.items():
		b["lines"] = lines.get(ym) or []
	return o


@frappe.whitelist(methods=["POST"])
def sync(changes):
	out = _sync_v11(changes)
	ch = frappe.parse_json(changes) or {}
	for b in ch.get("pbill") or []:
		ym = b.get("ym") or ""
		if not YM.fullmatch(ym) or "lines" not in b:
			continue
		name = frappe.db.get_value("WOM Power Bill", {"bill_month": ym}, "name")
		if not name:
			continue
		rows = b.get("lines") or []
		doc = frappe.get_doc("WOM Power Bill", name)
		doc.set(FIELD, [{
			"connection": (r.get("conn") or None),
			"consumer_no": r.get("cno") or "",
			"kwh": flt(r.get("kwh")),
			"surcharge": flt(r.get("sur")),
			"pf_surcharge": flt(r.get("pf")),
			"other_deductions": flt(r.get("other")),
			"bill_file": r.get("doc") or None,
			"remarks": r.get("remarks") or "",
		} for r in rows])
		if rows:  # the month's totals are always the sum of its connections
			doc.bill_kwh = flt(sum(flt(r.get("kwh")) for r in rows))
			doc.surcharge_outstanding = flt(sum(flt(r.get("sur")) for r in rows))
			doc.pf_surcharge = flt(sum(flt(r.get("pf")) for r in rows))
			doc.other_deductions = flt(sum(flt(r.get("other")) for r in rows))
		doc.save()
	return out


# ---------------------------------------------------------------- connections
# The consumer number is printed on every bill and never changes, so it belongs to
# the connection, not to the month. It is kept on WOM Power Meter and filled in for you.
def _power_meters_v13():
	meta = frappe.get_meta("WOM Power Meter")
	has_mf = meta.has_field("mf")
	has_cno = meta.has_field("consumer_no")
	fields = ["name", "sort_order", "active"] + (["mf"] if has_mf else []) + (["consumer_no"] if has_cno else [])
	return [
		{
			"name": p.name,
			"sort": cint(p.sort_order),
			"active": cint(p.active),
			"mf": (flt(p.get("mf")) or 1) if has_mf else 1,
			"cno": (p.get("consumer_no") or "") if has_cno else "",
		}
		for p in frappe.get_all("WOM Power Meter", fields=fields, order_by="sort_order asc, name asc")
	]


@frappe.whitelist(methods=["POST"])
def save_power_meters(rows):
	_manager()
	has_cno = frappe.get_meta("WOM Power Meter").has_field("consumer_no")
	for r in frappe.parse_json(rows) or []:
		name = (r.get("name") or "").strip()
		if not name:
			continue
		values = {"sort_order": cint(r.get("sort")), "active": cint(r.get("active")), "mf": flt(r.get("mf")) or 1}
		if has_cno:
			values["consumer_no"] = (r.get("cno") or "").strip()
		if frappe.db.exists("WOM Power Meter", name):
			doc = frappe.get_doc("WOM Power Meter", name)
			doc.update(values)
			doc.save()
		else:
			frappe.get_doc(dict(values, doctype="WOM Power Meter", meter_name=name)).insert()
	return {"ok": True}
