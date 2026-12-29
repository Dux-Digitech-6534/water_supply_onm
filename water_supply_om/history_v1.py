"""Who made which entry (user, 05-12-2026).

One list across every entry the app writes, built from each record's own `owner` - the user Frappe
itself stamps on the record, which no one can type in - plus `modified_by` when the record was changed
afterwards.

Nothing about a DocType is written here: the DocTypes come from the app's own module map
(`mobile_v1.MODULES` plus the lab report), the day comes from the first Date field each one has, and the
few words describing a record come from the fields that DocType marks "in list view" - the same ones
Frappe's own list shows. A field added or renamed later follows by itself.

Who may open it: a System Manager, or a user holding the role in VIEW_ROLE.
"""

import frappe
from frappe import _

from water_supply_om import lab_v3, mobile_v1

VIEW_ROLE = "WOM Entry History"
SYS = "System Manager"
PER_KIND = 1000  # most records read from one DocType; the page says so when it is reached

SKIP_TYPES = {"Table", "Table MultiSelect", "Section Break", "Column Break", "Tab Break", "HTML",
	"Attach", "Attach Image", "Signature", "Text Editor", "Code", "Password", "Button"}


def kinds():
	"""The entry DocTypes, from the app's own map. key -> DocType."""
	out = dict(mobile_v1.MODULES)
	out["lab"] = lab_v3.REPORT
	return {k: dt for k, dt in out.items() if frappe.db.exists("DocType", dt)}


def _date_field(meta):
	for f in meta.fields:
		if f.fieldtype == "Date":
			return f.fieldname
	return None


def _list_fields(meta):
	"""What that DocType shows in its own list view - at most three, so a row stays readable."""
	out = [f for f in meta.fields if f.in_list_view and f.fieldtype not in SKIP_TYPES]
	return out[:3]


def _label(dt):
	"""\"WOM Intake Reading\" reads as \"Intake Reading\" in the list."""
	return dt[4:] if dt.startswith("WOM ") else dt


def can_view():
	return bool({SYS, VIEW_ROLE} & set(frappe.get_roles()))


def _guard():
	if not can_view():
		frappe.throw(_("You are not permitted to see the entry history."), frappe.PermissionError)


@frappe.whitelist()
def meta():
	"""What the page needs to draw its filters: the kinds, and everyone who has made an entry."""
	_guard()
	ks = kinds()
	people = set()
	for dt in ks.values():
		people |= {r.owner for r in frappe.get_all(dt, fields=["owner"], group_by="owner") if r.owner}
	names = {u.name: (u.full_name or u.name) for u in frappe.get_all("User",
		filters={"name": ("in", list(people) or [""])}, fields=["name", "full_name"])}
	return {
		"kinds": [{"k": k, "label": _label(dt)} for k, dt in sorted(ks.items(), key=lambda x: _label(x[1]))],
		"people": sorted(({"id": p, "name": names.get(p, p)} for p in people), key=lambda x: x["name"].lower()),
		"can_view": True,
	}


@frappe.whitelist()
def entries(from_date=None, to_date=None, kind=None, user=None):
	"""Every entry in the window, newest first. Read with the caller's own permissions."""
	_guard()
	rows, capped = [], []
	for k, dt in kinds().items():
		if kind and k != kind:
			continue
		m = frappe.get_meta(dt)
		df, lf = _date_field(m), _list_fields(m)
		filters = {}
		if df and from_date and to_date:
			filters[df] = ("between", [from_date, to_date])
		if user:
			filters["owner"] = user
		fields = ["name", "owner", "modified_by", "creation", "modified"]
		fields += [f.fieldname for f in lf if f.fieldname not in fields]
		if df and df not in fields:
			fields.append(df)
		try:
			got = frappe.get_all(dt, filters=filters, fields=fields, order_by="creation desc", limit=PER_KIND)
		except frappe.PermissionError:
			continue  # this user may not read that DocType at all
		if len(got) >= PER_KIND:
			capped.append(_label(dt))
		for r in got:
			what = "  ·  ".join(
				"%s: %s" % (m.get_label(f.fieldname), r.get(f.fieldname))
				for f in lf if r.get(f.fieldname) not in (None, "")
			)
			rows.append({
				"kind": k, "label": _label(dt), "doctype": dt, "name": r.name,
				"date": str(r.get(df) or "") if df else "",
				"what": what, "owner": r.owner, "at": str(r.creation or ""),
				"changed_by": r.modified_by if r.modified_by and r.modified_by != r.owner else "",
				"changed_at": str(r.modified or ""),
			})
	rows.sort(key=lambda x: x["at"], reverse=True)
	who = {u.name: (u.full_name or u.name) for u in frappe.get_all("User",
		filters={"name": ("in", list({r["owner"] for r in rows} | {r["changed_by"] for r in rows if r["changed_by"]}) or [""])},
		fields=["name", "full_name"])}
	for r in rows:
		r["owner_name"] = who.get(r["owner"], r["owner"])
		r["changed_name"] = who.get(r["changed_by"], r["changed_by"])
	return {"rows": rows, "capped": capped, "per_kind": PER_KIND}
