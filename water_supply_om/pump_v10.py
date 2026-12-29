"""Pump running log, version 10: saving or changing an entry for an earlier day follows WOM Settings
"Back-dated entry allowed (days)" instead of the manager role (user, 10-12-2026: "koi bhi module me
backdate koi bhi lga skta h"). The rest of the app has read that setting since mobile_v5; the pump log
was the last place still asking for a manager.

Three doors are widened, and only for a day the setting allows:
  - save_entry (pump_v1)  - a new entry for an earlier day
  - switch     (pump_v6)  - the running pumps change from this time on
  - set_stop   (pump_v6)  - the stop time of an entry older than yesterday
A day that has not come yet is still refused, by the same checks as before. Deleting is untouched:
it stays with a System Manager (pump_v9).

The day check sits inside those functions, in their own module's globals, so _can_manage is widened
there for that one call and put straight back - the same way lab_v5 does it. A new module, so it goes
live without a restart; pump_v9 and everything below it are left exactly as they were.
"""

import contextlib

import frappe
from frappe.utils import add_days, getdate, nowdate

from water_supply_om import mobile_v5, pump_v1, pump_v6
from water_supply_om import service_v11  # noqa: F401  (puts the live permission check in place)
from water_supply_om.pump_v9 import *  # noqa: F401,F403  (whitelisted in pump_v1 … pump_v9, served from here too)
from water_supply_om.pump_v9 import RUN, can_delete, delete_entry, stations  # noqa: F401
from water_supply_om.pump_v6 import set_stop as _set_stop_v6
from water_supply_om.pump_v6 import switch as _switch_v6
from water_supply_om.pump_v1 import save_entry as _save_entry_v1


def _allowed(d):
	"""That day is inside the window the settings allow. Today and later are left to the checks below."""
	t = getdate(nowdate())
	return bool(d) and add_days(t, -mobile_v5.window()) <= d < t


@contextlib.contextmanager
def _open(d):
	"""Let an allowed earlier day through the manager check, for this one call."""
	if not _allowed(d):
		yield
		return
	was1, was6 = pump_v1._can_manage, pump_v6._can_manage
	pump_v1._can_manage = pump_v6._can_manage = lambda: True
	try:
		yield
	finally:
		pump_v1._can_manage, pump_v6._can_manage = was1, was6


def _date_of(data):
	x = frappe.parse_json(data) or {}
	return getdate(x.get("date")) if x.get("date") else None


@frappe.whitelist(methods=["POST"])
def save_entry(data):
	with _open(_date_of(data)):
		return _save_entry_v1(data)


@frappe.whitelist(methods=["POST"])
def switch(data):
	with _open(_date_of(data)):
		return _switch_v6(data)


@frappe.whitelist(methods=["POST"])
def set_stop(name, stop_time):
	d = frappe.db.get_value(RUN, name, "entry_date")
	with _open(getdate(d) if d else None):
		return _set_stop_v6(name, stop_time)
