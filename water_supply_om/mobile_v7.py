"""Phone service, version 7: a water quality test typed here clears the lab's copy of that day.

Everything of mobile_v6 (which carries the Intake / WTP pump roles).  The one change is that
save_wq() calls wq_dedupe after the test is written, so a day whose test was made by a Lab
Report and is then filled in on the phone keeps only the typed one - the same rule the desk page
follows in service_v14, and the mirror of lab_v8.

A test that was already sent once ("again") changes nothing, so nothing is cleared for it either.
A new module, so it goes live without a restart.
"""

import frappe  # noqa: F401

from water_supply_om import wq_dedupe
from water_supply_om.mobile_v6 import *  # noqa: F401,F403  (whitelisted down the chain, served from here too)
from water_supply_om.mobile_v6 import save_wq as _save_wq_v6


@frappe.whitelist(methods=["POST"])
def save_wq(data):
	out = _save_wq_v6(data)
	name = (out or {}).get("name")
	if name and not (out or {}).get("again"):
		wq_dedupe.drop_lab_twin(frappe.db.get_value(wq_dedupe.WQT, name, "test_date"))
	return out
