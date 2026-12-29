"""Water Supply O&M page service, version 11: the backend check is the page's own permission.

Everything of service_v10. The one change is that importing this module puts wom_roles.PageRoles in
place of the list of role names written into service_v6, so a man holding a role made later - a pump,
intake or WTP operator - is no longer refused by bootstrap()/sync() (user, 04-12-2026: "apk me dikh rha
h but browser me nhi").

A new module, so it goes live without a restart; service_v10 is left exactly as it was.
"""

import frappe  # noqa: F401

from water_supply_om import wom_roles
from water_supply_om.service_v10 import *  # noqa: F401,F403  (whitelisted in service_v6 … service_v10, served from here too)
from water_supply_om.service_v10 import (  # noqa: F401
	NOT_ENTERED,
	_can_manage,
	_guard,
	_village_ids,
	bootstrap,
	sync,
)

wom_roles.apply()
