"""Pump running log, version 13: a manager can correct an entry that is already saved.

Until now a saved entry could only be stopped (set_stop) or deleted. When the time or a reading went
in wrong - and it did: a phone picker left on PM turned an 11:37 entry into 23:00 - the only cure was
to delete the row and type it again, which loses who recorded it and when. The user asked for the
plain thing instead (user, 29-12-2026): "edit ka bhi de do ki role Water Supply OM Manager edit or
delete both".

update_entry() is that door, and only a Water Supply O&M manager may open it. It changes the start
time, the stop time, the four readings and the remarks of one entry. It does NOT change the date, the
pump house, or which pumps were running: those decide the whole run chain and the kW ceiling, so a
wrong one of those is still a delete-and-type-again. The man who first recorded the entry stays named
on it; the Entry History page records the change against whoever made it.

Everything the time and the readings already had to satisfy, they still satisfy: a real HH:MM, a stop
that is not the start, no negative reading, PF above 0 and at most 1, and the pump house never over
its kW ceiling at any moment of the new span (this entry itself left out of that sum, as set_stop
does). An empty reading box means "not entered" and is stored as such, so clearing a wrong figure is
possible without inventing another one.

Everything else is pump_v12's. A new module, so it goes live without a restart, and pump_v12 and
everything below it are left exactly as they were.
"""

import re

import frappe
from frappe import _
from frappe.utils import flt

from water_supply_om import wom_pump_roles
from water_supply_om.pump_v12 import *  # noqa: F401,F403  (whitelisted in pump_v1 … pump_v12, served from here too)
from water_supply_om.pump_v1 import NOT_ENTERED
from water_supply_om.pump_v4 import RUN, TIME, _guard, _has_stop, _station
from water_supply_om.pump_v6 import _check_kw, _hm, _hours, _nums, _row, _set, _span
from water_supply_om.service_v6 import _can_manage


def _time(v, what):
	"""A time box's value as HH:MM, or a plain refusal naming the box it came from."""
	t = str(v or "").strip()
	if not re.fullmatch(TIME, t):
		frappe.throw(_("Enter a valid {0}.").format(what))
	return _hm(t)


def _reading(x, k, label):
	"""One reading box: empty means not entered, so a wrong figure can simply be cleared."""
	v = x.get(k)
	if v in (None, ""):
		return NOT_ENTERED
	v = flt(v)
	if v < 0:
		frappe.throw(_("{0} cannot be negative.").format(label))
	if k == "pf" and not 0 < v <= 1:
		frappe.throw(_("PF must be more than 0 and at most 1."))
	return v


@frappe.whitelist(methods=["POST"])
def update_entry(name, data):
	"""A manager corrects a saved entry: its start time, stop time, readings and remarks."""
	_guard()
	if not _can_manage():
		frappe.throw(_("Only a Water Supply O&M manager can change a saved entry."), frappe.PermissionError)

	x = frappe.parse_json(data) or {}
	doc = frappe.get_doc(RUN, name)
	wom_pump_roles.guard_station(doc.station)
	labels = frappe.get_meta(RUN)

	start = _time(x.get("entry_time"), labels.get_label("entry_time") or "time")
	stop = None
	if _has_stop() and str(x.get("stop_time") or "").strip():
		stop = _time(x.get("stop_time"), labels.get_label("stop_time") or "stop time")
		if stop == start:
			frappe.throw(_("The stop time is the same as the start time."))

	nums = {k: _reading(x, k, labels.get_label(k) or k) for k in _nums()}

	# the pump house must not be over its kW ceiling at any moment of the new span; this entry's own
	# kW is the one being placed, so it is left out of the sum it is compared against
	s, e = _span(doc.entry_date, start, stop)
	_check_kw(_station(doc.station), flt(doc.running_kw), s, e, skip=doc.name)

	was = {"entry_time": _hm(doc.entry_time), "stop_time": _hm(doc.stop_time) if _set(doc.stop_time) else None}
	doc.entry_time = start
	doc.stop_time = stop
	doc.remarks = str(x.get("remarks") or "").strip()[:500]
	for k, v in nums.items():
		doc.set(k, v)
	doc.save()
	# a save fills an empty Time column with the clock; an entry still running must keep its Stop empty
	doc.db_set("stop_time", stop, update_modified=False)

	changed = [k for k in ("entry_time", "stop_time") if was[k] != (start if k == "entry_time" else stop)]
	return dict(_row(frappe.get_doc(RUN, name)), changed=changed,
		hours=_hours(doc.entry_date, start, stop) if stop else None)
