"""Pump running log, version 11: the Intake pump house and the WTP pump house each have their own role
(user, 12-12-2026: "intake or wtp dono ke alag pump wale alag role bna do").

Everything of pump_v10. Each door that names a pump station now asks wom_pump_roles whether this user
was given that pump house, and the station list is cut down to the ones he was given, so the page
never offers him a pump house he cannot save to.

Who is held back and who is not is wom_pump_roles' business, in one place, shared with the phone app
(mobile_v6). In short: a man holding "WOM Intake Pump Operator" gets the intake pumps alone, a man
holding "WOM WTP Pump Operator" the WTP pumps alone, and a man holding neither keeps both, exactly as
before. A manager is never held back.

Deleting is untouched: it stays with a System Manager (pump_v9), who is never held back anyway.

A new module, so it goes live without a restart; pump_v10 and everything below it are left exactly as
they were.
"""

import frappe

from water_supply_om import service_v11  # noqa: F401  (puts the live permission check in place)
from water_supply_om import wom_pump_roles
from water_supply_om.pump_v10 import *  # noqa: F401,F403  (whitelisted in pump_v1 … pump_v10, served from here too)
from water_supply_om.pump_v10 import RUN, can_delete, delete_entry  # noqa: F401
from water_supply_om.pump_v10 import save_entry as _save_entry_v10
from water_supply_om.pump_v10 import set_stop as _set_stop_v10
from water_supply_om.pump_v10 import stations as _stations_v10
from water_supply_om.pump_v10 import switch as _switch_v10
from water_supply_om.pump_v6 import list_entries as _list_entries_v6
from water_supply_om.pump_v6 import report_data as _report_data_v6
from water_supply_om.pump_v6 import running_now as _running_now_v6


def _station_of(data):
	x = frappe.parse_json(data) or {}
	return x.get("station")


def _station_of_entry(name):
	return frappe.db.get_value(RUN, name, "station") if name else None


@frappe.whitelist()
def stations():
	"""The active pump stations this user was given, with everything pump_v10 sends about them."""
	o = _stations_v10()
	if o.get("ready"):
		o["stations"] = wom_pump_roles.keep(o.get("stations"))
		o["my_sites"] = sorted(wom_pump_roles.my_sites() or wom_pump_roles.sites())
	return o


# ---------------------------------------------------------------- writing
@frappe.whitelist(methods=["POST"])
def save_entry(data):
	wom_pump_roles.guard_station(_station_of(data))
	return _save_entry_v10(data)


@frappe.whitelist(methods=["POST"])
def switch(data):
	wom_pump_roles.guard_station(_station_of(data))
	return _switch_v10(data)


@frappe.whitelist(methods=["POST"])
def set_stop(name, stop_time):
	wom_pump_roles.guard_station(_station_of_entry(name))
	return _set_stop_v10(name, stop_time)


# ---------------------------------------------------------------- reading
@frappe.whitelist()
def list_entries(station, from_date, to_date):
	wom_pump_roles.guard_station(station)
	return _list_entries_v6(station, from_date, to_date)


@frappe.whitelist()
def report_data(station, from_date, to_date):
	wom_pump_roles.guard_station(station)
	return _report_data_v6(station, from_date, to_date)


@frappe.whitelist()
def running_now(station, date=None, time=None):
	wom_pump_roles.guard_station(station)
	return _running_now_v6(station, date, time)
