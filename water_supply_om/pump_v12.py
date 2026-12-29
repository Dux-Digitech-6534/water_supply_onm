"""Pump running log, version 12: a fresh flow meter reading while the same pumps keep running.

Until now the only door that wrote a reading was switch(), and switch() refuses a set of pumps that
has not changed - "P1 + P3 are already running since 00:00". So on a day when nobody touched a pump
there was nowhere to put a reading at all: between 03-12 and 24-12 every one of the 22 entries holds
-1 in all four numbers (user, 25-12-2026).

save_flow() is that missing door. The pumps are not touched: the entry running now is stopped at the
time given - so its Stop time is filled in, as asked - and a new entry starts at that same time with
the very same pumps and the very same kW. Of the four numbers, the flow meter is the one being
written; KWH, KVAH and PF are carried over from the entry just closed, unless this call brings new
ones of its own, so a reading taken every hour does not ask for the electricity meter every hour.

The run itself never breaks: the new entry has no Stop time, so the page still shows "Running", and
the hours add up exactly as before because each piece is counted from its own start to its own stop.

Both pump houses work the same way - the station is simply whichever one is passed in, and
wom_pump_roles decides whether this user may write to it (user, 25-12-2026: "ye intake or wtp dono
pump ke liye same h").

Everything else is pump_v11's. A new module, so it goes live without a restart, and pump_v11 and
everything below it are left exactly as they were.
"""

import datetime
import re

import frappe
from frappe import _
from frappe.utils import flt, get_fullname, getdate, today

from water_supply_om import wom_pump_roles
from water_supply_om.pump_v11 import *  # noqa: F401,F403  (whitelisted in pump_v1 … pump_v11, served from here too)
from water_supply_om.pump_v1 import NOT_ENTERED
from water_supply_om.pump_v4 import RUN, STATION, TIME, _guard, _has_stop, _station
from water_supply_om.pump_v2 import _ready
from water_supply_om.pump_v6 import _check_kw, _close, _hm, _latest, _nums, _pumps, _row, _set, _span, _t
from water_supply_om.pump_v10 import _open


def _num(x, k, carry):
	"""The value this call brings for k, or the one the closed entry was holding."""
	v = x.get(k)
	if v in (None, ""):
		return flt(carry.get(k)) if carry.get(k) is not None else NOT_ENTERED
	if flt(v) < 0:
		frappe.throw(_("Readings cannot be negative."))
	if k == "pf" and not 0 < flt(v) <= 1:
		frappe.throw(_("PF must be more than 0 and at most 1."))
	return flt(v)


def _write(x, d):
	_guard()
	if not _ready() or not _has_stop():
		frappe.throw(_("The pump log is not set up yet."))
	if not d:
		frappe.throw(_("Date is required."))
	if d > getdate(today()):
		frappe.throw(_("An entry cannot be saved for a future date."))

	t = str(x.get("time") or "").strip()
	if not re.fullmatch(TIME, t):
		frappe.throw(_("Enter the time."))
	t = _hm(t)
	if not x.get("station") or not frappe.db.exists(STATION, x.get("station")):
		frappe.throw(_("Pick the pump station."))
	st = _station(x.get("station"))
	end = datetime.datetime.combine(d, _t(t))

	cur = _latest(st["name"], d, t + ":00", True)
	if cur and _set(cur.stop_time):
		cur = None
	if not cur:
		frappe.throw(_("No pumps are running at {0}. A reading belongs to a run.").format(_hm(t)))
	run = _pumps(cur)
	if not run:
		frappe.throw(_("No pumps are running at {0}. A reading belongs to a run.").format(_hm(t)))
	if _span(cur.entry_date, cur.entry_time, None)[0] >= end:
		frappe.throw(_("The pumps running now started at {0} — the time must be after it.").format(_hm(cur.entry_time)))

	# a save has to bring a number of its own; numbers merely carried over are not a reading
	if not [k for k in _nums() if x.get(k) not in (None, "")]:
		frappe.throw(_("Put in the flow meter reading."))
	# what the entry being closed is holding, so the untouched numbers carry straight over
	carry = {k: (flt(cur.get(k)) if flt(cur.get(k)) >= 0 else None) for k in _nums()}
	nums = {k: _num(x, k, carry) for k in _nums()}

	kw = flt(cur.running_kw)
	stopped = _close(cur, end)
	_check_kw(st, kw, end, None)
	doc = frappe.new_doc(RUN)
	doc.update(dict(entry_date=d, entry_time=t, station=st["name"], running_pumps=", ".join(run), running_kw=kw,
		remarks=str(x.get("remarks") or "").strip()[:500], recorded_by=get_fullname(), **nums))
	doc.insert()
	doc.db_set("stop_time", None, update_modified=False)  # insert fills every empty Time field with now; this entry is still running
	return {"stopped": stopped, "started": doc.name, "time": t, "running": run, "running_kw": kw,
		"carried": [k for k in _nums() if x.get(k) in (None, "") and nums[k] != NOT_ENTERED]}


@frappe.whitelist(methods=["POST"])
def save_flow(data):
	"""A new reading on a run that is not being touched: same pumps, same kW, same KWH/KVAH/PF."""
	x = frappe.parse_json(data) or {}
	wom_pump_roles.guard_station(x.get("station"))
	d = getdate(x.get("date")) if x.get("date") else None
	with _open(d):
		if d and d != getdate(today()):
			from water_supply_om import pump_v6
			if not pump_v6._can_manage():
				frappe.throw(_("Only a Water Supply O&M manager can save an entry for an earlier date."), frappe.PermissionError)
		return _write(x, d)
