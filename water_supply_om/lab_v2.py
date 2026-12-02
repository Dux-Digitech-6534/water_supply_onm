"""WTP lab "Analysis Report", version 2.

Same as lab_v1, plus:
- saving a lab report also fills that day's Water Quality test: sample A (raw water) -> raw water values,
  sample D (treated / clear water) -> clear water values, for the characteristics whose names match the
  Water Quality fields' labels (pH, turbidity, chlorine). The test is marked in its remarks with the lab
  report's name, so saving the report again updates the same test.
- reports_full(): every saved report of a period with its results, for the form-style PDF.

A new module, so it goes live without a restart.
"""

import re

import frappe
from frappe.utils import getdate

from water_supply_om import lab_v1
from water_supply_om.lab_v1 import (  # noqa: F401  (whitelisted in lab_v1, served from here too)
	PARAM,
	REPORT,
	SAMPLES,
	_guard,
	_out,
	_params,
	download,
	get_report,
	list_reports,
	meta,
)

WQT = "WOM Water Quality Test"
NOT_ENTERED = -1  # Float columns are NOT NULL: -1 = not entered (as in the service)
SIDE = {SAMPLES[0]: "raw_", SAMPLES[-1]: "clear_"}  # first sample point = raw water, last = treated / clear water
MARK = "Lab report "
SETTINGS = "WOM Settings"
HEADER_FIELD = "lab_report_header"


def _words(s):
	return set(re.findall(r"[a-z0-9]+", re.sub(r"\(.*?\)", " ", str(s or "").lower())))


def _wq_map():
	"""{lab characteristic: Water Quality key} — a raw_<key> / clear_<key> pair whose label words are all in the characteristic's name."""
	m = frappe.get_meta(WQT)
	params = _params()
	out = {}
	for f in m.fields:
		if f.fieldtype != "Float" or not f.fieldname.startswith("raw_"):
			continue
		key = f.fieldname[4:]
		core = _words(f.label)
		if not core or not m.has_field("clear_" + key):
			continue
		hits = [p.name for p in params if core <= _words(p.name)]
		if len(hits) == 1:
			out[hits[0]] = key
	return out


def _num(v):
	s = str(v or "").strip()
	return float(s) if re.fullmatch(r"\d+(\.\d+)?|\.\d+", s) else None


def _sync_wq(doc):
	"""Create / update / remove the Water Quality test of the lab report's day."""
	res = {r.parameter: r for r in doc.results}
	vals = {}
	for pname, key in _wq_map().items():
		r = res.get(pname)
		for s, pre in SIDE.items():
			vals[pre + key] = _num(r.get(s)) if r else None
	mark = MARK + doc.name
	name = frappe.db.get_value(WQT, {"test_date": doc.report_date, "remarks": mark})
	if not any(v is not None for v in vals.values()):
		if name:
			frappe.delete_doc(WQT, name, ignore_permissions=True)
		return None
	w = frappe.get_doc(WQT, name) if name else frappe.new_doc(WQT)
	w.test_date = doc.report_date
	w.recorded_by = doc.recorded_by or ""
	w.remarks = mark
	for k, v in vals.items():
		w.set(k, NOT_ENTERED if v is None else v)
	w.save(ignore_permissions=True) if name else w.insert(ignore_permissions=True)
	return w.name


@frappe.whitelist(methods=["POST"])
def save_report(data):
	out = lab_v1.save_report(data)
	out["water_quality"] = _sync_wq(frappe.get_doc(REPORT, out["name"]))
	return out


def _header():
	"""Lines printed at the top of the form: the setting if it is filled, else the project and PIU."""
	s = frappe.get_cached_doc(SETTINGS) if frappe.db.exists("DocType", SETTINGS) else None
	lines = []
	if s and frappe.get_meta(SETTINGS).has_field(HEADER_FIELD):
		lines = [x.strip() for x in str(s.get(HEADER_FIELD) or "").splitlines() if x.strip()]
	if not lines and s:
		lines = [x for x in (s.get("project_name"), " · ".join(y for y in (s.get("piu"), s.get("block")) if y)) if x]
	return lines


@frappe.whitelist()
def reports_full(from_date, to_date=None):
	"""Every saved report from from_date to to_date (same day when to_date is empty), oldest first, with the characteristics."""
	_guard()
	a, z = getdate(from_date), getdate(to_date or from_date)
	if z < a:
		a, z = z, a
	names = frappe.get_all(REPORT, filters={"report_date": ("between", [a, z])}, order_by="report_date asc", pluck="name", limit_page_length=0)
	docs = [_out(frappe.get_doc(REPORT, n)) for n in names]
	ps = _params()
	used = {p for d in docs for p in d["results"]}
	missing = used - {p.name for p in ps}
	if missing:  # switched off in the master since, but saved in these reports
		ps = sorted(ps + _params(missing), key=lambda p: (p.section_no or 0, p.sort_order or 0, p.name))
	return {"params": ps, "docs": docs, "header": _header()}


def sync_all_wq(from_date=None, to_date=None):
	"""Fill the Water Quality tests from the lab reports already saved (once, after this module went live).

	bench --site <site> execute water_supply_om.lab_v2.sync_all_wq
	"""
	filters = {}
	if from_date and to_date:
		filters["report_date"] = ("between", [getdate(from_date), getdate(to_date)])
	n = 0
	for name in frappe.get_all(REPORT, filters=filters, pluck="name", limit_page_length=0):
		if _sync_wq(frappe.get_doc(REPORT, name)):
			n += 1
	frappe.db.commit()
	return n
