"""Pump running log, version 4: like pump_v3, but the Stop time may be later than now (the operator can enter when the
pump will stop). A Stop time not after the Start time is the next day. A new module, so it goes live without a restart.
"""

import re

import frappe
from frappe import _
from frappe.utils import add_days, flt, getdate, today

from water_supply_om.pump_v3 import (  # noqa: F401  (whitelisted in pump_v1 … pump_v3, served from here too)
	NUMS,
	RUN,
	STATION,
	TIME,
	_can_manage,
	_check_kw,
	_guard,
	_has_stop,
	_hm,
	_hours,
	_span,
	_station,
	delete_entry,
	list_entries,
	report_data,
	save_entry,
	seed_lab_header,
	seed_pump_stations,
	seed_tod_slots,
	stations,
)


@frappe.whitelist(methods=["POST"])
def set_stop(name, stop_time):
	"""Set (or change) the Stop time of an entry — the day of the entry or the day after, or a manager for older ones."""
	_guard()
	if not _has_stop():
		frappe.throw(_("Stop time is not set up yet."))
	doc = frappe.get_doc(RUN, name)
	stop = str(stop_time or "").strip()
	if not re.fullmatch(TIME, stop):
		frappe.throw(_("Enter a valid stop time."))
	if _hm(stop) == _hm(doc.entry_time):
		frappe.throw(_("The stop time is the same as the start time."))
	if getdate(doc.entry_date) < getdate(add_days(today(), -1)) and not _can_manage():
		frappe.throw(_("Only a Water Supply O&M manager can change an older entry."), frappe.PermissionError)
	s, e = _span(doc.entry_date, doc.entry_time, stop)
	_check_kw(_station(doc.station), flt(doc.running_kw), s, e, skip=doc.name)
	doc.stop_time = stop
	doc.save()
	return {"name": doc.name, "hours": _hours(doc.entry_date, doc.entry_time, stop)}
