"""Water Supply O&M mobile app, version 6: the phone shows a man the pump house he was given, and no
other (user, 12-12-2026: "intake or wtp dono ke alag pump wale alag role bna do").

Everything of mobile_v5 (and of mobile_v2 for the Entries card). Three doors learn the same rule the
desk page learns in pump_v11, from the one place both read - wom_pump_roles:

  - boot()        sends only the pump stations he was given; when that leaves none, the Pump Running
                  screen is taken off his menu instead of opening empty.
  - pump_switch() refuses a pump house he was not given.
  - history()     shows pump entries of his own pump houses alone.

Everything else of mobile_v5 is served from here untouched, so /wom/m can call this one module for
all of it. A man who holds none of the site roles keeps both pump houses, exactly as before.

A new module, so it goes live without a restart; mobile_v5, mobile_v2 and mobile_v1 are left exactly
as they were.
"""

import frappe

from water_supply_om import mobile_v2, mobile_v5, wom_pump_roles
from water_supply_om.mobile_v5 import *  # noqa: F401,F403  (whitelisted in mobile_v1 … mobile_v5, served from here too)
from water_supply_om.mobile_v5 import back_days, window  # noqa: F401


@frappe.whitelist()
def boot(date=None):
	out = mobile_v5.boot(date)
	mine = wom_pump_roles.my_sites()
	if mine is None:
		return out
	p = (out or {}).get("pump")
	if not p:
		return out
	p["stations"] = wom_pump_roles.keep(p.get("stations"))
	if not p["stations"]:
		# nothing left to show him: the screen comes off the menu rather than opening empty
		mods = (out or {}).get("modules")
		if isinstance(mods, dict) and "pump" in mods:
			mods["pump"] = False
	return out


@frappe.whitelist(methods=["POST"])
def pump_switch(data):
	x = frappe.parse_json(data) or {}
	wom_pump_roles.guard_station(x.get("station"))
	return mobile_v5.pump_switch(data)


@frappe.whitelist()
def history(kind, from_date, to_date):
	out = mobile_v2.history(kind, from_date, to_date)
	if kind != "pump":
		return out
	mine = wom_pump_roles.my_sites()
	if mine is None:
		return out
	sites = {n: str(s or "").strip() for n, s in frappe.get_all(
		wom_pump_roles.STATION, fields=["name", "site"], as_list=True)}
	out["rows"] = [r for r in (out.get("rows") or []) if sites.get(r.get("station"), "") in mine]
	return out
