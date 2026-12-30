"""Shelf matching helpers for the parse-order service."""

from __future__ import annotations

import re
from typing import Iterable


def normalize(text: str) -> str:
    return re.sub(r"\s+", " ", str(text or "").strip().lower())


def damerau_levenshtein(left: str, right: str) -> int:
    a, b = left, right
    if a == b:
        return 0
    rows, cols = len(a) + 1, len(b) + 1
    dist = [[0] * cols for _ in range(rows)]
    for i in range(rows):
        dist[i][0] = i
    for j in range(cols):
        dist[0][j] = j
    for i in range(1, rows):
        for j in range(1, cols):
            cost = 0 if a[i - 1] == b[j - 1] else 1
            dist[i][j] = min(dist[i - 1][j] + 1, dist[i][j - 1] + 1, dist[i - 1][j - 1] + cost)
            if i > 1 and j > 1 and a[i - 1] == b[j - 2] and a[i - 2] == b[j - 1]:
                dist[i][j] = min(dist[i][j], dist[i - 2][j - 2] + 1)
    return dist[-1][-1]


def tokens(text: str) -> list[str]:
    return re.findall(r"[a-z]+|[\u0900-\u097F]+|[\u0A80-\u0AFF]+", normalize(text))


def catalog_index(items: Iterable[str]) -> list[str]:
    names = []
    for item in items:
        name = str(item or "").strip()
        if name:
            names.append(name)
    return names


def match_catalog_name(spoken: str, items: Iterable[str]) -> str | None:
    """Map a spoken or misspelled name onto one catalog item."""
    needle = normalize(spoken)
    if not needle:
        return None
    catalog = catalog_index(items)
    for name in catalog:
        if normalize(name) == needle:
            return name
    for name in catalog:
        catalog_tokens = tokens(name)
        spoken_tokens = tokens(needle)
        if any(token in catalog_tokens or token.rstrip("s") in {t.rstrip("s") for t in catalog_tokens} for token in spoken_tokens):
            return name
        if any(token in needle for token in catalog_tokens if len(token) >= 4):
            return name
    best_name = None
    best_distance = 99
    for name in catalog:
        for catalog_token in tokens(name) or [normalize(name)]:
            for spoken_token in tokens(needle) or [needle]:
                if len(catalog_token) < 4 or len(spoken_token) < 4:
                    continue
                distance = damerau_levenshtein(spoken_token, catalog_token)
                limit = 1 if max(len(spoken_token), len(catalog_token)) < 6 else 2
                if distance <= limit and distance < best_distance:
                    best_distance = distance
                    best_name = name
    return best_name
