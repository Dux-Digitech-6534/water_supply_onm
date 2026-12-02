"""Excel download for the page's report tables: the page sends the table as shown, this returns an .xlsx file (base64).

A new module, so it goes live without a restart.
"""

import base64
import re

import frappe
from frappe.utils.xlsxutils import make_xlsx

from water_supply_om.service_v4 import _guard


@frappe.whitelist(methods=["POST"])
def make_xlsx_file(title, rows):
	_guard()
	data = frappe.parse_json(rows) or []
	sheet = re.sub(r"[\[\]:*?/\\]+", " ", title or "Report").strip()[:31] or "Report"
	return base64.b64encode(make_xlsx(data, sheet).getvalue()).decode()
