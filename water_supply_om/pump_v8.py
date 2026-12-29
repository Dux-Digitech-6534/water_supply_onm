"""Pump running log, version 8: pump_v7 exactly, reached through the page's own permission check.

A pump operator was refused by service_v6's written-down role list; importing service_v11 puts the
page's own permission in its place. A new module, so it goes live without a restart.
"""

import frappe  # noqa: F401

from water_supply_om import service_v11  # noqa: F401  (puts the live permission check in place)
from water_supply_om.pump_v7 import *  # noqa: F401,F403  (whitelisted in pump_v1 … pump_v7, served from here too)
from water_supply_om.pump_v7 import RUN, stations  # noqa: F401
