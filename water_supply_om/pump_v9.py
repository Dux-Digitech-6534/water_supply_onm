"""Pump running log, version 9: deleting an entry is for a System Manager alone (user, 05-12-2026).

Everything else is pump_v8's (which is pump_v7's). Two changes:
  - delete_entry refuses anyone who is not a System Manager. Until now a Water Supply O&M manager could
    delete a pump entry too, and the user wants that door shut.
  - stations() also says `can_delete`, so the page shows the Delete button to no one else.

A new module, so it goes live without a restart; pump_v8 and pump_v1 are left as they were.
"""

import frappe
from frappe import _

from water_supply_om import service_v11  # noqa: F401  (puts the live permission check in place)
from water_supply_om.pump_v8 import *  # noqa: F401,F403  (whitelisted in pump_v1 … pump_v8, served from here too)
from water_supply_om.pump_v8 import RUN
from water_supply_om.pump_v8 import stations as _stations_v8
from water_supply_om.service_v6 import _guard

DELETE_ROLE = "System Manager"


def can_delete():
	return DELETE_ROLE in frappe.get_roles()


@frappe.whitelist()
def stations():
	o = _stations_v8()
	o["can_delete"] = can_delete()
	return o


@frappe.whitelist(methods=["POST"])
def delete_entry(name):
	_guard()
	if not can_delete():
		frappe.throw(_("Only a System Manager can delete an entry."), frappe.PermissionError)
	frappe.delete_doc(RUN, name)
	return {"deleted": name}
