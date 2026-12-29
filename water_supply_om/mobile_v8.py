"""Phone service, version 8: boot says whether the Excel upload button is on.

Everything of mobile_v7.  The one change is that boot() carries "complaint_excel", taken from
WOM Settings -> Complaints -> "Excel upload button on the Complaints page", so the phone shows the
same button the desk page shows and the office turns both on and off from one place
(user, 23-12-2026: "complaint module me excel upload ka button chahiye or mob me bhi or uske liye
bhi ye button setting me add kr do").

The reading itself is complaint_import_v1, which both screens call directly.  A new module, so it
goes live without a restart.
"""

import frappe  # noqa: F401

from water_supply_om.mobile_v7 import *  # noqa: F401,F403  (whitelisted down the chain, served from here too)
from water_supply_om.mobile_v7 import boot as _boot_v7


@frappe.whitelist()
def boot(date=None):
	out = _boot_v7(date)
	if isinstance(out, dict):
		out["complaint_excel"] = 1 if frappe.db.get_single_value("WOM Settings", "complaint_excel_upload") else 0
	return out
