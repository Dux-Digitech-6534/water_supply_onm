"""Complaints from an Excel sheet, version 2: the blank sheet really is blank.

complaint_import_v1's template() put an example row under the headings - a real complaint id, a real
village - so the sheet the button gave was not blank and could be uploaded as it stood
(user, 23-12-2026: "isme jo data h or blank sheet wala q dia").

Now the sheet carries the headings and nothing else.  What the example row was there to say - the
shape of a date, the letters a Type may take - is said in the heading itself, in brackets:
"Complaint date (DD-MM-YYYY)".  The reader drops anything in brackets before matching a heading
(complaint_import_v1._key), so those hints cost nothing: the sheet reads back exactly the same.

The heading row is frozen and in bold, so it stays on screen while the rows are typed.

read() and save() are complaint_import_v1's own, untouched.  A new module, so it goes live without
a restart.
"""

import base64
import io

import frappe  # noqa: F401

from water_supply_om.complaint_import_v1 import *  # noqa: F401,F403  (whitelisted in v1, served from here too)
from water_supply_om.complaint_import_v1 import _may

# heading -> the hint shown in brackets after it; the reader never sees the bracketed part
HEAD = (
	("Complaint ID", "required"),
	("Name", ""),
	("Mobile", ""),
	("Village", "required - as in the village master"),
	("Type", "G / D / T"),
	("Problem", ""),
	("Complaint date", "DD-MM-YYYY, required"),
	("Received", "DD-MM-YYYY"),
	("Resolved", "DD-MM-YYYY"),
	("Closed", "DD-MM-YYYY"),
	("Status", "Open / Resolved / Closed"),
	("Details", ""),
)
WIDTH = (18, 22, 14, 30, 14, 26, 26, 20, 20, 20, 26, 30)


@frappe.whitelist()
def template():
	"""An empty sheet: the headings this reader knows, and not one row of data."""
	_may()
	import openpyxl
	from openpyxl.styles import Font

	wb = openpyxl.Workbook()
	ws = wb.active
	ws.title = "Complaints"
	ws.append(["%s (%s)" % (h, hint) if hint else h for h, hint in HEAD])
	for c in ws[1]:
		c.font = Font(bold=True)
	ws.freeze_panes = "A2"
	for i, w in enumerate(WIDTH, start=1):
		ws.column_dimensions[openpyxl.utils.get_column_letter(i)].width = w
	buf = io.BytesIO()
	wb.save(buf)
	return base64.b64encode(buf.getvalue()).decode()
