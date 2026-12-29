"""WTP lab "Analysis Report", version 4: the same back-dated entry the rest of the phone app got
(user, 03-12-2026).

lab_v1.save_report lets only a Water Supply O&M manager save a report for an earlier date. A lab man
who missed a day may now go back as far as "Back-dated entry allowed (days)" in WOM Settings allows -
the same number the daily entries use, so there is one rule and one place to change it.

Everything else is lab_v3's own, served from here as well so the phone has one module to call. A new
module, so it goes live without a restart.
"""

import frappe
from frappe.utils import add_days, getdate, nowdate

from water_supply_om import lab_v1, lab_v2, mobile_v4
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
	return bool(d) and add_days(t, -mobile_v4.back_days()) <= d < t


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
