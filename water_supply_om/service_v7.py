"""Water Supply O&M page service, version 7: everything of service_v6, with a pressure that was not measured kept as
"not measured" (stored as -1, sent to the page as empty) instead of 0, so it is not counted as a low-pressure reading.
A new module, so it goes live without a restart.
"""

import json

import frappe

from water_supply_om.service_v6 import *  # noqa: F401,F403  (whitelisted in service_v6, served from here too)
from water_supply_om.service_v6 import NOT_ENTERED, _can_manage, _guard, _village_ids  # noqa: F401
from water_supply_om.service_v6 import bootstrap as _bootstrap_v6
from water_supply_om.service_v6 import sync as _sync_v6


@frappe.whitelist()
def bootstrap():
	o = _bootstrap_v6()
	for t in ((o or {}).get("db") or {}).get("ctest") or []:
		for r in t.get("rows") or []:
			if r.get("p") is not None and r["p"] < 0:
				r["p"] = None
	return o


@frappe.whitelist(methods=["POST"])
def sync(changes):
	ch = frappe.parse_json(changes) or {}
	for x in ch.get("ctest") or []:
		for r in x.get("rows") or []:
			if r.get("p") in (None, ""):
				r["p"] = NOT_ENTERED
	return _sync_v6(json.dumps(ch))
