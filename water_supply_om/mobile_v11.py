"""Phone service, version 11: an Intake Water entry carries its meter photo into the Entries list.

history() already gives the list its rows; this adds nothing but the photo of each Intake row, so the
list on the phone can show the picture the way the desk's Recent readings do.  The rows are read a
second time with the same filter and the same order, and the photos are used only when every row of
the two reads is the same entry -- a photo on the wrong reading would be worse than no photo at all.

Everything of mobile_v10 is served from here too.  A new module, so it goes live without a restart.
"""

import frappe
from frappe.utils import getdate

from water_supply_om import mobile_v2, mobile_v6
from water_supply_om.mobile_v10 import *  # noqa


@frappe.whitelist()
def history(kind, from_date, to_date):
	out = mobile_v6.history(kind, from_date, to_date)
	if kind != "intake" or not isinstance(out, dict) or not out.get("rows"):
		return out
	a, z = getdate(from_date), getdate(to_date)
	if a > z:
		a, z = z, a
	lab = mobile_v2._labels()
	again = frappe.get_all(
		mobile_v2.MODULES["intake"],
		filters={"reading_date": mobile_v2._between(a, z)},
		order_by="reading_date desc, reading_time desc, creation desc",
		fields=["reading_date", "meter", "photo"],
	)
	pairs = list(zip(out["rows"], again))
	same = len(pairs) == len(out["rows"]) and all(
		row.get("date") == mobile_v2._d(r.reading_date)
		and row.get("meter") == (lab.get(r.meter) or r.meter or "")
		for row, r in pairs
	)
	if not same:
		return out
	for row, r in pairs:
		row["photo"] = r.photo or ""
	return out
