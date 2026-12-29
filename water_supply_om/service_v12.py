"""Water Supply O&M page service, version 12: every row the page lists carries its record id.

Everything of service_v11. The one change is that bootstrap() puts the record's own name on the three
row sets that were sent without it - intake readings, WTP entries and flow meter readings - so the
page can offer Delete on those lists too (user, 05-12-2026: "i want every page delete button").
Water quality, pressure checks, power readings, power bills, stock entries and complaints already
carried theirs.

Nothing is written here and no row is dropped; the key is simply added, so an older page reading this
same payload is unaffected. A new module, so it goes live without a restart.
"""

import frappe

from water_supply_om.service_v11 import *  # noqa: F401,F403  (whitelisted in service_v6 … service_v11, served from here too)
from water_supply_om.service_v11 import (  # noqa: F401
	NOT_ENTERED,
	_can_manage,
	_guard,
	_village_ids,
	sync,
)
from water_supply_om.service_v11 import bootstrap as _bootstrap_v11


def _d(v):
	return str(v) if v else ""


def _name_raw(rows):
	"""WOM Intake Reading is one record per day per meter."""
	if not rows:
		return
	by = {}
	for r in frappe.get_all("WOM Intake Reading", fields=["name", "reading_date", "meter"], limit_page_length=0):
		by[(_d(r.reading_date), r.meter)] = r.name
	for e in rows:
		n = by.get((e.get("date"), e.get("meter")))
		if n:
			e["name"] = n


def _name_wtp(rows):
	"""WOM WTP Entry is one record per day."""
	if not rows:
		return
	by = {_d(r.entry_date): r.name for r in frappe.get_all("WOM WTP Entry", fields=["name", "entry_date"], limit_page_length=0)}
	for e in rows:
		n = by.get(e.get("date"))
		if n:
			e["name"] = n


def _name_flow(flow):
	"""db.flow is {date: {meter: reading}} - a WOM Flow Reading is one record per day per meter."""
	if not flow:
		return
	for r in frappe.get_all("WOM Flow Reading", fields=["name", "reading_date", "meter"], limit_page_length=0):
		day = flow.get(_d(r.reading_date))
		if day and r.meter in day:
			day[r.meter]["nm"] = r.name


@frappe.whitelist()
def bootstrap():
	o = _bootstrap_v11()
	db = (o or {}).get("db") or {}
	_name_raw(db.get("raw"))
	_name_wtp(db.get("wtp"))
	_name_flow(db.get("flow"))
	return o
