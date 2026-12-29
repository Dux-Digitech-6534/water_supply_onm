"""Water Supply O&M page service, version 14: a typed water quality test clears the lab's copy.

Everything of service_v13.  The one change is that sync() now calls wq_dedupe after the water
quality tests of a save are written, so a day that was given its test by a Lab Report and is then
filled in on the Water Quality page keeps only the typed one (user, 15-12-2026: "is abhi bhi jo
lab h iska aa rha h 14/12/2026 ka 2 time q").  The other order was already handled by lab_v8.

Nothing else is touched and nothing is removed - every other method is service_v13's own object,
served from here as well.  A new module, so it goes live without a restart.
"""

import frappe  # noqa: F401
from frappe.utils import getdate

from water_supply_om import wq_dedupe
from water_supply_om.service_v13 import *  # noqa: F401,F403  (whitelisted down the chain, served from here too)
from water_supply_om.service_v13 import sync as _sync_v13


@frappe.whitelist(methods=["POST"])
def sync(changes):
	out = _sync_v13(changes)
	ch = frappe.parse_json(changes) or {}
	days = []
	for x in ch.get("wq") or []:
		try:
			days.append(getdate(x.get("date")))
		except Exception:
			pass
	if days:
		wq_dedupe.after_saving(days)
	return out
