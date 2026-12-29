"""WTP lab report, version 9: the day's Water Quality reading is offered in the lab form (user,
15-12-2026: "Lab Report kholte hi us din ki Water Quality se pH, Turbidity aur Chlorine ... pehle se
bhar jaye, lab wala chahe to badal sake").

The lab man was typing the same three readings twice - once on the Water Quality page and again in the
Analysis Report. Since lab_v8 the report no longer copies itself into Water Quality when the day already
has its own test; this closes the other half, the other way round:

    get_report(day) now also sends `wq` - what that day's own Water Quality test holds, as the lab
    form's own characteristics and sample points.

It is an offer, not a value: nothing is saved here, and the form puts it only in a box that is empty.
Anything already in the saved report stays as it is, and the lab man may type over the offer freely -
what he leaves in the box is what gets saved.

Which readings travel is not written down here either. lab_v2._wq_map() already pairs a lab
characteristic with a Water Quality field whenever the field's label words are all in the
characteristic's name, and lab_v2.SIDE says which sample point is which side of the plant:

    pH                 raw -> raw_ph           treated -> clear_ph
    Turbidity          raw -> raw_turbidity    treated -> clear_turbidity
    Residual Chlorine  raw -> raw_chlorine     treated -> clear_chlorine

So a characteristic renamed, or a field added to Water Quality, is carried across on its own.

Only a test the lab man typed himself is offered. A test a lab report made (lab_v2 marks those in their
remarks) is not, because it came out of a lab report in the first place. Where a day holds more than one
of his own, the latest of the day is taken. -1 means "not entered" and is left out, so an empty box
stays empty.

A new module, so it goes live without a restart; lab_v8 and everything below it are left as they were.
"""

import frappe
from frappe.utils import flt, getdate

from water_supply_om import lab_v2
from water_supply_om import service_v11  # noqa: F401  (puts the live permission check in place)
from water_supply_om.lab_v8 import *  # noqa: F401,F403  (whitelisted in lab_v1 … lab_v8, served from here too)
from water_supply_om.lab_v8 import (  # noqa: F401
	REPORT,
	_guard,
	download,
	download_range,
	list_reports,
	meta,
	reports_full,
	save_report,
)
from water_supply_om.lab_v8 import get_report as _get_report_v8

WQT = lab_v2.WQT
MARK = lab_v2.MARK


def _txt(v):
	"""A Water Quality reading as the lab form writes it: -1 (not entered) -> "", 8.540 -> "8.54", 0.0 -> "0"."""
	if v is None or str(v).strip() == "":
		return ""
	f = flt(v)
	if f < 0:  # NOT_ENTERED
		return ""
	return ("%f" % f).rstrip("0").rstrip(".") or "0"


def _own_test(day):
	"""That day's latest Water Quality test that no lab report made, or None."""
	rows = [
		r for r in frappe.get_all(WQT, filters={"test_date": day}, fields=["name", "remarks"],
			order_by="test_time asc, creation asc")
		if not str(r.remarks or "").startswith(MARK)
	]
	return frappe.get_doc(WQT, rows[-1].name) if rows else None


def _offer(day):
	"""{characteristic: {sample point: reading}} from that day's own Water Quality test."""
	w = _own_test(day)
	if not w:
		return {}
	out = {}
	for pname, key in lab_v2._wq_map().items():
		cell = {}
		for sample, side in lab_v2.SIDE.items():
			s = _txt(w.get(side + key))
			if s:
				cell[sample] = s
		if cell:
			out[pname] = cell
	return out


@frappe.whitelist()
def get_report(report_date):
	o = _get_report_v8(report_date) or {}   # _guard() runs in there, before anything is read
	o["wq"] = _offer(getdate(report_date))
	return o
