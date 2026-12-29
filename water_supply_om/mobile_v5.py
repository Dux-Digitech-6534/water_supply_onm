"""Water Supply O&M mobile app, version 5: back-dated entry with no limit (user, 04-12-2026).

Same as mobile_v4, with one change: "Back-dated entry allowed (days)" in WOM Settings may now be set
below zero, and that means no limit - a site man may enter for any earlier day, exactly as a Water
Supply O&M manager can. It is set to -1. A day that has not come yet is still refused, and the office
can put a limit back at any time by typing a number of days in that one field.

mobile_v4 is already loaded in the running workers, so its own copy of this rule could not be changed
without a restart; this is a new module, so it goes live without one. mobile_v4 is left as it was and
nothing calls it any more.

The save methods are mobile_v1's own: each is called here with mobile_v1's day window widened for the
length of that one call, and put back straight after.
"""

import frappe
from frappe.utils import cint

from water_supply_om import mobile_v1, mobile_v3

SETTINGS = "WOM Settings"
FIELD = "back_entry_days"
NO_LIMIT = 365000  # the window mobile_v1._day is given when the settings say there is no limit


def back_days():
	"""The setting as it stands. Below zero means no limit, and goes to the phone as it is so the date
	box leaves its earliest day open. Never less than the one day a phone that was offline needs to
	send yesterday's entry."""
	try:
		v = cint(frappe.db.get_single_value(SETTINGS, FIELD))
	except Exception:
		return mobile_v1.OFFLINE_DAYS
	return v if v < 0 else max(v, mobile_v1.OFFLINE_DAYS)


def window():
	"""The same, as a number of days mobile_v1._day can work with."""
	d = back_days()
	return NO_LIMIT if d < 0 else d


@frappe.whitelist()
def boot(date=None):
	out = mobile_v3.boot(date)
	out["back_days"] = back_days()
	return out


def _run(name, data):
	was = mobile_v1.OFFLINE_DAYS
	mobile_v1.OFFLINE_DAYS = window()
	try:
		return getattr(mobile_v1, name)(data)
	finally:
		mobile_v1.OFFLINE_DAYS = was


@frappe.whitelist(methods=["POST"])
def save_intake(data):
	return _run("save_intake", data)


@frappe.whitelist(methods=["POST"])
def save_flow(data):
	return _run("save_flow", data)


@frappe.whitelist(methods=["POST"])
def save_wtp(data):
	return _run("save_wtp", data)


@frappe.whitelist(methods=["POST"])
def save_wq(data):
	return _run("save_wq", data)


@frappe.whitelist(methods=["POST"])
def save_pressure(data):
	return _run("save_pressure", data)


@frappe.whitelist(methods=["POST"])
def save_complaint(data):
	return _run("save_complaint", data)


@frappe.whitelist(methods=["POST"])
def save_power(data):
	return _run("save_power", data)


@frappe.whitelist(methods=["POST"])
def pump_switch(data):
	return _run("pump_switch", data)
