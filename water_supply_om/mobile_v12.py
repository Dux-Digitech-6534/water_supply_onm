"""Phone service, version 12: one search box on Complaints, and a manager who can correct one.

* boot() says whether this user is a Water Supply O&M manager, so the phone shows the Edit button to
  him alone -- and update_complaint() refuses everybody else, so the door is shut on the server too.
* history("complaint") now carries the complainant's phone, where the complaint came from, the day it
  was made and what was written, so one box on the phone can search the same things the desk's does.
* update_complaint() corrects a complaint already saved. save_complaint() was written to register one
  and to resolve it: it drops an empty box, so a wrong phone number or a wrong village could be
  changed but never cleared. Here an empty box clears that field.

The dates are held to what the desk holds them to: nothing in the future, resolved not before the day
the contractor received it, closed not before resolved, and a complaint that is open again keeps
neither date. Everything of mobile_v11 is served from here too; a new module, so no restart.
"""

import frappe
from frappe import _
from frappe.utils import getdate, nowdate

from water_supply_om import mobile_v2
from water_supply_om.mobile_v1 import MODULES, _d, _need
from water_supply_om.mobile_v11 import *  # noqa
from water_supply_om.mobile_v11 import boot as _boot_v11
from water_supply_om.mobile_v11 import history as _history_v11
from water_supply_om.service_v6 import _can_manage

COMPLAINT = MODULES["complaint"]
STATUS = ("Open", "Assigned", "Resolved", "Closed")


@frappe.whitelist()
def boot(date=None):
	"""mobile_v11's boot, with where each open complaint came from.

	The correction sheet shows every field it is going to save. A field it cannot show is a field a
	manager never sees -- and saving would then quietly empty it. source was the only one missing.
	"""
	out = _boot_v11(date)
	rows = ((out or {}).get("complaint") or {}).get("open") or []
	if rows:
		src = dict(frappe.get_all(COMPLAINT, filters={"name": ("in", [r["id"] for r in rows])},
			fields=["name", "source"], as_list=True))
		for r in rows:
			r["src"] = src.get(r["id"]) or ""
	return out


@frappe.whitelist()
def history(kind, from_date, to_date):
	out = _history_v11(kind, from_date, to_date)
	if kind != "complaint" or not isinstance(out, dict):
		return out
	a, z = getdate(from_date), getdate(to_date)
	if a > z:
		a, z = z, a
	rows = [{
		"id": c.name, "name": c.caller_name or "", "mobile": c.mobile or "", "src": c.source or "",
		"village": c.village or "", "cat": c.category or "", "type": c.complaint_type or "",
		"status": c.status or "Open", "cdate": _d(c.complaint_date), "recv": _d(c.received_date),
		"res": _d(c.resolved_date), "closed": _d(c.closed_date), "detail": c.detail or "",
	} for c in frappe.get_all(
		COMPLAINT, filters={"received_date": mobile_v2._between(a, z)},
		order_by="received_date desc, name desc",
		fields=["name", "caller_name", "mobile", "source", "village", "category", "complaint_type",
			"status", "complaint_date", "received_date", "resolved_date", "closed_date", "detail"])]
	out["rows"] = rows[:mobile_v2.MAX_ROWS]
	out["more"] = len(rows) > mobile_v2.MAX_ROWS
	return out


def _date(v, what):
	"""A date box: empty is empty, and nothing is dated after today."""
	s = str(v or "").strip()
	if not s:
		return None
	d = getdate(s)
	if str(d) > nowdate():
		frappe.throw(_("{0} cannot be a day that has not come yet.").format(what))
	return d


@frappe.whitelist(methods=["POST"])
def update_complaint(data):
	"""A manager corrects a complaint already saved. An empty box clears that field."""
	_need("complaint")
	if not _can_manage():
		frappe.throw(_("Only a Water Supply O&M manager can correct a complaint."), frappe.PermissionError)

	x = frappe.parse_json(data) or {}
	cid = str(x.get("id") or "").strip()
	name = frappe.db.get_value(COMPLAINT, {"complaint_id": cid}, "name") if cid else None
	if not name and cid and frappe.db.exists(COMPLAINT, cid):
		name = cid
	if not name:
		frappe.throw(_("This complaint is not on the server yet."))

	village = str(x.get("village") or "").strip() or None
	if village and not frappe.db.exists("WOM Village", village):
		frappe.throw(_("Unknown village: {0}").format(village))

	status = x.get("status") if x.get("status") in STATUS else "Open"
	cdate = _date(x.get("cdate"), _("The complaint date"))
	recv = _date(x.get("recv"), _("The received date"))
	res = _date(x.get("res"), _("The resolved date"))
	closed = _date(x.get("closed"), _("The closed date"))

	if status in ("Open", "Assigned"):
		res = closed = None
	else:
		if not res:
			frappe.throw(_("Enter the resolved date."))
		if recv and res < recv:
			frappe.throw(_("It cannot be resolved before {0}, the day it reached the contractor.").format(recv.strftime("%d-%m-%Y")))
		if closed and closed < res:
			frappe.throw(_("It cannot be closed before the day it was resolved."))

	doc = frappe.get_doc(COMPLAINT, name)
	doc.source = str(x.get("src") or "").strip()[:140]
	doc.caller_name = str(x.get("name") or "").strip()[:140]
	doc.mobile = str(x.get("mobile") or "").strip()[:20]
	doc.village = village
	doc.complaint_type = str(x.get("type") or "").strip()[:10]
	doc.category = str(x.get("cat") or "").strip()[:140]
	doc.complaint_date = cdate
	doc.received_date = recv
	doc.resolved_date = res
	doc.closed_date = closed
	doc.status = status
	doc.detail = str(x.get("detail") or "").strip()[:2000]
	doc.save()
	# a field cleared must really go: save() leaves an empty Date alone on some versions
	frappe.db.set_value(COMPLAINT, name, {"resolved_date": res, "closed_date": closed,
		"village": village, "mobile": doc.mobile}, update_modified=False)
	return {"id": doc.name, "name": doc.caller_name or "", "mobile": doc.mobile or "", "src": doc.source or "",
		"village": doc.village or "", "cat": doc.category or "", "type": doc.complaint_type or "",
		"status": doc.status or "Open", "cdate": _d(doc.complaint_date), "recv": _d(doc.received_date),
		"res": _d(doc.resolved_date), "closed": _d(doc.closed_date), "detail": doc.detail or ""}
