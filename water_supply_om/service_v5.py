"""Kept for older callers: the page now calls water_supply_om.service_v6 (a new module goes live without a restart)."""

from water_supply_om.service_v6 import *  # noqa: F401,F403
from water_supply_om.service_v6 import _can_manage, _erp_ready, _erp_receipts, _guard, _link_group_items, _village_ids  # noqa: F401
