"""WTP lab report for the desk page, version 6: lab_v3 exactly, reached through the page's own
permission check (see service_v11). A new module, so it goes live without a restart.

The phone app's own lab module is lab_v5 and is untouched.
"""

import frappe  # noqa: F401

from water_supply_om import service_v11  # noqa: F401  (puts the live permission check in place)
from water_supply_om.lab_v3 import *  # noqa: F401,F403  (whitelisted in lab_v1 … lab_v3, served from here too)
from water_supply_om.lab_v3 import (  # noqa: F401
	REPORT,
	_guard,
	download,
	download_range,
	get_report,
	list_reports,
	meta,
	reports_full,
	save_report,
)
