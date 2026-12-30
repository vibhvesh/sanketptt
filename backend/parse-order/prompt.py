"""Prompt for the local Ollama order parser."""

from __future__ import annotations


def build_prompt(text: str, language: str, items: list[str]) -> str:
    shelf = "\n".join(f"- {name}" for name in items)
    return f"""You convert a shopper's spoken order into shelf items.
Use only names from this shelf list. Do not invent products.
Correct misspellings, plurals, Hindi/Gujarati/English mix, and quantities.
If a spoken word is not on the shelf, omit it.

Shelf items:
{shelf}

Language hint: {language or "en"}
Spoken order: {text}

Return JSON only, with this shape:
{{"orders":[{{"item":"<exact shelf name>","quantity":<number>,"unit":"<pcs|kg|g|litre|ml|pack>"}}]}}
"""
