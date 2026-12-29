"""One water quality test a day: the one somebody typed himself wins.

lab_v8 already stops a saved Lab Report from making a second Water Quality test on a day that
already holds one of its own.  The other order was still open: when the Lab Report is saved
FIRST it makes the day's test (tagged "Lab report <name>"), and filling the Water Quality page
AFTERWARDS left the day with two rows - one with a time, one without
(user, 15-12-2026: "is abhi bhi jo lab h iska aa rha h 14/12/2026 ka 2 time q";
14-12 was exactly this: LAB-2026-00069 saved 14:05, the typed test 14:10).

drop_lab_twin(day) removes the lab-made copy of a day that now also holds a typed test.  It is
called after every hand-typed save - from the desk page (service_v14.sync) and from the phone
(mobile_v7.save_wq).  The Lab Report itself is never touched: it keeps its own readings and
reopening it still offers them back (lab_v9).

A day whose ONLY record came from the lab is left alone - that is the whole of April and May,
where nobody typed a test at all.  Nothing is hard-coded here: the lab's own tag (lab_v2.MARK)
is what tells the two apart.
"""

import frappe

from water_supply_om.lab_v2 import MARK, WQT


def _split(day):
	"""(names made by a lab report, names somebody typed) for one day."""
	lab, own = [], []
	for r in frappe.get_all(WQT, filters={"test_date": day}, fields=["name", "remarks"]):
		(lab if str(r.remarks or "").startswith(MARK) else own).append(r.name)
	return lab, own


def drop_lab_twin(day):
	"""Remove this day's lab-made test, but only when the day also holds a typed one.

	Returns the names removed.  Never raises: a water quality save must not fail because the
	tidy-up could not be done.
	"""
	if not day:
		return []
	try:
		lab, own = _split(day)
		if not lab or not own:
			return []
		gone = []
		for name in lab:
			frappe.delete_doc(WQT, name, ignore_permissions=True)
			gone.append(name)
		return gone
	except Exception:
		frappe.log_error(frappe.get_traceback(), "wq_dedupe.drop_lab_twin")
		return []


def after_saving(days):
	"""drop_lab_twin for each day touched by one save."""
	gone = []
	for d in {d for d in (days or []) if d}:
		gone += drop_lab_twin(d)
	return gone


def pairs():
	"""Every day that currently holds both kinds - what a clean-up would remove."""
	seen, out = {}, []
	for r in frappe.get_all(WQT, fields=["name", "test_date", "remarks"], order_by="test_date asc"):
		seen.setdefault(r.test_date, []).append(r)
	for day, rows in seen.items():
		lab = [r.name for r in rows if str(r.remarks or "").startswith(MARK)]
		own = [r.name for r in rows if not str(r.remarks or "").startswith(MARK)]
		if lab and own:
			out.append({"day": str(day), "lab": lab, "own": own})
	return sorted(out, key=lambda x: x["day"])
