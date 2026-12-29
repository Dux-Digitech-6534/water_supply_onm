"""Phone service, version 10: the entry screens open at the time the office sets.

WOM Settings -> "Time the entry screens open with (HH:MM)" (default_entry_time) now reaches the
phone as boot()["def_time"], so the Intake Water and Water Quality time boxes open at that time --
11:00 as it stands -- exactly as the desk page does.  Anything that is not a plain H:MM goes to
the phone as "" and the phone falls back to the clock, which is what both screens did before.

(user, 25-12-2026: "isme time by default 11:00 am kr do ... wtp qyality, intake water".)

Everything of mobile_v9 is served from here too.  A new module, so it goes live without a restart.
"""

import re

import frappe

from water_supply_om.mobile_v9 import *  # noqa: F401,F403  (whitelisted down the chain, served from here too)
from water_supply_om.mobile_v9 import boot as _boot_v9

SETTINGS = "WOM Settings"
FIELD = "default_entry_time"
HM = re.compile(r"^([01]?[0-9]|2[0-3]):[0-5][0-9]$")


def default_hm():
	"""The time the entry screens open with, as HH:MM -- or "" when nothing sensible is set."""
	try:
		v = str(frappe.db.get_single_value(SETTINGS, FIELD) or "").strip()
	except Exception:
		return ""
	if not HM.match(v):
		return ""
	h, m = v.split(":")
	return "%02d:%s" % (int(h), m)


@frappe.whitelist()
def boot(date=None):
	out = _boot_v9(date)
	if isinstance(out, dict):
		out["def_time"] = default_hm()
	return out
