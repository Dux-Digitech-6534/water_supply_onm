"""Who may use Water Supply O&M.

The check used to be a list of role names written into service_v6 (ALLOWED_ROLES), so every role made
later - WOM Intake Operator, WOM Pump Operator, WOM WTP Operator on 04-12-2026 - was refused by the
backend even though the man could open the page and use the phone app. Nothing is written down here any
more: the answer is whatever the Page "water_supply_om" itself allows, which is its own Has Role rows
plus any Custom Role made for it. A role added to the page in future works with no change to any file.

service_v6._guard() asks one question - `ALLOWED_ROLES & set(frappe.get_roles())` - so PageRoles answers
that one question, with Frappe's own rule for the page (Page.is_permitted).
"""

import frappe

PAGE = "water_supply_om"


def allowed_roles():
	"""The roles the page itself names. An empty answer means the page names none, and Frappe lets
	everyone in - Page.is_permitted decides that, this is only for reading and for `in`."""
	roles = set(frappe.get_all("Has Role", filters={"parent": PAGE, "parenttype": "Page"}, pluck="role"))
	try:
		from frappe.core.doctype.custom_role.custom_role import get_custom_allowed_roles

		roles |= set(get_custom_allowed_roles("page", PAGE) or [])
	except Exception:
		pass
	return roles


class PageRoles:
	"""Stands in for the old set of names. It is asked afresh on every call, so nothing is cached."""

	def permitted(self):
		try:
			return bool(frappe.get_doc("Page", PAGE).is_permitted())
		except frappe.DoesNotExistError:
			return False

	def __and__(self, roles):
		"""The roles this user has, if the page lets him in; nothing if it does not."""
		return set(roles) if self.permitted() else set()

	__rand__ = __and__

	def __contains__(self, role):
		return role in allowed_roles()

	def __iter__(self):
		return iter(allowed_roles())

	def __len__(self):
		return len(allowed_roles())

	def __repr__(self):
		return "<roles allowed by Page %s>" % PAGE


def apply():
	"""Put it in place of the written-down list.

	service_v6._guard is one function object, shared by reference by every module that imported it
	(service_v7…v10, pump_v1…v7, lab_v1…v3, export), and it reads ALLOWED_ROLES from service_v6's own
	globals each time it runs. So this single line fixes the check everywhere, in a worker that has long
	since loaded those modules - no restart needed. Once service_v6.py's own copy is loaded (next
	restart) this finds it already in place and leaves it alone.
	"""
	from water_supply_om import service_v6

	if not isinstance(getattr(service_v6, "ALLOWED_ROLES", None), PageRoles):
		service_v6.ALLOWED_ROLES = PageRoles()
	return service_v6.ALLOWED_ROLES
