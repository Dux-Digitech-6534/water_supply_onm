"""Entry History, version 3: a change that changed nothing is not a change.

Saving the Masters grid sends every row back, so renaming one flow meter made Frappe re-save all
111 of them.  Most of those meters had never been given a "Meter kind", and Frappe counts
NULL -> "" as a change, so the trail filled up with lines reading

    Pooja Shree Sahu changed Flow Meter Sakera Panchayat
    Meter kind: (empty) -> (empty)

(user, 16-12-2026: "humne bs ek hi flow meter ka name chnge kia ... ye aisa nhi chahiye").

Here a field is dropped from the line when the value before and the value after mean the same -
both empty, or the same number written differently.  A change whose every field is like that is not
shown at all, exactly as Frappe's own "created" Version row is already skipped.  Nothing is deleted:
the Version rows stay in the database, they are simply not read as events any more, so the 111
already recorded disappear from the page too.

masters_v2 stops them being written in the first place; this module is what cleans up the past and
guards against any other page doing the same thing.  A new module, so it goes live without a restart.
"""

import contextlib

import frappe  # noqa: F401

from water_supply_om import history_v2
from water_supply_om.history_v2 import *  # noqa: F401,F403  (whitelisted in history_v2, served from here too)
from water_supply_om.history_v2 import _source, _v  # noqa: F401
from water_supply_om.history_v2 import events as _events_v2


def same(old, new):
	"""True when the two values say the same thing, so the change is worth nothing."""
	a = "" if old is None else str(old).strip()
	b = "" if new is None else str(new).strip()
	if a == b:
		return True
	try:
		return float(a) == float(b)
	except (TypeError, ValueError):
		return False


def _what(m, data):
	"""The change in words - the same as history_v2, with the empty-to-empty fields left out."""
	out = []
	for row in data.get("changed") or []:
		f = row[0] if row else ""
		old = row[1] if len(row) > 1 else None
		new = row[2] if len(row) > 2 else None
		if same(old, new):
			continue
		out.append("%s: %s → %s" % (m.get_label(f) or f, _v(old), _v(new)))
	for row in data.get("row_changed") or []:
		# [table field, row number, row name, [[field, old, new], ...]]
		tbl = m.get_label(row[0]) if row else "a table"
		for c in (row[3] if len(row) > 3 else []) or []:
			old = c[1] if len(c) > 1 else None
			new = c[2] if len(c) > 2 else None
			if same(old, new):
				continue
			out.append("%s row %s · %s: %s → %s" % (tbl, row[1] if len(row) > 1 else "?", c[0], _v(old), _v(new)))
	for row in data.get("added") or []:
		out.append("a row added in %s" % (m.get_label(row[0]) if row else "a table"))
	for row in data.get("removed") or []:
		out.append("a row removed from %s" % (m.get_label(row[0]) if row else "a table"))
	return "  ·  ".join(out)


@contextlib.contextmanager
def _quiet():
	"""history_v2.events() reads _what from its own module, so putting ours there reaches it."""
	was = history_v2._what
	history_v2._what = _what
	try:
		yield
	finally:
		history_v2._what = was


@frappe.whitelist()
def events(from_date=None, to_date=None, kind=None, user=None, action=None):
	with _quiet():
		return _events_v2(from_date=from_date, to_date=to_date, kind=kind, user=user, action=action)
