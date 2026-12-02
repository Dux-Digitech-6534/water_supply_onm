"""WTP lab "Analysis Report", version 3: everything of lab_v2, plus the Excel download for a date range
(the saved lab reports list filters on From / To dates). A new module, so it goes live without a restart.
"""

import base64

import frappe
from frappe import _
from frappe.utils import getdate

from water_supply_om import lab_v1
from water_supply_om.lab_v2 import (  # noqa: F401  (whitelisted in lab_v1 / lab_v2, served from here too)
	REPORT,
	_guard,
	download,
	get_report,
	list_reports,
	meta,
	reports_full,
	save_report,
)


@frappe.whitelist(methods=["POST"])
def download_range(from_date, to_date):
	"""Excel of the reports saved from from_date to to_date, laid out like the lab's form (one sheet per month)."""
	_guard()
	a, z = getdate(from_date), getdate(to_date)
	if z < a:
		a, z = z, a
	names = frappe.get_all(REPORT, filters={"report_date": ("between", [a, z])}, order_by="report_date asc", pluck="name", limit_page_length=0)
	if not names:
		frappe.throw(_("No lab report is saved in this period."))
	docs = [frappe.get_doc(REPORT, n) for n in names]
	return {"file": "WTP Lab Report %s to %s" % (a.strftime("%d-%m-%Y"), z.strftime("%d-%m-%Y")), "b64": base64.b64encode(lab_v1._xlsx(docs)).decode()}
