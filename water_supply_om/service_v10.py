"""Water Supply O&M page service, version 10: everything of service_v9, and each complaint whose village is not in the
active village list (the villages kept outside the 78 of FM Mapping, Sr. 79 onwards) also carries that village's name,
block and Gram Panchayat (vname, vblock, vgp), so the page can list it in the complaint register and reports.
A new module, so it goes live without a restart.
"""

import frappe

from water_supply_om.service_v9 import *  # noqa: F401,F403  (whitelisted in service_v6 … service_v9, served from here too)
from water_supply_om.service_v9 import NOT_ENTERED, _can_manage, _guard, _village_ids, sync  # noqa: F401
from water_supply_om.service_v9 import bootstrap as _bootstrap_v9


@frappe.whitelist()
def bootstrap():
	o = _bootstrap_v9()
	cs = [c for c in ((o or {}).get("db") or {}).get("complaints") or [] if not c.get("vid")]
	if not cs:
		return o
	vil = dict(frappe.get_all("WOM Complaint", filters={"name": ("in", [c["id"] for c in cs])}, fields=["name", "village"], as_list=True))
	info = {v.name: v for v in frappe.get_all("WOM Village", filters={"name": ("in", [x for x in vil.values() if x] or [""])},
		fields=["name", "village_name", "block", "gram_panchayat"])}
	for c in cs:
		v = info.get(vil.get(c["id"]))
		if v:
			c.update({"vname": v.village_name or v.name, "vblock": v.block or "", "vgp": v.gram_panchayat or ""})
	return o
