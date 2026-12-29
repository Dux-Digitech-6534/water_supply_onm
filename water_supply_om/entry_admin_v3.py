"""Correcting an entry, wherever the app lists one (user, 29-12-2026).

pump_v13 gave the manager an Edit button on a pump entry, and the user asked for the same on every
other list: "hum sare module me edit button de do bus manager ko right h abhi". So one window serves
them all, and only a Water Supply O&M manager ever opens it.

The boxes are not written out here. They are read off the DocType itself, so a field the office adds
later turns up in the window by itself, and one that is hidden or filled by the app never does. Child
tables are left out - a WTP day's chemical rows, a pressure visit's houses - because those belong to
the screen they were typed on; the window says so.

Which records may be corrected is an allow-list, because it is a permission boundary and a
permission boundary should be read, not guessed: the app's own entry map (mobile_v1.MODULES) plus the
lab report. The masters are not in it, and neither are WOM Power Bill and WOM Chemical Stock Entry,
which already have a form of their own.

Two things are guarded that a plain field-by-field save would get wrong:
  - the field a DocType is named after is never offered, because changing it would leave the record
    named after the old value;
  - a Time column that is left empty is cleared after the save, because Frappe's save stamps an empty
    Time with the clock - the same trap pump_v12 hit on insert.

A reading box left empty is stored as the app's "not entered" (-1, service_v6.NOT_ENTERED), which is
what every reading screen already writes, so clearing a wrong figure does not invent a zero.

Everything of entry_admin_v2 - who may delete, and the delete itself - is served from here too, so
the page talks to one module. A new module, so it goes live without a restart.
"""

import re

import frappe
from frappe import _
from frappe.utils import flt, getdate

from water_supply_om import history_v2, lab_v3, mobile_v1, service_v11  # noqa: F401  (service_v11 puts the live page check in place)
from water_supply_om.entry_admin_v2 import *  # noqa: F401,F403  (can_delete / delete_entry served from here too)
from water_supply_om.service_v6 import MANAGER_ROLES, NOT_ENTERED, _guard

SKIP_TYPES = {
	"Section Break", "Column Break", "Tab Break", "HTML", "Table", "Table MultiSelect", "Button",
	"Attach", "Attach Image", "Signature", "Code", "Password", "Text Editor", "Heading", "Fold",
	"Image", "Geolocation", "Barcode", "Read Only", "Rating", "Color", "Duration", "Icon",
	"Markdown Editor", "JSON", "HTML Editor",
}
# who made it and the phone's own key for it: the trail, not the entry, so they are never offered
SKIP_FIELDS = {"naming_series", "amended_from", "recorded_by", "client_ref"}
NUMBER_TYPES = {"Float", "Currency", "Percent"}
TEXT_TYPES = {"Small Text", "Text", "Long Text"}
HHMM = r"([01]?\d|2[0-3]):[0-5]\d(:[0-5]\d)?"
LINK_LIMIT = 500  # a longer list is left as a plain box rather than a dropdown nobody can scroll


def kinds():
	"""The records this window may correct: the app's own entry map, plus the lab report."""
	have = set(history_v2.doctypes())
	return {dt for dt in (set(mobile_v1.MODULES.values()) | {lab_v3.REPORT}) if dt in have}


@frappe.whitelist()
def can_edit():
	return bool(set(MANAGER_ROLES) & set(frappe.get_roles()))


def _gate(doctype):
	_guard()  # may this user use Water Supply O&M at all
	if not can_edit():
		frappe.throw(_("Only a Water Supply O&M manager can change a saved entry."), frappe.PermissionError)
	if doctype not in kinds():
		frappe.throw(_("{0} cannot be corrected here.").format(doctype))


def _named_after(meta):
	"""The field a record is named after, if any - changing it would leave the old name behind."""
	a = str(meta.autoname or "")
	return a.split(":", 1)[1].strip() if a.startswith("field:") else None


def _link_options(dt):
	if not dt or not frappe.db.exists("DocType", dt) or frappe.db.count(dt) > LINK_LIMIT:
		return []
	m = frappe.get_meta(dt)
	title = m.title_field if m.title_field and m.title_field != "name" else None
	rows = frappe.get_all(dt, fields=["name"] + ([title] if title else []), order_by="name asc",
		limit_page_length=0, ignore_permissions=True)
	return [{"v": r["name"], "l": str(r.get(title) or r["name"]) if title else r["name"]} for r in rows]


def _clock(f, doc):
	"""Several screens keep their time in a plain Data column (reading_time, test_time, check_time).
	Those get the app's own hour/minute box - but only when what is stored is a time, so a note
	somebody typed into that column is never silently blanked by a box that cannot hold it."""
	if f.fieldtype != "Data" or not f.fieldname.endswith("_time"):
		return False
	v = "" if doc is None else str(doc.get(f.fieldname) or "").strip()
	return v == "" or bool(re.fullmatch(HHMM, v))


def _fields(doctype, doc=None):
	meta = frappe.get_meta(doctype)
	skip = set(SKIP_FIELDS) | ({_named_after(meta)} if _named_after(meta) else set())
	out = []
	for f in meta.fields:
		if f.hidden or f.read_only or f.fieldtype in SKIP_TYPES or f.fieldname in skip:
			continue
		o = {"k": f.fieldname, "l": f.label or f.fieldname, "t": f.fieldtype,
			"req": 1 if f.reqd else 0, "help": f.description or ""}
		if _clock(f, doc):
			o["t"] = "Time"
		if f.fieldtype == "Select":
			o["o"] = [{"v": x, "l": x or "\u2014"} for x in str(f.options or "").split("\n")]
		elif f.fieldtype == "Link":
			o["o"] = _link_options(f.options)
		out.append(o)
	return out


def _hm(s, label):
	if not s:
		return None
	if not re.fullmatch(HHMM, s):
		frappe.throw(_("Enter a valid {0}.").format(label))
	h, m = s.split(":")[:2]
	return "%02d:%s" % (int(h), m)


def _out(doc, f):
	"""What the box opens with."""
	v = doc.get(f["k"])
	t = f["t"]
	if v is None or v == "":
		return ""
	if t == "Time":
		p = str(v).split(":")
		return "%02d:%s" % (int(p[0]), p[1]) if len(p) >= 2 else ""
	if t == "Datetime":
		return str(v)[:16].replace(" ", "T")
	if t == "Date":
		return str(v)
	if t in NUMBER_TYPES:
		return "" if flt(v) < 0 else flt(v)  # -1 is the app's "not entered"
	if t == "Check":
		return "1" if v else "0"
	return v


@frappe.whitelist()
def edit_form(doctype, name):
	"""The boxes to show for this record, and what they open with."""
	_gate(doctype)
	if not frappe.db.exists(doctype, name):
		frappe.throw(_("That entry is already gone."))
	doc = frappe.get_doc(doctype, name)
	fs = _fields(doctype, doc)
	meta = frappe.get_meta(doctype)
	return {
		"doctype": doctype, "name": name,
		"label": doctype[4:] if doctype.startswith("WOM ") else doctype,
		"fields": fs,
		"values": {f["k"]: _out(doc, f) for f in fs},
		"tables": [f.label or f.fieldname for f in meta.fields if f.fieldtype in ("Table", "Table MultiSelect")],
	}


@frappe.whitelist(methods=["POST"])
def update_entry(doctype, name, data):
	"""Write the boxes back. Only the fields this window offered are ever touched."""
	_gate(doctype)
	if not frappe.db.exists(doctype, name):
		frappe.throw(_("That entry is already gone."))
	x = frappe.parse_json(data) or {}
	doc = frappe.get_doc(doctype, name)

	times = []
	for f in _fields(doctype, doc):  # the same boxes the window offered, judged on the same stored values
		k, t, lab = f["k"], f["t"], f["l"]
		if k not in x:
			continue
		s = "" if x.get(k) is None else str(x.get(k)).strip()
		if f["req"] and s == "":
			frappe.throw(_("{0} is needed.").format(lab))
		if t in NUMBER_TYPES:
			if s != "" and flt(s) < 0:
				frappe.throw(_("{0} cannot be negative.").format(lab))
			doc.set(k, NOT_ENTERED if s == "" else flt(s))
		elif t == "Int":
			doc.set(k, 0 if s == "" else int(flt(s)))
		elif t == "Check":
			doc.set(k, 1 if s in ("1", "on", "true", "True", "Yes") else 0)
		elif t == "Time":
			v = _hm(s, lab)
			doc.set(k, v)
			times.append((k, v))
		elif t == "Date":
			doc.set(k, getdate(s) if s else None)
		elif t == "Datetime":
			doc.set(k, s.replace("T", " ") if s else None)
		else:
			doc.set(k, s or None)

	doc.save()
	for k, v in times:  # a save stamps an empty Time column with the clock; put it back as it was asked
		doc.db_set(k, v, update_modified=False)
	return {"doctype": doctype, "name": doc.name}
