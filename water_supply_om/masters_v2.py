"""Masters, version 2: a meter row that was not touched is not written again.

The Masters grid sends every row of the table on Save, and masters_v1 wrote each one back.  So
renaming a single flow meter re-saved all 111: each got a fresh "last changed" stamp, and the ones
that had never been given a "Meter kind" also got a Version row reading NULL -> "", which filled
the Entry History with "Meter kind: (empty) -> (empty)"
(user, 16-12-2026: "humne bs ek hi flow meter ka name chnge kia ... ye aisa nhi chahiye").

save_meters() here drops the rows that are the same as what is already stored and hands the rest to
masters_v1, which does the real work unchanged - adding, renaming, validating.  A row is only kept
when it is new, when its key changed (a rename), or when one of its stored fields really differs.
A dropped row was already saved with these very values, so nothing it would have been checked for
can have gone wrong.

The reply carries one extra key, "unchanged", so the page can say how many rows were left alone;
"saved", "created" and "renamed" keep their old meaning.

Everything else of masters_v1 is served from here untouched.  A new module, so it goes live without
a restart.
"""

import json

import frappe  # noqa: F401
from frappe.utils import cint, flt

from water_supply_om.masters_v1 import *  # noqa: F401,F403  (whitelisted in masters_v1, served from here too)
from water_supply_om.masters_v1 import METER, _manager, _rows, _s
from water_supply_om.masters_v1 import save_meters as _save_meters_v1


def _vals(r):
	"""The stored shape of one grid row - the same fields masters_v1.save_meters writes."""
	return {
		"meter_type": _s(r.get("type")),
		"meter_label": _s(r.get("label")),
		"meter_no": cint(r.get("no")),
		"zone": _s(r.get("zone")) or None,
		"mf": flt(r.get("mf")) or 1,
		"location": _s(r.get("loc")),
		"coverage": _s(r.get("cover")),
		"diameter": _s(r.get("dia")),
		"serial_no": _s(r.get("serial")),
		"coordinates": _s(r.get("coord")),
		"meter_kind": _s(r.get("kind")),
		"sort_order": cint(r.get("sort")),
		"active": 1 if cint(r.get("active", 1)) else 0,
	}


def same(old, new):
	"""True when the stored value and the typed one say the same thing (empty is empty)."""
	a = "" if old is None else str(old).strip()
	b = "" if new is None else str(new).strip()
	if a == b:
		return True
	try:
		return float(a) == float(b)
	except (TypeError, ValueError):
		return False


def touched(r):
	"""Is this row worth writing? New, renamed, or some field really differs."""
	old, key = _s(r.get("old")), _s(r.get("key"))
	if not old or not frappe.db.exists(METER, old):
		return True   # a new meter
	if key and key != old:
		return True   # a rename
	vals = _vals(r)
	now = frappe.db.get_value(METER, old, list(vals.keys()), as_dict=True) or {}
	return any(not same(now.get(f), v) for f, v in vals.items())


@frappe.whitelist(methods=["POST"])
def save_meters(rows):
	_manager()
	allr = _rows(rows)
	keep = [r for r in allr if touched(r)]
	left = len(allr) - len(keep)
	out = _save_meters_v1(json.dumps(keep)) if keep else {"saved": [], "created": []}
	out = dict(out or {})
	out["unchanged"] = left
	return out
