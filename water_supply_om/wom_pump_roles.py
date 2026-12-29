"""Which pump house a man may work on: the Intake one, the WTP one, or both.

Until now one role - "WOM Pump Operator" - opened both pump houses, so the man who runs the intake
pumps could also start and stop the WTP pumps, and the other way round (user, 12-12-2026: "intake or
wtp dono ke alag pump wale alag role bna do").

There is now one role per site, and its name is made from the site written in the WOM Pump Station
master, not from anything typed here:

    site "Intake"  ->  role "WOM Intake Pump Operator"
    site "WTP"     ->  role "WOM WTP Pump Operator"

So a third pump house added to the master tomorrow brings its own role with it, with no change to any
file - ensure_roles() makes it.

The rule, in one line: a site role, when a man holds one, is the only pump house he gets.

  - A System Manager, a Water Supply O&M manager or a Water Supply OM User is never held back. He runs
    the whole scheme and sees both pump houses whatever else he holds.
  - Anyone else who holds one or more site roles is given those sites alone.
  - Anyone who holds none of them works exactly as he did before this was written - both pump houses -
    so none of the nine men already on the site loses anything until the office gives him a site role.

Nothing here writes. It only answers "may he?", and the places that act on the answer are pump_v11
(the desk page) and mobile_v6 (the phone app).
"""

import frappe
from frappe import _

STATION = "WOM Pump Station"

# the whole scheme is theirs; a site role never narrows them
FULL_ROLES = ("System Manager", "Water Supply OM Manager", "Water Supply OM User")


def site_role(site):
	"""The role name that belongs to a site, e.g. "Intake" -> "WOM Intake Pump Operator"."""
	s = str(site or "").strip()
	return "WOM %s Pump Operator" % s if s else ""


def sites():
	"""Every site in the pump station master, in the master's own order, without repeats."""
	out = []
	for s in frappe.get_all(STATION, filters={"active": 1}, order_by="sort_order asc, name asc", pluck="site"):
		s = str(s or "").strip()
		if s and s not in out:
			out.append(s)
	return out


def site_roles():
	"""{site: role name} for every site in the master."""
	return {s: site_role(s) for s in sites()}


def my_sites():
	"""The sites this user may work on, or None when he is held to none of them.

	None is not "nothing" - it is "no limit", and it is what every user got before this was written.
	"""
	roles = set(frappe.get_roles())
	if roles & set(FULL_ROLES):
		return None
	mine = {s for s, r in site_roles().items() if r and r in roles}
	return mine or None


def allowed_site(site):
	m = my_sites()
	return m is None or str(site or "").strip() in m


def allowed_station(name):
	"""Whether this user may work on that pump station. An unknown station is left to the caller."""
	if not name:
		return True
	m = my_sites()
	if m is None:
		return True
	return str(frappe.db.get_value(STATION, name, "site") or "").strip() in m


def guard_station(name):
	"""Refuse a pump house this user was not given."""
	if not allowed_station(name):
		frappe.throw(_("The pump house {0} is not given to your user.").format(name), frappe.PermissionError)


def keep(stations):
	"""The rows of a station list this user may see; `site` is read from each row."""
	m = my_sites()
	if m is None:
		return list(stations or [])
	return [s for s in (stations or []) if str((s.get("site") if hasattr(s, "get") else "") or "").strip() in m]


def ensure_roles():
	"""Make the one role per site that does not exist yet; returns the names made.

	bench --site <site> execute water_supply_om.wom_pump_roles.ensure_roles
	"""
	made = []
	for s in sites():
		r = site_role(s)
		if r and not frappe.db.exists("Role", r):
			frappe.get_doc({"doctype": "Role", "role_name": r, "desk_access": 1}).insert(ignore_permissions=True)
			made.append(r)
	return made
