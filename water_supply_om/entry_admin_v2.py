"""Deleting an entry, version 2: a Water Supply O&M manager may delete, as he may now edit.

pump_v13 gave the manager the Edit button on a pump entry. The user asked for the other half in the
same breath (user, 29-12-2026: "jaise edit h waise hi delete wala bhi de do"), so the role that may
correct an entry is the role that may remove one.

Only the list of roles changes. **WOM Entry Delete** still works and is still the way to hand the
power to someone who is not a manager, a System Manager still has it, and everything the delete
itself does - this app's own DocTypes only, Frappe's own delete so links are checked and the Version
trail stays for the History page - is entry_admin_v1's, untouched.

A new module, so it goes live without a restart; entry_admin_v1 is left exactly as it was.
"""

import frappe
from frappe import _

from water_supply_om import history_v2, service_v11  # noqa: F401  (service_v11 puts the live page check in place)
from water_supply_om.entry_admin_v1 import DELETE_ROLE, SYS
from water_supply_om.service_v6 import MANAGER_ROLES, _guard

# the manager roles are {"System Manager", "Water Supply OM Manager"}, so SYS is already among them
DELETE_ROLES = set(MANAGER_ROLES) | {DELETE_ROLE, SYS}


@frappe.whitelist()
def can_delete():
	"""True when this user may delete an entry. The page asks this to decide whether to show the button."""
	return bool(DELETE_ROLES & set(frappe.get_roles()))


@frappe.whitelist(methods=["POST"])
def delete_entry(doctype, name):
	_guard()  # may this user use Water Supply O&M at all
	if not can_delete():
		frappe.throw(_("You are not permitted to delete an entry."), frappe.PermissionError)
	if doctype not in history_v2.doctypes():
		frappe.throw(_("{0} is not a Water Supply O&M record.").format(doctype))
	if not frappe.db.exists(doctype, name):
		frappe.throw(_("That entry is already gone."))
	frappe.delete_doc(doctype, name)
	return {"deleted": name, "doctype": doctype}
