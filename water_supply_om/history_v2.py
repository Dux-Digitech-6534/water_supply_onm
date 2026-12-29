"""Who made and who changed every record - the full create-and-change trail (user, 05-12-2026).

This is Frappe's own trail, the same one a document's Activity panel shows. Every DocType of this app
has track_changes on, so Frappe writes a Version row for each change; a record's own `owner` and
`creation` give the "Created" line. Each change line names the field, the value before and the value
after.

Nothing per DocType is written here: the DocTypes are every one of the app's own module, and their
labels, fields and dates come from each one's own meta. A DocType or field added later shows up by
itself.

Who may read it: a System Manager, or a user holding history_v1.VIEW_ROLE. That role is the whole gate -
the trail is then read past the usual record permissions, because an audit that only shows a man his own
work is no audit. Hand the role out with that in mind.
"""

import json

import frappe
from frappe import _

from water_supply_om.history_v1 import SYS, VIEW_ROLE, can_view  # noqa: F401

MODULE = "Water Supply OM"
PER_DT = 1000  # most records, and most Version rows, read from one DocType
CUT = 60  # a single value is shortened to this many characters


def _guard():
	if not can_view():
		frappe.throw(_("You are not permitted to see the entry history."), frappe.PermissionError)


def doctypes():
	"""Every record-holding DocType of this app's module. key = the DocType name."""
	return sorted(frappe.get_all("DocType", filters={"module": MODULE, "istable": 0, "issingle": 0}, pluck="name"))


def _label(dt):
	return dt[4:] if dt.startswith("WOM ") else dt


def _v(x):
	if x is None or x == "":
		return "(empty)"
	s = str(x)
	return s[:CUT] + "…" if len(s) > CUT else s


def _what(m, data):
	"""The change in words, from Frappe's own Version payload."""
	out = []
	for row in data.get("changed") or []:
		f = row[0] if row else ""
		old = row[1] if len(row) > 1 else None
		new = row[2] if len(row) > 2 else None
		out.append("%s: %s → %s" % (m.get_label(f) or f, _v(old), _v(new)))
	for row in data.get("row_changed") or []:
		# [table field, row number, row name, [[field, old, new], ...]]
		tbl = m.get_label(row[0]) if row else "a table"
		for c in (row[3] if len(row) > 3 else []) or []:
			out.append("%s row %s · %s: %s → %s" % (
				tbl, row[1] if len(row) > 1 else "?", c[0], _v(c[1] if len(c) > 1 else None), _v(c[2] if len(c) > 2 else None)))
	for row in data.get("added") or []:
		out.append("a row added in %s" % (m.get_label(row[0]) if row else "a table"))
	for row in data.get("removed") or []:
		out.append("a row removed from %s" % (m.get_label(row[0]) if row else "a table"))
	return "  ·  ".join(out)


def _source(data):
	u = data.get("updater_reference") or {}
	return (u.get("label") or "").strip() if isinstance(u, dict) else ""


@frappe.whitelist()
def meta():
	"""What the page needs for its filters."""
	_guard()
	dts = doctypes()
	people = set()
	for dt in dts:
		people |= {r.owner for r in frappe.get_all(dt, fields=["owner"], group_by="owner", ignore_permissions=True) if r.owner}
	people |= {r.owner for r in frappe.get_all("Version", filters={"ref_doctype": ("in", dts)},
		fields=["owner"], group_by="owner", ignore_permissions=True) if r.owner}
	names = {u.name: (u.full_name or u.name) for u in frappe.get_all("User",
		filters={"name": ("in", list(people) or [""])}, fields=["name", "full_name"], ignore_permissions=True)}
	return {
		"kinds": [{"k": dt, "label": _label(dt)} for dt in dts],
		"people": sorted(({"id": p, "name": names.get(p, p)} for p in people), key=lambda x: x["name"].lower()),
	}


@frappe.whitelist()
def events(from_date=None, to_date=None, kind=None, user=None, action=None):
	"""Every create and every change in the window, newest first.

	from_date / to_date are the day the thing happened, not the day the entry is about.
	"""
	_guard()
	if not from_date or not to_date:
		return {"rows": [], "capped": [], "per_dt": PER_DT}
	if from_date > to_date:
		from_date, to_date = to_date, from_date
	lo, hi = from_date + " 00:00:00", to_date + " 23:59:59"
	dts = [d for d in doctypes() if not kind or d == kind]
	rows, capped = [], []

	for dt in dts:
		m = frappe.get_meta(dt)
		# -------- created
		if action in (None, "", "Created"):
			f = {"creation": ("between", [lo, hi])}
			if user:
				f["owner"] = user
			got = frappe.get_all(dt, filters=f, fields=["name", "owner", "creation"],
				order_by="creation desc", limit=PER_DT, ignore_permissions=True)
			if len(got) >= PER_DT:
				capped.append(_label(dt))
			for r in got:
				rows.append({"at": str(r.creation), "who": r.owner, "action": "Created",
					"doctype": dt, "label": _label(dt), "name": r.name, "what": "", "source": ""})
		# -------- changed
		if action in (None, "", "Changed"):
			f = {"ref_doctype": dt, "creation": ("between", [lo, hi])}
			if user:
				f["owner"] = user
			got = frappe.get_all("Version", filters=f, fields=["docname", "owner", "creation", "data"],
				order_by="creation desc", limit=PER_DT, ignore_permissions=True)
			if len(got) >= PER_DT:
				capped.append(_label(dt) + " changes")
			for r in got:
				try:
					data = json.loads(r.data or "{}")
				except Exception:
					data = {}
				what = _what(m, data)
				if not what:
					continue  # Frappe's own "created" Version row; the Created line above already says it
				rows.append({"at": str(r.creation), "who": r.owner, "action": "Changed",
					"doctype": dt, "label": _label(dt), "name": r.docname, "what": what, "source": _source(data)})

	rows.sort(key=lambda x: x["at"], reverse=True)
	who = {u.name: (u.full_name or u.name) for u in frappe.get_all("User",
		filters={"name": ("in", list({r["who"] for r in rows}) or [""])},
		fields=["name", "full_name"], ignore_permissions=True)}
	for r in rows:
		r["who_name"] = who.get(r["who"], r["who"])
	return {"rows": rows, "capped": sorted(set(capped)), "per_dt": PER_DT}
