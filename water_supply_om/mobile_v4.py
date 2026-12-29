"""Water Supply O&M mobile app, version 4: back-dated entry (user, 03-12-2026).

Until now the phone could only save for today (and, for a phone that had been offline, yesterday);
an earlier date needed a Water Supply O&M manager. A site man who missed a day had to ask the office.

How many days back he may go is now a number in WOM Settings - "Back-dated entry allowed (days)" -
so it is nowhere in the code and the office can change it themselves. A manager still has no limit,
and no entry can ever be saved for a day that has not come yet.

boot() is mobile_v3.boot() (mobile_v1's, plus the WTP lab report module and the Water Quality
headings) with that number added, so the phone can set the limits on its own date box.

The save methods are mobile_v1's own: each is called here with mobile_v1's day window widened to the
number from the settings for the length of that one call, and put back straight after. Nothing of
mobile_v1 is edited, so this module goes live without a restart. Whenever the bench is restarted next,
the same rule can be moved into mobile_v1._day and these wrappers thrown away.
"""

import frappe
from frappe.utils import cint

from water_supply_om import mobile_v1, mobile_v3

SETTINGS = "WOM Settings"
FIELD = "back_entry_days"


def back_days():
	"""Days back a site man may save an entry, from WOM Settings. Never less than the one day a phone
	that was offline needs to send yesterday's entry."""
	try:
		return max(cint(frappe.db.get_single_value(SETTINGS, FIELD)), mobile_v1.OFFLINE_DAYS)
	except Exception:
		return mobile_v1.OFFLINE_DAYS


@frappe.whitelist()
def boot(date=None):
	out = mobile_v3.boot(date)
	out["back_days"] = back_days()
	return out


def _run(name, data):
	was = mobile_v1.OFFLINE_DAYS
	mobile_v1.OFFLINE_DAYS = back_days()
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
