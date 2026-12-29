"""WTP lab report, version 8: the lab report no longer makes a second Water Quality test for a day that
already has one of its own (user, 15-12-2026: "jisme time nhi h wo wali hta do jo lab se aa rha h").

Since lab_v2 a saved lab report also fills that day's Water Quality test - sample "raw" into the raw
water boxes, sample "treated" into the clear water boxes - and marks it in its remarks with the report's
name, so saving the report again updates the same test. That mark is also all it looks for, so it never
saw the test the lab man had already typed on the Water Quality page himself and made its own beside it.
From 07-12-2026, when a lab report began to be filed every day, that showed as two rows a day in Recent
tests: his own with a time, and the report's copy without one.

The rule here is one line:

    the lab report fills the day's Water Quality test only when the day has none of its own.

  - A day with a test typed on the Water Quality page keeps that one test, untouched. The lab report is
    saved as always; it simply does not copy itself beside it.
  - A day with no test of its own is filled from the report exactly as before - that is how every day of
    April and May was filled, 61 of them, and nothing of that changes.
  - Saving the same report again still updates the copy it made earlier, whatever else the day holds.

Nothing is overwritten and nothing is deleted here: a box left empty in the lab report can no longer wipe
a reading the lab man typed, because his test is not touched at all.

One thing it does not cover: if a day's lab report is saved BEFORE the Water Quality page is filled, the
copy is made first and typing the test afterwards still leaves two rows. The reports filed so far were
always the other way round (the test first, the report 10-120 minutes later), so that order is left alone.

A new module, so it goes live without a restart; lab_v7 and everything below it are left exactly as they
were, and lab_v2 is put back the moment the call ends.
"""

import contextlib

import frappe

from water_supply_om import lab_v2
from water_supply_om import service_v11  # noqa: F401  (puts the live permission check in place)
from water_supply_om.lab_v7 import *  # noqa: F401,F403  (whitelisted in lab_v1 … lab_v7, served from here too)
from water_supply_om.lab_v7 import (  # noqa: F401
	REPORT,
	_guard,
	download,
	download_range,
	get_report,
	list_reports,
	meta,
	reports_full,
)
from water_supply_om.lab_v7 import save_report as _save_report_v7

WQT = lab_v2.WQT
MARK = lab_v2.MARK
_sync_wq_v2 = lab_v2._sync_wq


def _own_test(day):
	"""That day holds a Water Quality test that no lab report made - one typed on the page itself."""
	for r in frappe.get_all(WQT, filters={"test_date": day}, fields=["name", "remarks"]):
		if not str(r.remarks or "").startswith(MARK):
			return True
	return False


def _sync_wq(doc):
	"""lab_v2's own work, held back on a day that already has a Water Quality test of its own."""
	mine = frappe.db.get_value(WQT, {"test_date": doc.report_date, "remarks": MARK + doc.name})
	if not mine and _own_test(doc.report_date):
		return None
	return _sync_wq_v2(doc)


@contextlib.contextmanager
def _one_a_day():
	"""lab_v2.save_report reads _sync_wq from lab_v2's globals as it runs, so this one line reaches it
	in a worker that loaded lab_v2 long ago - no restart - and is put back straight after."""
	was = lab_v2._sync_wq
	lab_v2._sync_wq = _sync_wq
	try:
		yield
	finally:
		lab_v2._sync_wq = was


@frappe.whitelist(methods=["POST"])
def save_report(data):
	with _one_a_day():
		return _save_report_v7(data)
