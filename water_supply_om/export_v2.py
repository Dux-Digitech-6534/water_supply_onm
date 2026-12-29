"""Excel download for the page's report tables, version 2: export.make_xlsx_file exactly, reached
through the page's own permission check (see service_v11). A new module, so it goes live without a
restart.
"""

import frappe  # noqa: F401

from water_supply_om import service_v11  # noqa: F401  (puts the live permission check in place)
from water_supply_om.export import make_xlsx_file  # noqa: F401  (whitelisted in export, served from here too)
