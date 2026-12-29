"""Masters, version 1: add, change and remove the structural masters straight from the Masters page
(user, 11-12-2026) — zones, villages, flow meters and the flow chain, which until now could only be
touched from the Frappe desk.

Why it is one module and not five little ones: these four masters are tied together, and a half-made
master is worse than none. A village that is not on the flow chain never shows water; a meter nobody
reads is invisible; a zone with nothing under it is an empty heading. So:

  - a village may be put on the chain as it is created (zone + meter), in one call
  - renaming a village also rewrites the chain, which stores the village as plain text, not a link
  - nothing is removed while something still points at it, and the reply says what points at it

Only a manager may write here (the same roles as the rest of Setup). A new module, so it goes live
without a restart.
"""

import frappe
from frappe import _
from frappe.utils import cint, flt

from water_supply_om.service_v6 import METER_KIND, MINUS_TYPE, _can_manage, _guard, _manager, _norm

ZONE, VILLAGE, METER, NODE = "WOM Zone", "WOM Village", "WOM Flow Meter", "WOM Flow Chain Node"
KIND_TYPE = {v: k for k, v in METER_KIND.items()}          # bwm -> "Bulk Water Meter"
TYPE_MINUS = {v: k for k, v in MINUS_TYPE.items()}         # kl  -> "Meter KL"


def _rows(x):
	r = frappe.parse_json(x) if isinstance(x, str) else x
	return r or []


def _s(v):
	return str(v or "").strip()


def _zone_name(no):
	return "Zone %d" % cint(no)


# --------------------------------------------------------------------------- what points at what


def _zone_users(name):
	"""Everything that would be orphaned by removing this zone."""
	out = []
	n = frappe.db.count(NODE, {"zone": name})
	if n:
		out.append(_("{0} flow-chain rows").format(n))
	n = frappe.db.count(METER, {"zone": name})
	if n:
		out.append(_("{0} meters").format(n))
	return out


def _village_users(name):
	out = []
	n = len([1 for v in frappe.get_all(NODE, fields=["village"]) if _norm(v.village) == _norm(name)])
	if n:
		out.append(_("{0} flow-chain rows").format(n))
	if frappe.db.exists("DocType", "WOM Complaint"):
		n = frappe.db.count("WOM Complaint", {"village": name})
		if n:
			out.append(_("{0} complaints").format(n))
	return out


def _meter_users(name):
	out = []
	n = frappe.db.count(NODE, {"meter": name})
	if n:
		out.append(_("{0} flow-chain rows").format(n))
	n = frappe.db.count("WOM Flow Reading", {"meter": name}) if frappe.db.exists("DocType", "WOM Flow Reading") else 0
	if n:
		out.append(_("{0} readings").format(n))
	return out


def _node_users(name):
	"""Other chain rows that subtract this one."""
	par = frappe.get_all("WOM Flow Chain Minus", filters={"node": name}, pluck="parent")
	par = sorted(set(par) - {name})
	return [_("subtracted by {0}").format(", ".join(par))] if par else []


USERS = {ZONE: _zone_users, VILLAGE: _village_users, METER: _meter_users, NODE: _node_users}


# --------------------------------------------------------------------------- read


@frappe.whitelist()
def options():
	"""Everything the Masters forms need for their dropdowns."""
	_guard()
	return {
		"can_manage": _can_manage(),
		"zones": [{"no": cint(z.zone_no), "name": z.zone_name, "id": z.name}
		          for z in frappe.get_all(ZONE, fields=["name", "zone_no", "zone_name"], order_by="zone_no asc")],
		"meter_types": list(METER_KIND.keys()) + ["Intake Meter", "Clear Water Meter"],
		"villages": frappe.get_all(VILLAGE, pluck="name", order_by="sr_no asc"),
		"meters": [{"key": m.name, "type": m.meter_type, "label": m.meter_label or m.name, "zone": m.zone, "active": cint(m.active)}
		           for m in frappe.get_all(METER, fields=["name", "meter_type", "meter_label", "zone", "active"],
		                                   order_by="sort_order asc, name asc")],
		# the rows exactly as the masters hold them, for the editable grids
		"village_rows": [{"name": v.name, "sr": cint(v.sr_no), "gp": v.gram_panchayat or "", "block": v.block or "",
		                  "hsc": cint(v.hsc_count), "pop": cint(v.census_population),
		                  "pc": flt(v.coverage_percent), "active": cint(v.active)}
		                 for v in frappe.get_all(VILLAGE, fields=["name", "sr_no", "gram_panchayat", "block", "hsc_count",
		                                                          "census_population", "coverage_percent", "active"],
		                                         order_by="sr_no asc, name asc")],
		"meter_rows": [{"key": m.name, "type": m.meter_type, "label": m.meter_label or "", "no": cint(m.meter_no),
		                "zone": m.zone or "", "mf": flt(m.mf) or 1, "loc": m.location or "", "cover": m.coverage or "",
		                "dia": m.diameter or "", "serial": m.serial_no or "", "coord": m.coordinates or "",
		                "kind": m.meter_kind or "", "sort": cint(m.sort_order), "active": cint(m.active)}
		               for m in frappe.get_all(METER, fields=["name", "meter_type", "meter_label", "meter_no", "zone", "mf",
		                                                      "location", "coverage", "diameter", "serial_no", "coordinates",
		                                                      "meter_kind", "sort_order", "active"],
		                                       order_by="sort_order asc, name asc")],
		"nodes": [{"id": n.name, "zone": n.zone, "lv": cint(n.level), "village": n.village, "meter": n.meter,
		           "sort": cint(n.sort_order), "minus": _minus_of().get(n.name, [])}
		          for n in frappe.get_all(NODE, fields=["name", "zone", "level", "village", "meter", "sort_order"],
		                                  order_by="sort_order asc, name asc")],
	}


# --------------------------------------------------------------------------- zones


@frappe.whitelist(methods=["POST"])
def save_zones(rows):
	"""rows: [{old, no, name}]. old empty = a new zone. The doc is named "Zone <no>", so changing the
	number renames it; Frappe carries the links (meters, chain rows) across itself."""
	_manager()
	saved, made = [], []
	for r in _rows(rows):
		no, nm, old = cint(r.get("no")), _s(r.get("name")), _s(r.get("old"))
		if not no or no < 1:
			frappe.throw(_("Zone number must be 1 or more."))
		if not nm:
			frappe.throw(_("Zone {0} needs a name.").format(no))
		want = _zone_name(no)
		if old and frappe.db.exists(ZONE, old):
			doc = frappe.get_doc(ZONE, old)
			if doc.name != want:
				if frappe.db.exists(ZONE, want):
					frappe.throw(_("Zone {0} already exists.").format(no))
				frappe.rename_doc(ZONE, doc.name, want, force=True)   # links follow
				doc = frappe.get_doc(ZONE, want)
			if cint(doc.zone_no) != no or _s(doc.zone_name) != nm:
				doc.zone_no, doc.zone_name = no, nm
				doc.save()
			saved.append(doc.name)
		else:
			if frappe.db.exists(ZONE, want):
				frappe.throw(_("Zone {0} already exists.").format(no))
			doc = frappe.get_doc({"doctype": ZONE, "zone_no": no, "zone_name": nm}).insert()
			saved.append(doc.name)
			made.append(doc.name)
	return {"saved": saved, "created": made}


# --------------------------------------------------------------------------- villages


def _chain_rename(old, new):
	"""The chain keeps the village as plain text, so a rename has to rewrite it by hand."""
	hit = [n.name for n in frappe.get_all(NODE, fields=["name", "village"]) if _norm(n.village) == _norm(old)]
	for name in hit:
		frappe.db.set_value(NODE, name, "village", new, update_modified=False)
	return len(hit)


@frappe.whitelist(methods=["POST"])
def save_villages(rows):
	"""rows: [{old, name, sr, gp, block, hsc, pop, pc, active, zone, meter, level}].
	old empty = a new village. zone + meter, when both are given, also put it on the flow chain."""
	_manager()
	saved, made, chained, renamed = [], [], [], []
	for r in _rows(rows):
		nm, old = _s(r.get("name")), _s(r.get("old"))
		if not nm:
			frappe.throw(_("A village needs a name."))
		vals = {
			"sr_no": cint(r.get("sr")), "gram_panchayat": _s(r.get("gp")), "block": _s(r.get("block")),
			"hsc_count": cint(r.get("hsc")), "census_population": cint(r.get("pop")),
			"coverage_percent": flt(r.get("pc")), "active": 1 if cint(r.get("active", 1)) else 0,
		}
		if old and frappe.db.exists(VILLAGE, old):
			doc = frappe.get_doc(VILLAGE, old)
			if doc.name != nm:
				if frappe.db.exists(VILLAGE, nm):
					frappe.throw(_("A village named {0} already exists.").format(nm))
				frappe.rename_doc(VILLAGE, doc.name, nm, force=True)
				n = _chain_rename(old, nm)
				renamed.append({"from": old, "to": nm, "chain_rows": n})
				doc = frappe.get_doc(VILLAGE, nm)
			doc.update(vals)
			doc.save()
		else:
			if frappe.db.exists(VILLAGE, nm):
				frappe.throw(_("A village named {0} already exists.").format(nm))
			doc = frappe.get_doc(dict(vals, doctype=VILLAGE, village_name=nm)).insert()
			made.append(nm)
		saved.append(doc.name)

		# optional: put it on the flow chain in the same breath
		zone, meter = _s(r.get("zone")), _s(r.get("meter"))
		if zone and meter:
			node = add_node(zone=zone, village=doc.name, meter=meter, level=cint(r.get("level")) or 1)
			chained.append(node["id"])
	return {"saved": saved, "created": made, "renamed": renamed, "chain_rows": chained}


# --------------------------------------------------------------------------- meters


@frappe.whitelist(methods=["POST"])
def save_meters(rows):
	"""rows: [{old, key, type, label, no, zone, mf, loc, cover, dia, serial, coord, kind, sort, active}]."""
	_manager()
	saved, made = [], []
	types = set(METER_KIND.keys()) | {"Intake Meter", "Clear Water Meter"}
	for r in _rows(rows):
		key, old, ty = _s(r.get("key")), _s(r.get("old")), _s(r.get("type"))
		if not key:
			frappe.throw(_("A meter needs a key."))
		if ty not in types:
			frappe.throw(_("{0} is not a meter type.").format(ty or "—"))
		mf = flt(r.get("mf")) or 1
		if mf <= 0:
			frappe.throw(_("The multiplying factor of {0} must be more than zero.").format(key))
		zone = _s(r.get("zone"))
		if zone and not frappe.db.exists(ZONE, zone):
			frappe.throw(_("Zone {0} does not exist.").format(zone))
		vals = {
			"meter_type": ty, "meter_label": _s(r.get("label")), "meter_no": cint(r.get("no")), "zone": zone or None,
			"mf": mf, "location": _s(r.get("loc")), "coverage": _s(r.get("cover")), "diameter": _s(r.get("dia")),
			"serial_no": _s(r.get("serial")), "coordinates": _s(r.get("coord")), "meter_kind": _s(r.get("kind")),
			"sort_order": cint(r.get("sort")), "active": 1 if cint(r.get("active", 1)) else 0,
		}
		if old and frappe.db.exists(METER, old):
			doc = frappe.get_doc(METER, old)
			if doc.name != key:
				if frappe.db.exists(METER, key):
					frappe.throw(_("A meter named {0} already exists.").format(key))
				frappe.rename_doc(METER, doc.name, key, force=True)   # the chain links follow
				doc = frappe.get_doc(METER, key)
			doc.update(vals)
			doc.save()
		else:
			if frappe.db.exists(METER, key):
				frappe.throw(_("A meter named {0} already exists.").format(key))
			doc = frappe.get_doc(dict(vals, doctype=METER, meter_key=key)).insert()
			made.append(key)
		saved.append(doc.name)
	return {"saved": saved, "created": made}


# --------------------------------------------------------------------------- the flow chain


def _next_node_id(zone):
	"""R<zone>L<level> is taken, so number the new ones from the end: R7L4, R7L5 …"""
	no = cint(frappe.db.get_value(ZONE, zone, "zone_no"))
	taken = set(frappe.get_all(NODE, filters={"zone": zone}, pluck="name"))
	i = 1
	while "R%dL%d" % (no, i) in taken:
		i += 1
	return "R%dL%d" % (no, i)


@frappe.whitelist(methods=["POST"])
def add_node(zone, village, meter, level=1, sort=None, node_id=None):
	"""One row of the flow chain: this village gets water from this meter, in this zone."""
	_manager()
	zone, village, meter = _s(zone), _s(village), _s(meter)
	if not frappe.db.exists(ZONE, zone):
		frappe.throw(_("Zone {0} does not exist.").format(zone))
	if not frappe.db.exists(METER, meter):
		frappe.throw(_("Meter {0} does not exist.").format(meter))
	if not village:
		frappe.throw(_("The chain row needs a village."))
	nid = _s(node_id) or _next_node_id(zone)
	if frappe.db.exists(NODE, nid):
		frappe.throw(_("Chain row {0} already exists.").format(nid))
	if sort is None:
		sort = cint(frappe.db.sql("select max(sort_order) from `tabWOM Flow Chain Node`")[0][0]) + 1
	doc = frappe.get_doc({
		"doctype": NODE, "node_id": nid, "zone": zone, "level": cint(level) or 1,
		"village": village, "meter": meter, "sort_order": cint(sort),
	}).insert()
	return {"id": doc.name}


def _minus_of():
	"""Every subtract row, by the chain row it belongs to. Read once per request, not once per node."""
	if getattr(frappe.local, "_wom_minus", None) is None:
		out = {}
		for m in frappe.get_all("WOM Flow Chain Minus", fields=["parent", "node", "minus_type"], order_by="parent asc, idx asc"):
			out.setdefault(m.parent, []).append({"id": m.node, "t": MINUS_TYPE.get(m.minus_type, "kl")})
		frappe.local._wom_minus = out
	return frappe.local._wom_minus


@frappe.whitelist(methods=["POST"])
def save_chain(rows):
	"""The whole flow chain in one call: rows is [{old, id, zone, lv, village, meter, sort, minus:[{id,t}]}].

	Two passes, and that order matters: every row is made or changed first, so a subtract list may point
	at a row created in this very call; only then are the subtract lists written. A row is never left
	half-made — anything thrown here rolls the whole call back.
	"""
	_manager()
	rows = _rows(rows)
	saved, made = [], []

	# pass 1: the rows themselves
	for r in rows:
		old, zone, village, meter = _s(r.get("old")), _s(r.get("zone")), _s(r.get("village")), _s(r.get("meter"))
		if not frappe.db.exists(ZONE, zone):
			frappe.throw(_("Zone {0} does not exist.").format(zone or "—"))
		if not frappe.db.exists(METER, meter):
			frappe.throw(_("Meter {0} does not exist.").format(meter or "—"))
		if not village:
			frappe.throw(_("Every chain row needs a village."))
		vals = {"zone": zone, "level": cint(r.get("lv")) or 1, "village": village,
		        "meter": meter, "sort_order": cint(r.get("sort"))}
		if old and frappe.db.exists(NODE, old):
			doc = frappe.get_doc(NODE, old)
			want = _s(r.get("id")) or doc.name
			if doc.name != want:
				if frappe.db.exists(NODE, want):
					frappe.throw(_("Chain row {0} already exists.").format(want))
				frappe.rename_doc(NODE, doc.name, want, force=True)
				doc = frappe.get_doc(NODE, want)
			doc.update(vals)
			doc.save()
		else:
			nid = _s(r.get("id")) or _next_node_id(zone)
			if frappe.db.exists(NODE, nid):
				frappe.throw(_("Chain row {0} already exists.").format(nid))
			doc = frappe.get_doc(dict(vals, doctype=NODE, node_id=nid)).insert()
			made.append(nid)
		r["_name"] = doc.name
		saved.append(doc.name)

	# pass 2: the subtract lists, now that every row exists
	for r in rows:
		if r.get("minus") is None:
			continue
		doc = frappe.get_doc(NODE, r["_name"])
		out = []
		for x in _rows(r.get("minus")):
			nid = _s(x.get("id"))
			if not nid:
				continue
			if nid == doc.name:
				frappe.throw(_("{0} cannot subtract itself.").format(doc.name))
			if not frappe.db.exists(NODE, nid):
				frappe.throw(_("Chain row {0} does not exist.").format(nid))
			out.append({"node": nid, "minus_type": TYPE_MINUS.get(_s(x.get("t")) or "kl", "Meter KL")})
		if [(m["node"], m["minus_type"]) for m in out] != [(m.node, m.minus_type) for m in doc.get("minus")]:
			doc.set("minus", out)
			doc.save()

	frappe.local._wom_minus = None
	return {"saved": saved, "created": made}


@frappe.whitelist(methods=["POST"])
def save_node(name, village=None, meter=None, level=None, sort=None, minus=None):
	"""Change one chain row. minus, when given, replaces its whole subtract list."""
	_manager()
	doc = frappe.get_doc(NODE, _s(name))
	if village is not None:
		doc.village = _s(village)
	if meter is not None:
		m = _s(meter)
		if not frappe.db.exists(METER, m):
			frappe.throw(_("Meter {0} does not exist.").format(m))
		doc.meter = m
	if level is not None:
		doc.level = cint(level) or 1
	if sort is not None:
		doc.sort_order = cint(sort)
	if minus is not None:
		rows = []
		for x in _rows(minus):
			nid = _s(x.get("id"))
			if not nid:
				continue
			if nid == doc.name:
				frappe.throw(_("A chain row cannot subtract itself."))
			if not frappe.db.exists(NODE, nid):
				frappe.throw(_("Chain row {0} does not exist.").format(nid))
			rows.append({"node": nid, "minus_type": TYPE_MINUS.get(_s(x.get("t")) or "kl", "Meter KL")})
		doc.set("minus", rows)
	doc.save()
	return {"id": doc.name}


# --------------------------------------------------------------------------- remove


@frappe.whitelist(methods=["POST"])
def remove(doctype, name):
	"""Remove a master, but never one something else still points at — the reply says what points at it."""
	_manager()
	doctype, name = _s(doctype), _s(name)
	if doctype not in USERS:
		frappe.throw(_("{0} cannot be removed from here.").format(doctype))
	if not frappe.db.exists(doctype, name):
		frappe.throw(_("{0} was not found.").format(name))
	used = USERS[doctype](name)
	if used:
		frappe.throw(_("{0} is still used by {1}. Take those away first.").format(name, " · ".join(used)),
		             frappe.LinkExistsError)
	frappe.delete_doc(doctype, name)
	return {"deleted": name}


@frappe.whitelist()
def used_by(doctype, name):
	"""What points at this master — so the page can warn before anyone presses Remove."""
	_guard()
	doctype, name = _s(doctype), _s(name)
	if doctype not in USERS:
		return {"used": []}
	return {"used": USERS[doctype](name)}
