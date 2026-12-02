"""Pump running log, version 7: everything of pump_v6, with the readings in the doctype's field order
(KWH, KVAH, PF, Flow meter) for the form and the list. A new module, so it goes live without a restart.
"""

import frappe

from water_supply_om.pump_v6 import (  # noqa: F401  (whitelisted in pump_v1 … pump_v6, served from here too)
	RUN,
	delete_entry,
	list_entries,
	report_data,
	running_now,
	save_entry,
	seed_lab_header,
	seed_pump_stations,
	seed_tod_slots,
	set_stop,
	switch,
)
from water_supply_om.pump_v6 import stations as _stations_v6


@frappe.whitelist()
def stations():
	o = _stations_v6()
	if o.get("nums"):
		order = [f.fieldname for f in frappe.get_meta(RUN).fields]
		o["nums"] = sorted(o["nums"], key=lambda k: order.index(k) if k in order else len(order))
	return o
