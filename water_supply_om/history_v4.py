"""Entry History, version 4: a table's rows are not listed one by one.

Saving a Lab Report writes its whole Results table again, so Frappe records every row as removed and
put back.  One ordinary save then read like this:

    Mahesh Prasad changed Lab Report LAB-2026-00062
    Name of Chemist: Mahesh Kushwaha → Shivam Ahirwar · … ·
    a row added in Results · a row added in Results · …(15 times)…  ·
    a row removed from Results · a row removed from Results · …(15 times)…

(user, 23-12-2026: "isme history me ye description rhne do" → the row lines go.)

Those lines carry nothing: they never say which row or what was in it, only that the table was
written.  So they are left out, and the real field changes - the chemist's name here - stand on
their own.  Nothing is hard-coded to one table or one DocType: any table of any record reads the
same way.

A row whose before and after mean the same is still dropped (history_v3), and a change left with
nothing to say still disappears (history_v2).  But a change that ONLY wrote a table did happen, and
an audit must not lose it, so it keeps one short line naming the table - "Chemicals used changed" -
instead of the same sentence fifteen times.

Row-by-row edits (row_changed) are untouched: those carry the value before and after, which is the
whole point of the page.  A new module, so it goes live without a restart.
"""

import contextlib

import frappe  # noqa: F401

from water_supply_om import history_v2
from water_supply_om.history_v2 import *  # noqa: F401,F403  (whitelisted down the chain, served from here too)
from water_supply_om.history_v2 import _v
from water_supply_om.history_v2 import events as _events_v2
from water_supply_om.history_v3 import same  # noqa: F401


def _tables(m, data):
	"""The tables this change wrote to, in the order they appear, each named once."""
	out = []
	for key in ("added", "removed"):
		for row in data.get(key) or []:
			t = (m.get_label(row[0]) if row else "") or "a table"
			if t not in out:
				out.append(t)
	return out


def _what(m, data):
	"""The change in words: fields that really changed, and rows that were really edited."""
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
	if not out:
		# the save touched nothing but a table: say so once per table, never row by row
		out = ["%s changed" % t for t in _tables(m, data)]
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
