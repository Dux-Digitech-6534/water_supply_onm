"""Reads the number on a meter photo with Claude, so the page can fill in the reading (the user checks it before saving).

Model, API key and the on/off switch are in WOM Settings ("AI meter reading"). A new module, so it goes live without a restart.
"""

import base64
import io
import json

import frappe
from frappe import _

from water_supply_om.service_v3 import _guard

LONG_EDGE = 1568  # larger photos are scaled down: same reading, fewer image tokens
FALLBACK_BETA = "server-side-fallback-2026-07-01"
PROMPT = (
	"This is a photo of a meter at a water supply scheme: {meter}.\n"
	"Read the meter's main cumulative register (the running total, not the flow rate, date, serial number or meter number). "
	"Give the number exactly as the register shows it, digits only, with a decimal point only if the register shows one. "
	"If a digit is rolling between two numbers, use the lower one. "
	"In unit_on_meter give the unit printed next to the register (for example KL, m3, kWh), or an empty string. "
	"If the register cannot be read, or the photo is not a meter, set readable to false, reading to an empty string, "
	"and say why in note (one short sentence)."
)
SCHEMA = {
	"type": "object",
	"properties": {
		"readable": {"type": "boolean"},
		"reading": {"type": "string"},
		"unit_on_meter": {"type": "string"},
		"note": {"type": "string"},
	},
	"required": ["readable", "reading", "unit_on_meter", "note"],
	"additionalProperties": False,
}


def _off(msg):
	return {"ok": False, "msg": msg}


def _image(file_url):
	f = frappe.get_doc("File", {"file_url": file_url})
	if not f.has_permission("read"):
		frappe.throw(_("Not permitted to read this photo."), frappe.PermissionError)
	from PIL import Image, ImageOps

	img = ImageOps.exif_transpose(Image.open(io.BytesIO(f.get_content()))).convert("RGB")
	img.thumbnail((LONG_EDGE, LONG_EDGE))
	out = io.BytesIO()
	img.save(out, format="JPEG", quality=85)
	return base64.standard_b64encode(out.getvalue()).decode("utf-8")


def _ask(client, model, data, meter):
	req = dict(
		model=model,
		max_tokens=16000,
		output_config={"effort": "low", "format": {"type": "json_schema", "schema": SCHEMA}},
		messages=[{"role": "user", "content": [
			{"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": data}},
			{"type": "text", "text": PROMPT.format(meter=meter or "flow meter")},
		]}],
	)
	import anthropic

	try:
		return client.beta.messages.create(betas=[FALLBACK_BETA], fallbacks="default", **req)
	except anthropic.BadRequestError as e:
		# a model without server-side fallbacks rejects the parameter: ask again without it
		if "fallback" not in str(e.message).lower():
			raise
		return client.messages.create(**req)


@frappe.whitelist()
def read_meter(file_url, meter=None):
	_guard()
	s = frappe.get_single("WOM Settings")
	meta = frappe.get_meta("WOM Settings")
	if not meta.has_field("ai_read_enabled") or not s.get("ai_read_enabled"):
		return _off("")  # AI read is switched off: the page just waits for a typed reading
	key = s.get_password("ai_api_key", raise_exception=False)
	if not key or not s.get("ai_model"):
		return _off(_("AI read: add the API key and model in WOM Settings."))
	try:
		import anthropic
	except ImportError:
		return _off(_("AI read: the anthropic package is not installed on the server."))

	try:
		res = _ask(anthropic.Anthropic(api_key=key, timeout=90, max_retries=1), s.ai_model, _image(file_url), meter)
	except anthropic.AuthenticationError:
		return _off(_("AI read: the API key in WOM Settings was not accepted."))
	except anthropic.RateLimitError:
		return _off(_("AI read: too many requests just now. Type the reading or try again."))
	except anthropic.APIConnectionError:
		return _off(_("AI read: the server could not reach the AI service. Type the reading."))
	except anthropic.APIStatusError as e:
		frappe.log_error("WOM AI meter read", f"{e.status_code}: {e.message}")
		return _off(_("AI read failed ({0}). Type the reading.").format(e.status_code))
	except (OSError, ValueError):
		return _off(_("AI read: this file could not be opened as a photo."))

	if res.stop_reason == "refusal":
		return _off(_("AI read: the photo was not read. Type the reading."))
	text = next((b.text for b in res.content if b.type == "text"), "")
	try:
		out = json.loads(text)
	except ValueError:
		return _off(_("AI read: no reading came back. Type the reading."))
	digits = "".join(ch for ch in out.get("reading") or "" if ch.isdigit() or ch == ".")
	try:
		value = float(digits) if out.get("readable") and digits else None
	except ValueError:
		value = None
	return {
		"ok": value is not None,
		"reading": value,
		"unit": (out.get("unit_on_meter") or "").strip(),
		"msg": (out.get("note") or "").strip() if value is None else "",
	}
