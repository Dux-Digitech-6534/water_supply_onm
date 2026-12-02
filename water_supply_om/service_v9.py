"""Water Supply O&M page service, version 9: everything of service_v8, and a pressure check saved from the page keeps
each house's scheme, sample id, "sample collected from" and mobile number (WOM Pressure Check Row).
A new module, so it goes live without a restart.
"""

import json

import frappe

from water_supply_om.service_v8 import *  # noqa: F401,F403  (whitelisted in service_v6 … service_v8, served from here too)
from water_supply_om.service_v8 import NOT_ENTERED, _can_manage, _guard, _village_ids, bootstrap  # noqa: F401
from water_supply_om.service_v8 import sync as _sync_v8

ROW = "WOM Pressure Check Row"
EXTRA = (("scheme", "scheme"), ("sample_id", "sid"), ("sample_from", "from"), ("mobile", "mobile"))


@frappe.whitelist(methods=["POST"])
def sync(changes):
	ch = frappe.parse_json(changes) or {}
	extra = {x.get("_cid"): [{f: str(r.get(k) or "").strip()[:140] for f, k in EXTRA} for r in x.get("rows") or []]
		for x in ch.get("ctest") or [] if x.get("_cid")}
	out = _sync_v8(json.dumps(ch))  # (service_v7: an empty pressure is kept as not measured)
	meta = frappe.get_meta(ROW)
	cols = [f for f, _k in EXTRA if meta.has_field(f)]
	for c in (out or {}).get("ctest") or []:
		ex = extra.get(c.get("cid"))
		if not ex or not cols:
			continue
		# the rows were inserted in the order sent, so the n-th row of the check is the n-th sent
		names = frappe.get_all(ROW, filters={"parent": c["name"], "parenttype": "WOM Pressure Check"}, pluck="name", order_by="idx asc")
		for rn, e in zip(names, ex):
			vals = {f: e[f] for f in cols if e.get(f)}
			if vals:
				frappe.db.set_value(ROW, rn, vals, update_modified=False)
	return out
