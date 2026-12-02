"""WTP lab "Analysis Report" (the lab's daily form): entry for the page and the Excel download in the form's layout.

A new module, so it goes live without a restart. Characteristics, sections, units and limits come from the
WOM Lab Parameter master; every heading comes from the doctypes' own labels.
"""

import base64
import io
import json
import os
import re

import frappe
from frappe import _
from frappe.utils import get_fullname, get_last_day, getdate, today

from water_supply_om.service_v5 import _can_manage, _guard

REPORT, RESULT, PARAM = "WOM Lab Report", "WOM Lab Report Result", "WOM Lab Parameter"
HEAD = ("ref_no", "register_page", "chemist", "plant_incharge")
FROM = ("raw_from", "settled_from", "filtered_from", "treated_from")
SIGN = ("note", "lab_incharge_chemist", "sqc", "counter_signed")
DETAILS = ("chemist", "plant_incharge", "register_page")  # last columns of the Excel
SAMPLES = ("raw", "settled", "filtered", "treated")
ONE = "single_value"
CARRY = ("ref_no", "chemist", "plant_incharge") + FROM + SIGN[1:]  # offered again on the next empty form
PARAM_COLS = ("code", "parameter_name", "unit", "acceptable", "rejection", "remarks")
PARAM_FIELDS = ["name", "section_no", "section", "code", "unit", "acceptable", "rejection", "remarks", "one_value", "sort_order"]


def _labels(doctype, fields):
	meta = frappe.get_meta(doctype)
	return {f: meta.get_label(f) for f in fields}


def _params(names=None):
	filters = {"name": ("in", list(names))} if names is not None else {"active": 1}
	return frappe.get_all(PARAM, filters=filters, fields=PARAM_FIELDS, order_by="section_no asc, sort_order asc, name asc")


def _txt(v, n=140):
	return re.sub(r"\s+", " ", str(v if v is not None else "")).strip()[:n]


# ---------------------------------------------------------------- page
@frappe.whitelist()
def meta():
	"""Characteristics of the form and the labels the page shows."""
	_guard()
	rm = frappe.get_meta(REPORT)
	return {
		"params": _params(),
		"plabels": _labels(PARAM, PARAM_COLS),
		"date": rm.get_label("report_date"),
		"head": _labels(REPORT, HEAD),
		"from": _labels(REPORT, FROM),
		"sign": _labels(REPORT, SIGN),
		"samples": _labels(RESULT, SAMPLES),
		"one": frappe.get_meta(RESULT).get_label(ONE),
		"sec": {f: rm.get_label(f) for f in ("sb_head", "sb_samples", "sb_results", "sb_sign")},
		"can_manage": _can_manage(),
	}


def _out(doc):
	o = {"name": doc.name, "date": str(doc.report_date), "recorded_by": doc.recorded_by or ""}
	o.update({f: doc.get(f) or "" for f in HEAD + FROM + SIGN})
	o["results"] = {r.parameter: {s: r.get(s) or "" for s in SAMPLES + (ONE,)} for r in doc.results}
	return o


@frappe.whitelist()
def get_report(report_date):
	"""The saved report of that day, or the names and sample points of the last report to start an empty form."""
	_guard()
	d = getdate(report_date)
	name = frappe.db.get_value(REPORT, {"report_date": d})
	if name:
		return {"doc": _out(frappe.get_doc(REPORT, name))}
	last = frappe.get_all(REPORT, filters={"report_date": ("<", d)}, order_by="report_date desc", limit=1, pluck="name") or frappe.get_all(
		REPORT, order_by="report_date desc", limit=1, pluck="name"
	)
	base = {}
	if last:
		prev = frappe.get_doc(REPORT, last[0])
		base = {f: prev.get(f) or "" for f in CARRY}
	return {"doc": None, "base": base}


@frappe.whitelist()
def list_reports(from_date=None, to_date=None):
	_guard()
	filters = {}
	if from_date and to_date:
		filters["report_date"] = ("between", [getdate(from_date), getdate(to_date)])
	elif from_date:
		filters["report_date"] = (">=", getdate(from_date))
	elif to_date:
		filters["report_date"] = ("<=", getdate(to_date))
	rows = frappe.get_all(REPORT, filters=filters, order_by="report_date desc", limit_page_length=0,
		fields=["name", "report_date", "recorded_by"] + list(HEAD + SIGN))
	filled = {}
	if rows:
		for r in frappe.get_all(RESULT, filters={"parenttype": REPORT, "parent": ("in", [x.name for x in rows])},
				fields=["parent"] + list(SAMPLES) + [ONE], limit_page_length=0):
			filled[r.parent] = filled.get(r.parent, 0) + sum(1 for s in SAMPLES + (ONE,) if (r.get(s) or "").strip())
	total = sum(1 if p.one_value else len(SAMPLES) for p in _params())
	return {"total": total, "rows": [dict(x, report_date=str(x.report_date), filled=filled.get(x.name, 0)) for x in rows]}


@frappe.whitelist(methods=["POST"])
def save_report(data):
	"""One report per day: saving the same date again updates it. Only characteristics with a value are stored."""
	_guard()
	x = frappe.parse_json(data) or {}
	d = getdate(x.get("date")) if x.get("date") else None
	if not d:
		frappe.throw(_("Date is required."))
	if d > getdate(today()):
		frappe.throw(_("A lab report cannot be saved for a future date."))
	if d != getdate(today()) and not _can_manage():
		frappe.throw(_("Only a Water Supply O&M manager can save a lab report for an earlier date."), frappe.PermissionError)
	given = x.get("results") or {}
	params = _params()
	rows = []
	for p in params:  # in the form's order
		v = given.get(p.name) or {}
		vals = {ONE: _txt(v.get(ONE))} if p.one_value else {s: _txt(v.get(s)) for s in SAMPLES}
		if any(vals.values()):
			rows.append(dict(vals, parameter=p.name))
	values = {f: (str(x.get(f) or "").strip() if f == "note" else _txt(x.get(f))) for f in HEAD + FROM + SIGN}
	values["recorded_by"] = get_fullname()
	name = frappe.db.get_value(REPORT, {"report_date": d})
	doc = frappe.get_doc(REPORT, name) if name else frappe.new_doc(REPORT)
	if name:  # characteristics switched off in the master keep their saved values
		active = {p.name for p in params}
		rows += [{f: r.get(f) for f in ("parameter",) + SAMPLES + (ONE,)} for r in doc.results if r.parameter not in active]
	doc.report_date = d
	doc.update(values)
	doc.set("results", rows)
	doc.save() if name else doc.insert()
	return {"name": doc.name, "date": str(d)}


@frappe.whitelist(methods=["POST"])
def download(from_month, to_month=None):
	"""Excel of the saved reports, one sheet per month, laid out like the lab's form."""
	_guard()
	to_month = to_month or from_month
	for m in (from_month, to_month):
		if not re.fullmatch(r"\d{4}-(0[1-9]|1[0-2])", m or ""):
			frappe.throw(_("Pick a month."))
	if to_month < from_month:
		from_month, to_month = to_month, from_month
	start, end = getdate(from_month + "-01"), get_last_day(getdate(to_month + "-01"))
	names = frappe.get_all(REPORT, filters={"report_date": ("between", [start, end])}, order_by="report_date asc", pluck="name", limit_page_length=0)
	if not names:
		frappe.throw(_("No lab report is saved in this period."))
	docs = [frappe.get_doc(REPORT, n) for n in names]
	period = start.strftime("%b %Y") + ("" if from_month == to_month else " to " + end.strftime("%b %Y"))
	return {"file": "WTP Lab Report " + period, "b64": base64.b64encode(_xlsx(docs)).decode()}


# ---------------------------------------------------------------- Excel
TINTS = ["DDEBF7", "E2EFDA", "FCE4D6", "FFF2CC", "E7E6E6"]  # one per section, in turn
SIGN_TINT, HEAD_TINT, TREATED_TINT = "EADCF8", "DCE6F1", "F2F2F2"


def _cell(v):
	s = str(v or "").strip()
	if re.fullmatch(r"-?\d+(\.\d+)?", s) and not re.match(r"-?0\d", s):  # "01", "00" stay as written
		f = float(s)
		return int(f) if "." not in s else f
	return s or None


def _xlsx(docs):
	from openpyxl import Workbook
	from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
	from openpyxl.utils import get_column_letter

	used = {r.parameter for d in docs for r in d.results}
	ps = _params()
	missing = used - {p.name for p in ps}
	if missing:  # switched off in the master since, but saved in these reports
		ps = sorted(ps + _params(missing), key=lambda p: (p.section_no or 0, p.sort_order or 0, p.name))
	sections = []
	for p in ps:
		key = (p.section_no, p.section)
		if not sections or sections[-1][0] != key:
			sections.append([key, []])
		sections[-1][1].append(p)
	rl, sl = _labels(REPORT, ("report_date",) + HEAD + FROM + SIGN), _labels(RESULT, SAMPLES)
	rm = frappe.get_meta(REPORT)
	sec_title = lambda no, name: "%s. %s" % (no, name) if no else (name or "")
	tail = [(rm.get_label("sb_sign"), SIGN, SIGN_TINT), (rm.get_label("sb_head"), DETAILS, None)]

	FONT, BOLD = Font(name="Arial", size=10), Font(name="Arial", size=10, bold=True)
	thin, grp, sec = Side(style="thin", color="BFBFBF"), Side(style="medium", color="808080"), Side(style="thick", color="404040")
	fill = lambda c: PatternFill("solid", fgColor=c)
	WRAP = Alignment(wrap_text=True, vertical="center", horizontal="center")

	# columns: date, ref no., every characteristic (4 samples or one value), then the bottom of the form and the form details
	C0, span, tint_of, sec_start, key_start, c = 3, {}, {}, set(), set(), 3
	for i, ((no, name), items) in enumerate(sections):
		sec_start.add(c)
		for p in items:
			w = 1 if p.one_value else len(SAMPLES)
			span[p.name] = (c, w)
			key_start.add(c)
			for k in range(w):
				tint_of[c + k] = fill(TINTS[i % len(TINTS)])
			c += w
	tail0 = c
	for title, fields, tint in tail:
		sec_start.add(c)
		for _f in fields:
			if tint:
				tint_of[c] = fill(tint)
			c += 1
	last = c - 1
	left = lambda col: sec if col in sec_start else grp if col in key_start else thin

	wb = Workbook()
	wb.remove(wb.active)
	months = {}
	for d in docs:
		months.setdefault(getdate(d.report_date).strftime("%Y-%m"), []).append(d)
	for ym in sorted(months):
		ws = wb.create_sheet(getdate(ym + "-01").strftime("%b %Y"))
		for col, f in ((1, "report_date"), (2, "ref_no")):
			ws.cell(1, col, rl[f])
			ws.merge_cells(start_row=1, start_column=col, end_row=3, end_column=col)
		for (no, name), items in sections:
			c0, c1 = span[items[0].name][0], span[items[-1].name][0] + span[items[-1].name][1] - 1
			ws.cell(1, c0, sec_title(no, name))
			if c1 > c0:
				ws.merge_cells(start_row=1, start_column=c0, end_row=1, end_column=c1)
			for p in items:
				col, w = span[p.name]
				label = "%s. %s" % (p.code, p.name) if p.code else p.name
				ws.cell(2, col, "%s (%s)" % (label, p.unit) if p.unit else label)
				if w == 1:
					ws.merge_cells(start_row=2, start_column=col, end_row=3, end_column=col)
				else:
					ws.merge_cells(start_row=2, start_column=col, end_row=2, end_column=col + w - 1)
					for k, s in enumerate(SAMPLES):
						ws.cell(3, col + k, sl[s])
		col = tail0
		for title, fields, _t in tail:
			ws.cell(1, col, title)
			if len(fields) > 1:
				ws.merge_cells(start_row=1, start_column=col, end_row=1, end_column=col + len(fields) - 1)
			for f in fields:
				ws.cell(2, col, rl[f])
				ws.merge_cells(start_row=2, start_column=col, end_row=3, end_column=col)
				col += 1
		for r in (1, 2, 3):
			for col in range(1, last + 1):
				x = ws.cell(r, col)
				x.font = Font(name="Arial", size=11 if r == 1 else 10, bold=True)
				x.fill, x.alignment = tint_of.get(col, fill(HEAD_TINT)), WRAP
				x.border = Border(left=left(col), right=thin, top=thin, bottom=thin)
		ws.row_dimensions[1].height = 22
		ws.row_dimensions[2].height = 32
		ws.row_dimensions[3].height = 18
		width = {}
		for d in months[ym]:
			res = {r.parameter: r for r in d.results}
			row = [getdate(d.report_date), _cell(d.ref_no)]
			for p in ps:
				r = res.get(p.name)
				row += [_cell(r.get(ONE)) if r else None] if p.one_value else [_cell(r.get(s)) if r else None for s in SAMPLES]
			row += [d.get(f) or None for f in SIGN] + [_cell(d.get(f)) for f in DETAILS]
			ws.append(row)
			n = ws.max_row
			for col in range(1, last + 1):
				x = ws.cell(n, col)
				x.font = FONT
				x.alignment = Alignment(vertical="center", horizontal="left" if col >= tail0 else "center", wrap_text=col >= tail0)
				x.border = Border(left=left(col), right=thin, top=thin, bottom=thin)
				if x.value is not None:
					width[col] = max(width.get(col, 0), len(str(x.value)))
			for p in ps:
				col, w = span[p.name]
				if w == len(SAMPLES):
					ws.cell(n, col + w - 1).fill = fill(TREATED_TINT)
			ws.cell(n, 1).number_format = "DD-MM-YYYY"
		ws.freeze_panes = "C4"
		ws.column_dimensions["A"].width = 11
		ws.column_dimensions["B"].width = 7
		for col in range(C0, last + 1):
			ws.column_dimensions[get_column_letter(col)].width = min(26 if col >= tail0 else 18, max(9 if col < tail0 else 14, width.get(col, 0) + 2))
		ws.auto_filter.ref = "A3:%s%d" % (get_column_letter(last), ws.max_row)

	# limits as printed on the form, and the sample points of the latest report
	pl = _labels(PARAM, PARAM_COLS)
	ws = wb.create_sheet("Limits (as on form)")
	ws.append([pl[f] for f in PARAM_COLS])
	for i, ((no, name), items) in enumerate(sections):
		ws.append([no or "", name or ""])
		for x in ws[ws.max_row]:
			x.fill, x.font = fill(TINTS[i % len(TINTS)]), BOLD
		for p in items:
			ws.append([p.get(f) or "" for f in ("code", "name", "unit", "acceptable", "rejection", "remarks")])
	for x in ws[1]:
		x.fill, x.font = fill(HEAD_TINT), BOLD
	latest = docs[-1]
	if any(latest.get(f) for f in FROM):
		ws.append([])
		ws.append(["", rm.get_label("sb_samples")])
		ws.cell(ws.max_row, 2).font = BOLD
		for f in FROM:
			ws.append(["", rl[f], latest.get(f) or ""])
	for row in ws.iter_rows():
		for x in row:
			if not x.font or not x.font.b:
				x.font = FONT
	for col, w in enumerate([7, 40, 14, 18, 18, 14], 1):
		ws.column_dimensions[get_column_letter(col)].width = w

	bio = io.BytesIO()
	wb.save(bio)
	return bio.getvalue()


# ---------------------------------------------------------------- master data
def seed_lab_parameters():
	"""Characteristics of the lab's Analysis Report form (data/lab_parameters.json); existing ones are left as they are.

	bench --site <site> execute water_supply_om.lab_v1.seed_lab_parameters
	"""
	with open(os.path.join(os.path.dirname(__file__), "data", "lab_parameters.json"), encoding="utf-8") as f:
		rows = json.load(f)
	added = 0
	for r in rows:
		if not frappe.db.exists(PARAM, r["parameter_name"]):
			frappe.get_doc(dict(r, doctype=PARAM)).insert(ignore_permissions=True)
			added += 1
	frappe.db.commit()
	return added
