"""Phone service, version 9: the pump screen gets what the desk page already has.

Everything of mobile_v8.  Two doors are added, both for the Pump Running screen:

  pump_reading(data)  a reading while the SAME pumps keep running - the desk page's "Save reading".
                      The work is pump_v12.save_flow; this wraps it so the offline queue may send
                      it twice without making two entries, the way every other phone save behaves.
  pump_stop(data)     the Stop time of one entry, which the desk page offers on every row of its
                      list.  pump_v12.set_stop does the work and guards the pump house; setting the
                      same time again changes nothing, so the queue may repeat it safely.

Both take the one JSON argument the phone's queue sends, so the queue needs no new shape
(user, 25-12-2026: "mob me bhi stop button dena ... or jo browser me h waise hi mob app me chahiye").
A new module, so it goes live without a restart.
"""

import frappe
from frappe import _

from water_supply_om import pump_v12
from water_supply_om.mobile_v1 import MODULES, _done, _ref
from water_supply_om.mobile_v8 import *  # noqa: F401,F403  (whitelisted down the chain, served from here too)


@frappe.whitelist(methods=["POST"])
def pump_reading(data):
	"""A new flow-meter reading on a run nobody is changing: same pumps, same kW, same kWh/KVAH/PF."""
	x = frappe.parse_json(data) or {}
	ref = _ref(x)
	done = _done(MODULES["pump"], ref)
	if done:
		return {"started": done, "stopped": [], "carried": [], "again": 1}
	out = pump_v12.save_flow(frappe.as_json(x))
	# stamped once the entry is in, so a queue that sends this again finds it instead of writing a second one
	if ref and (out or {}).get("started"):
		frappe.db.set_value(MODULES["pump"], out["started"], "client_ref", ref, update_modified=False)
	return out


@frappe.whitelist(methods=["POST"])
def pump_stop(data):
	"""The Stop time of one entry of the pump log."""
	x = frappe.parse_json(data) or {}
	name = str(x.get("name") or "").strip()
	if not name:
		frappe.throw(_("Pick the entry."))
	return pump_v12.set_stop(name, x.get("stop_time"))
