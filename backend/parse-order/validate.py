"""Validate and repair model output against the shelf list."""

from __future__ import annotations

import json
import re
from typing import Any

from catalog import match_catalog_name, normalize

UNIT_WORDS = {
    "kg": "kg",
    "kilo": "kg",
    "g": "g",
    "gram": "g",
    "grams": "g",
    "l": "litre",
    "lt": "litre",
    "litre": "litre",
    "liter": "litre",
    "litres": "litre",
    "liters": "litre",
    "ml": "ml",
    "pcs": "pcs",
    "pc": "pcs",
    "piece": "pcs",
    "pieces": "pcs",
    "pack": "pack",
    "packet": "pack",
}


def extract_json(raw: str) -> dict[str, Any]:
    text = str(raw or "").strip()
    if not text:
        return {"orders": []}
    try:
        data = json.loads(text)
        return data if isinstance(data, dict) else {"orders": []}
    except json.JSONDecodeError:
        match = re.search(r"\{.*\}", text, re.S)
        if not match:
            return {"orders": []}
        try:
            data = json.loads(match.group(0))
            return data if isinstance(data, dict) else {"orders": []}
        except json.JSONDecodeError:
            return {"orders": []}


def spoken_quantity_and_unit(text: str) -> tuple[float | None, str | None]:
    lowered = normalize(text)
    quantity = None
    unit = None
    number = re.search(r"(\d+(?:\.\d+)?)", lowered)
    if number:
        quantity = float(number.group(1))
    else:
        words = {"a": 1, "an": 1, "one": 1, "two": 2, "three": 3, "four": 4, "five": 5}
        for word, value in words.items():
            if re.search(rf"\b{word}\b", lowered):
                quantity = float(value)
                break
    for token, mapped in UNIT_WORDS.items():
        if re.search(rf"\b{token}\b", lowered):
            unit = mapped
            break
    return quantity, unit


def validate_orders(payload: dict[str, Any], items: list[str], spoken_text: str) -> list[dict[str, Any]]:
    rows = payload.get("orders") if isinstance(payload, dict) else None
    if not isinstance(rows, list):
        rows = []
    repaired: list[dict[str, Any]] = []
    seen: set[str] = set()
    default_quantity, default_unit = spoken_quantity_and_unit(spoken_text)

    candidates = list(rows)
    if not candidates:
        # The model dropped everything. Recover shelf items directly from the transcript.
        matched = match_catalog_name(spoken_text, items)
        if matched:
            candidates = [{"item": matched, "quantity": default_quantity or 1, "unit": default_unit or "pcs"}]

    for row in candidates:
        if not isinstance(row, dict):
            continue
        spoken_name = str(row.get("item") or row.get("name") or "").strip()
        catalog_name = match_catalog_name(spoken_name, items) or match_catalog_name(spoken_text, items)
        if not catalog_name or catalog_name in seen:
            continue
        quantity = row.get("quantity", default_quantity or 1)
        try:
            quantity = float(quantity)
        except (TypeError, ValueError):
            quantity = float(default_quantity or 1)
        if quantity <= 0:
            quantity = 1.0
        unit = str(row.get("unit") or default_unit or "pcs").strip() or "pcs"
        unit = UNIT_WORDS.get(normalize(unit), unit)
        repaired.append({"item": catalog_name, "quantity": quantity if quantity % 1 else int(quantity), "unit": unit})
        seen.add(catalog_name)

    # If the model copied a spoken name that did not match, still try the transcript.
    if not repaired:
        matched = match_catalog_name(spoken_text, items)
        if matched:
            quantity = default_quantity or 1
            repaired.append({
                "item": matched,
                "quantity": quantity if quantity % 1 else int(quantity),
                "unit": default_unit or "pcs",
            })
    return repaired
