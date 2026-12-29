"""Water Supply O&M mobile app, version 3: boot() is mobile_v1.boot() plus

- one more module, the WTP lab report, so the phone can open the lab's daily Analysis Report under WTP. The report
  itself is the desk page's own (lab_v1 / lab_v2 / lab_v3), so a report saved on a phone is the record the browser
  shows. Who may enter it follows the DocType permission, as every other module does.
- the Water Quality headings, taken from the DocType's own field labels, so a unit changed there (Customize Form)
  shows on the phone too — nothing is written in the page (user, 03-12-2026).

The save methods stay in mobile_v1. A new module, so it goes live without a restart.
"""

import frappe

from water_supply_om import mobile_v1

LAB = "WOM Lab Report"
WQ = "WOM Water Quality Test"
WQ_FIELDS = {"ph": "raw_ph", "tu": "raw_turbidity", "cl": "raw_chlorine"}


@frappe.whitelist()
def boot(date=None):
	out = mobile_v1.boot(date)
	out["modules"]["lab"] = bool(frappe.has_permission(LAB, "create"))
	m = frappe.get_meta(WQ)
	out["wq_labels"] = {k: m.get_label(f) for k, f in WQ_FIELDS.items()}
	return out
