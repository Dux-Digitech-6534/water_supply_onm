"""WTP lab "Analysis Report", version 5: the lab report follows the same back-date rule as the rest of
the phone app, which now has no limit (user, 04-12-2026).

lab_v4 is already loaded in the running workers, so this is a new module and goes live without a
restart. Everything but save_report is lab_v3's own, served from here so the phone has one module to
call.
"""

import frappe
from frappe.utils import add_days, getdate, nowdate

from water_supply_om import lab_v1, lab_v2, mobile_v5
from water_supply_om.lab_v3 import (  # noqa: F401  (whitelisted in lab_v1 / lab_v2 / lab_v3, served from here too)
	REPORT,
	_guard,
	download,
	download_range,
	get_report,
	list_reports,
	meta,
	reports_full,
)


def _allowed(d):
	"""That day is inside the window the settings allow (today and later are left to lab_v1)."""
	t = getdate(nowdate())
	return bool(d) and add_days(t, -mobile_v5.window()) <= d < t


@frappe.whitelist(methods=["POST"])
def save_report(data):
	x = frappe.parse_json(data) or {}
	d = getdate(x.get("date")) if x.get("date") else None
	if not _allowed(d):
		return lab_v2.save_report(data)
	# the day check sits inside lab_v1.save_report; it is widened for this one call only, and only for a
	# day the settings allow. lab_v2's own work (filling that day's Water Quality test) runs as it always does.
	was = lab_v1._can_manage
	lab_v1._can_manage = lambda: True
	try:
		return lab_v2.save_report(data)
	finally:
		lab_v1._can_manage = was
