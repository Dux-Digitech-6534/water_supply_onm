"""Deleting an entry, decided by a role (user, 05-12-2026).

Until now the one Delete in the app (a pump entry) was open to a Water Supply O&M manager, then to a
System Manager alone. Neither was something the office could change without a code edit. Now a role
says it: **WOM Entry Delete**. A System Manager always has it; give it to whoever else should, and take
it back the same way.

Only this app's own records can be deleted here - the DocType must belong to the app's module - and the
record is deleted with Frappe's own delete, so its links are checked and its Version trail stays, which
means the History page still shows who made it and who changed it.
"""

import frappe
from frappe import _

from water_supply_om import history_v2, service_v11  # noqa: F401  (service_v11 puts the live page check in place)
from water_supply_om.service_v6 import _guard

DELETE_ROLE = "WOM Entry Delete"
SYS = "System Manager"


@frappe.whitelist()
def can_delete():
	"""True when this user may delete an entry. The page asks this to decide whether to show the button."""
	return bool({SYS, DELETE_ROLE} & set(frappe.get_roles()))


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
