"""WTP lab report for the desk page, version 7: saving for an earlier date follows WOM Settings
"Back-dated entry allowed (days)" instead of the manager role (user, 10-12-2026: the desk still
refused with "Only a Water Supply O&M manager can save a lab report for an earlier date", while the
phone app has allowed it since lab_v5).

Everything but save_report is lab_v6's (which is lab_v3's), served from here so the page has one
module to call; save_report is lab_v5's, the one the phone already uses, so both now read the same
setting. Below zero in that field means no limit; a future day is still refused by lab_v1.

A new module, so it goes live without a restart; lab_v5 and lab_v6 are left exactly as they were.
"""

import frappe  # noqa: F401

from water_supply_om import service_v11  # noqa: F401  (puts the live permission check in place)
from water_supply_om.lab_v6 import *  # noqa: F401,F403  (whitelisted in lab_v1 … lab_v3, served from here too)
from water_supply_om.lab_v6 import (  # noqa: F401
	REPORT,
	_guard,
	download,
	download_range,
	get_report,
	list_reports,
	meta,
	reports_full,
)

# must come last: it replaces lab_v3's save_report, which is manager-only for an earlier date
from water_supply_om.lab_v5 import save_report  # noqa: F401,E402
