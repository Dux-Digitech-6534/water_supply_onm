import json
import os

import frappe

ROLES = ("Water Supply OM User", "Water Supply OM Manager",
	# roles for the mobile app (each gets its DocTypes in the DocType permissions): Plant = Intake + WTP + Water Quality +
	# Pump Running; Complaint; Power (user, 02-12-2026)
	"WOM Plant Operator", "WOM Complaint Operator", "WOM Power Operator")


def before_install():
	ensure_roles()


def after_install():
	ensure_roles()
	seed_masters()
	from water_supply_om.lab_v1 import seed_lab_parameters

	seed_lab_parameters()


def ensure_roles():
	for role in ROLES:
		if not frappe.db.exists("Role", role):
			frappe.get_doc({"doctype": "Role", "role_name": role, "desk_access": 1}).insert(ignore_permissions=True)


def _masters():
	with open(os.path.join(os.path.dirname(__file__), "data", "masters.json"), encoding="utf-8") as f:
		return json.load(f)


def _insert(doctype, name_filters, values):
	if frappe.db.exists(doctype, name_filters):
		return 0
	frappe.get_doc(dict(values, doctype=doctype)).insert(ignore_permissions=True)
	return 1


def seed_masters():
	"""Settings, power meters, zones, villages, flow meters, the flow chain and chemicals from the FM Mapping sheet.

	Records that already exist are left as they are and only empty settings are filled, so this can be run again safely:
	bench --site <site> execute water_supply_om.install.seed_masters
	"""
	d = _masters()
	settings = frappe.get_single("WOM Settings")
	missing = {k: v for k, v in d["settings"].items() if not settings.get(k)}
	if missing:
		settings.update(missing)
		settings.save(ignore_permissions=True)
	added = {"settings": len(missing)}
	added["power_meters"] = sum(_insert("WOM Power Meter", p["meter_name"], p) for p in d.get("power_meters", []))
	added["zones"] = sum(_insert("WOM Zone", {"zone_no": z["zone_no"]}, z) for z in d["zones"])
	added["villages"] = sum(_insert("WOM Village", v["village_name"], v) for v in d["villages"])
	added["meters"] = sum(_insert("WOM Flow Meter", m["meter_key"], m) for m in d["meters"])
	added["nodes"] = sum(_insert("WOM Flow Chain Node", n["node_id"], n) for n in d["nodes"])
	added["chemicals"] = sum(_insert("WOM Chemical", c["chemical_name"], c) for c in d["chemicals"])
	frappe.db.commit()
	return added
