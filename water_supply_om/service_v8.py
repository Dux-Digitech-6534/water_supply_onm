"""Water Supply O&M page service, version 8: everything of service_v7, plus each tested house's scheme, sample id,
"sample collected from" and mobile number (WOM Pressure Check Row), once the doctype has those fields.
A new module, so it goes live without a restart.
"""

import frappe

from water_supply_om.service_v7 import *  # noqa: F401,F403  (whitelisted in service_v6 / service_v7, served from here too)
from water_supply_om.service_v7 import NOT_ENTERED, _can_manage, _guard, _village_ids, sync  # noqa: F401
from water_supply_om.service_v7 import bootstrap as _bootstrap_v7

ROW = "WOM Pressure Check Row"
EXTRA = (("scheme", "scheme"), ("sample_id", "sid"), ("sample_from", "from"), ("mobile", "mobile"))


@frappe.whitelist()
def bootstrap():
	o = _bootstrap_v7()
	meta = frappe.get_meta(ROW)
	cols = [(f, k) for f, k in EXTRA if meta.has_field(f)]
	if not cols:
		return o
	extra = {}
	# same order as service_v6 reads the rows (parent, idx), so the n-th row of a check is the n-th here
	for x in frappe.get_all(ROW, filters={"parenttype": "WOM Pressure Check"}, fields=["parent"] + [f for f, _k in cols], order_by="parent asc, idx asc"):
		extra.setdefault(x.parent, []).append(x)
	for t in ((o or {}).get("db") or {}).get("ctest") or []:
		for r, x in zip(t.get("rows") or [], extra.get(t.get("name"), [])):
			for f, k in cols:
				r[k] = x.get(f) or ""
	return o
