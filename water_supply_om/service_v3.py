"""Kept for older callers: the page now calls water_supply_om.service_v4 (a new module goes live without a restart)."""

from water_supply_om.service_v4 import *  # noqa: F401,F403
from water_supply_om.service_v4 import _erp_ready, _erp_receipts, _guard, _link_group_items  # noqa: F401
