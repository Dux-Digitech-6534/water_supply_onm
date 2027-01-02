"""Complaints from an Excel sheet, version 3: a long "Problem" is the complaint's story, and the
story is kept in Details, where there is room for it.

The CM Helpline sheet writes the whole complaint - who rang, which village, what was dug up, what
was asked for - under the heading "Problem", three hundred to six hundred letters of it.  That
heading maps to Category, which is the short word the Complaints page offers in a list (No water
supply, Low pressure, Leakage and so on) and holds 140 letters at most, so Frappe warned that the
text would be cut: "Value too big ... max characters allowed is 140" (user, 24-12-2026).

Nothing is widened and nothing is cut.  When the Problem cell is longer than the Category column
can hold, the text is moved to Details - a Text column, with no such limit - and Category is left
empty, which is exactly where the 72 complaints already in the app keep their story: every one of
them has its text in Details and its Category blank.  A short Problem ("Leakage") still goes to
Category, as before.  If the sheet fills Details too, the two are kept one above the other, the
Problem text first.

The limit is read from the table itself, never written here, so the day Category is widened this
module follows it without being touched.

read() and save() are v1's, borrowed through _check - the one place both of them pass every row
through before it is judged or written - so neither had to be copied.  template() is v2's.  A new
module, so it goes live without a restart.
"""

import contextlib
import re

import frappe  # noqa: F401

from water_supply_om import complaint_import_v1 as V1
from water_supply_om.complaint_import_v2 import *  # noqa: F401,F403  (template v2, read/save v1)
from water_supply_om.complaint_import_v1 import DT
from water_supply_om.complaint_import_v1 import _check as _check_v1
from water_supply_om.complaint_import_v1 import read as _read_v1
from water_supply_om.complaint_import_v1 import save as _save_v1

_CAP = {}


def cap():
	"""How much the Category column really holds, asked of the table itself."""
	if not _CAP.get("n"):
		n = 0
		try:
			col = frappe.db.sql("show columns from `tab%s` like 'category'" % DT)
			m = re.search(r"\((\d+)\)", str(col[0][1])) if col else None
			n = int(m.group(1)) if m else 0
		except Exception:
			n = 0
		_CAP["n"] = n or 140
	return _CAP["n"]


def fit(r):
	"""Move a Problem too long for Category into Details, keeping every letter of it."""
	cat = str(r.get("category") or "").strip()
	if len(cat) <= cap():
		return False
	det = str(r.get("detail") or "").strip()
	r["detail"] = cat if not det else (cat + "\n\n" + det)
	r["category"] = ""
	return True


def _check(r, seen, vil, have):
	# v1's own, taken at import: inside _long() the name V1._check is this very function
	fit(r)
	return _check_v1(r, seen, vil, have)


@contextlib.contextmanager
def _long():
	"""v1's own _check, wrapped for the length of one call - the workers that imported v1 long ago
	get this behaviour too, with no restart."""
	was = V1._check
	V1._check = _check
	try:
		yield
	finally:
		V1._check = was


@frappe.whitelist(methods=["POST"])
def read(file_url):
	with _long():
		return _read_v1(file_url)


@frappe.whitelist(methods=["POST"])
def save(rows):
	with _long():
		return _save_v1(rows)
