"""Complaints from an Excel sheet, version 1 (user, 23-12-2026).

The Complaints page could take one complaint at a time, or a tab-separated paste.  Neither suits a
month of CM Helpline rows, and the paste box was taken off the page on 17-12.  This reads the sheet
itself - .xlsx, .xls or .csv - on the desk page and on the phone.

How a sheet is read
-------------------
Columns are found by their HEADING, not by their position, so the sheet can be in any order and may
carry columns this app does not want.  A heading is matched after lower-casing and dropping
everything but letters and digits, and each field knows several headings (COLUMNS below), so the
CM Helpline sheet, the Complaint Redressal Sheet and a hand-made list all read the same.

Nothing is hard-coded about the villages: a row's village must match a WOM Village, by the same
loose comparison the rest of the app uses (service_v6._norm).

Two steps, never one
--------------------
read() only reads.  It gives back every row with "ok" and, when not ok, the reason - so the page can
show what WILL happen before anything is written.  save() then writes, and checks each row again
from scratch: what the page sends back is never trusted.

A row is refused when it has no complaint id, when the id is already in the app or twice in the
sheet, when the village is unknown, when the complaint date is missing or unreadable, or when a
resolved / closed date falls before the day the complaint came in.

A new module, so it goes live without a restart.
"""

import base64
import csv
import datetime
import io
import re

import frappe
from frappe import _
from frappe.utils import cint, getdate

from water_supply_om.service_v6 import _guard, _norm

DT = "WOM Complaint"
VILLAGE = "WOM Village"
MAX_ROWS = 5000
TYPES = ("G", "D", "T")
STATUSES = ("Open", "Assigned", "Resolved", "Closed")

# what this app stores  ->  the headings a sheet may use for it
COLUMNS = {
	"id": ("complaint id", "complaintticketid", "ticket id", "complaint no", "complaint number", "id", "sr no complaint id"),
	"name": ("name", "caller", "caller name", "complainant", "complainant name", "applicant name"),
	"mobile": ("mobile", "mobile number", "mobile no", "phone", "phone no", "phone number", "contact"),
	"village": ("village", "village name", "gram", "gaon"),
	"type": ("type", "complaint type", "type of complaint", "type of complaint dgt"),
	"category": ("problem", "category", "complaint category", "nature of complaint", "subject"),
	"cdate": ("complaint date", "date of complaint", "date"),
	"recv": ("received", "received date", "received by contractor", "complaint receiving date to contractor", "date received"),
	"res": ("resolved", "resolved date", "complaint resolved date", "date resolved"),
	"closed": ("closed", "closed date", "closing date", "closing date of complaint"),
	"status": ("status", "complaint status"),
	"detail": ("details", "detail", "description", "resolution details", "remarks", "remark"),
	"source": ("source", "complaint source"),
}
REQUIRED = ("id", "village", "cdate")


def _key(s):
	"""A heading as it is compared.

	Anything in brackets goes first - the sheets in use write "Complaint Date (DD/MM/YYYY)" and
	"Type of complaint (D/G/T)" - then everything but letters and digits.
	"""
	t = re.sub(r"[\(\[][^)\]]*[\)\]]", " ", str(s or ""))
	return re.sub(r"[^a-z0-9]+", "", t.lower())


def _field_of(cell):
	"""Which of our fields a heading names: the whole heading, else the longest one it starts with."""
	k = _key(cell)
	if not k:
		return None
	if k in HEADINGS:
		return HEADINGS[k]
	hit = [h for h in HEADINGS if len(h) >= 5 and k.startswith(h)]
	return HEADINGS[max(hit, key=len)] if hit else None


HEADINGS = {}
for field, names in COLUMNS.items():
	for n in names:
		HEADINGS.setdefault(_key(n), field)


def _txt(v):
	if v is None:
		return ""
	if isinstance(v, float) and v == int(v):
		v = int(v)
	return str(v).strip()


def _date(v):
	"""A cell to a date. Excel gives a datetime; a typed sheet gives 03-05-2026 or 2026-05-03."""
	if v is None or str(v).strip() == "":
		return None
	if isinstance(v, datetime.datetime):
		return v.date()
	if isinstance(v, datetime.date):
		return v
	s = str(v).strip()
	m = re.match(r"^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$", s)
	if m:
		try:
			return datetime.date(int(m.group(3)), int(m.group(2)), int(m.group(1)))
		except ValueError:
			return None
	m = re.match(r"^(\d{4})-(\d{1,2})-(\d{1,2})", s)
	if m:
		try:
			return datetime.date(int(m.group(1)), int(m.group(2)), int(m.group(3)))
		except ValueError:
			return None
	try:
		return getdate(s)
	except Exception:
		return None


def _villages():
	"""{loose name: the village's own name}"""
	out = {}
	for v in frappe.get_all(VILLAGE, fields=["name", "village_name"]):
		for n in (v.village_name, v.name):
			k = _norm(n or "")
			if k and k not in out:
				out[k] = v.name
	return out


def _sheet(file_url):
	"""The rows of the uploaded file, as lists of cells."""
	f = frappe.get_doc("File", {"file_url": file_url})
	raw = f.get_content()
	if isinstance(raw, str):
		raw = raw.encode("utf-8", "ignore")
	name = (f.file_name or "").lower()
	if name.endswith(".csv") or name.endswith(".txt"):
		text = raw.decode("utf-8-sig", "ignore")
		sep = "\t" if (text.count("\t") > text.count(",")) else ","
		return [list(r) for r in csv.reader(io.StringIO(text), delimiter=sep)]
	try:
		import openpyxl
	except ImportError:
		frappe.throw(_("This server cannot read Excel files. Save the sheet as CSV and upload that."))
	try:
		wb = openpyxl.load_workbook(io.BytesIO(raw), read_only=True, data_only=True)
	except Exception:
		frappe.throw(_("{0} could not be opened as an Excel file. Save it as .xlsx or .csv and try again.").format(f.file_name or ""))
	return [list(r) for r in wb.worksheets[0].iter_rows(values_only=True)]


def _header_row(rows):
	"""The first row that names at least two of the columns we know; sheets often start with a title."""
	for i, r in enumerate(rows[:10]):
		at = {}
		for j, cell in enumerate(r):
			f = _field_of(cell)
			if f and f not in at.values():   # the first column to name a field wins
				at[j] = f
		if len(at) >= 2:
			return i, at
	return None, {}


def _check(r, seen, vil, have):
	"""Fill in what the sheet left out and say whether the row may be saved."""
	if not r["id"]:
		return "no complaint id"
	if r["id"] in have:
		return "complaint %s is already in the app" % r["id"]
	if r["id"] in seen:
		return "complaint %s appears twice in this sheet" % r["id"]
	key = _norm(r["village"])
	if not key or key not in vil:
		return "village %s is not in the master" % (r["village"] or "(empty)")
	r["village"] = vil[key]
	if not r["cdate"]:
		return "the complaint date is missing or could not be read"
	if not r["recv"]:
		r["recv"] = r["cdate"]
	if r["recv"] < r["cdate"]:
		return "received before the complaint date"
	for f, label in (("res", "resolved"), ("closed", "closing")):
		if r[f] and r[f] < r["recv"]:
			return "the %s date is before the day it reached the contractor" % label
	if r["closed"] and not r["res"]:
		r["res"] = r["closed"]
	if r["type"] not in TYPES:
		r["type"] = "G"
	if r["status"] not in STATUSES:
		r["status"] = "Closed" if r["closed"] else "Resolved" if r["res"] else "Open"
	if not r["source"]:
		r["source"] = "CM Helpline"
	return ""


def _parse(file_url):
	rows = _sheet(file_url)
	if not rows:
		frappe.throw(_("The sheet is empty."))
	at, cols = _header_row(rows)
	if at is None:
		frappe.throw(_("No heading row was found. The sheet needs a row naming the columns - at least Complaint ID, Village and Complaint date."))
	missing = [f for f in REQUIRED if f not in cols.values()]
	if missing:
		frappe.throw(_("The sheet has no column for: {0}.").format(", ".join(
			{"id": "Complaint ID", "village": "Village", "cdate": "Complaint date"}[m] for m in missing)))
	vil, have, seen, out = _villages(), set(frappe.get_all(DT, pluck="complaint_id")), set(), []
	for line in rows[at + 1:]:
		if not any(_txt(c) for c in line):
			continue
		r = {f: "" for f in COLUMNS}
		for j, f in cols.items():
			v = line[j] if j < len(line) else None
			r[f] = _date(v) if f in ("cdate", "recv", "res", "closed") else _txt(v)
		for f in ("cdate", "recv", "res", "closed"):
			if not r[f]:
				r[f] = None
		why = _check(r, seen, vil, have)
		if not why:
			seen.add(r["id"])
		out.append(dict(r, ok=0 if why else 1, why=why))
		if len(out) >= MAX_ROWS:
			break
	return out, {"id": "Complaint ID", "village": "Village", "cdate": "Complaint date"}, cols


def _as_text(rows):
	"""Dates out as plain text, so the page can hand the very same rows back to save()."""
	out = []
	for r in rows:
		x = dict(r)
		for f in ("cdate", "recv", "res", "closed"):
			x[f] = str(x[f]) if x[f] else ""
		out.append(x)
	return out


def _may():
	_guard()
	if not frappe.has_permission(DT, "create"):
		frappe.throw(_("You are not permitted to add complaints."), frappe.PermissionError)


@frappe.whitelist(methods=["POST"])
def read(file_url):
	"""Read an uploaded sheet and say, row by row, what would happen. Nothing is written."""
	_may()
	if not file_url:
		frappe.throw(_("Pick a file first."))
	rows, _req, cols = _parse(file_url)
	ok = [r for r in rows if r["ok"]]
	return {
		"rows": _as_text(rows),
		"total": len(rows),
		"ok": len(ok),
		"skip": len(rows) - len(ok),
		"columns": sorted(set(cols.values())),
	}


@frappe.whitelist(methods=["POST"])
def save(rows):
	"""Write the rows that pass. Every row is checked again here - the page is not trusted."""
	_may()
	rows = frappe.parse_json(rows) or []
	vil, have, seen = _villages(), set(frappe.get_all(DT, pluck="complaint_id")), set()
	saved, skipped = [], []
	for raw in rows:
		r = {f: raw.get(f) or "" for f in COLUMNS}
		for f in ("cdate", "recv", "res", "closed"):
			r[f] = _date(raw.get(f))
		r["id"] = _txt(r["id"])
		why = _check(r, seen, vil, have)
		if why:
			skipped.append({"id": r["id"], "why": why})
			continue
		frappe.get_doc({
			"doctype": DT, "complaint_id": r["id"], "source": r["source"], "caller_name": r["name"], "mobile": r["mobile"],
			"village": r["village"], "complaint_type": r["type"], "category": r["category"], "complaint_date": r["cdate"],
			"received_date": r["recv"], "resolved_date": r["res"], "closed_date": r["closed"], "status": r["status"],
			"detail": r["detail"],
		}).insert()
		seen.add(r["id"])
		saved.append(r["id"])
	return {"saved": len(saved), "skipped": len(skipped), "ids": saved[:50], "why": skipped[:50]}


@frappe.whitelist()
def template():
	"""An empty sheet with the headings this reader knows, so nobody has to guess them."""
	_may()
	import openpyxl

	head = ["Complaint ID", "Name", "Mobile", "Village", "Type", "Problem", "Complaint date",
		"Received", "Resolved", "Closed", "Status", "Details"]
	wb = openpyxl.Workbook()
	ws = wb.active
	ws.title = "Complaints"
	ws.append(head)
	ws.append(["38575855", "Vasudev", "7898480512", frappe.db.get_value(VILLAGE, {}, "village_name") or "", "G",
		"No water supply", "27-05-2026", "27-05-2026", "03-06-2026", "03-06-2026", "Closed", ""])
	for i, w in enumerate((16, 22, 14, 24, 8, 26, 16, 16, 16, 16, 12, 30), start=1):
		ws.column_dimensions[openpyxl.utils.get_column_letter(i)].width = w
	buf = io.BytesIO()
	wb.save(buf)
	return base64.b64encode(buf.getvalue()).decode()
