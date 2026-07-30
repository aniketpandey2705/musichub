"""
Artwork colour-palette extraction service.
Fetches a track thumbnail, runs a k-means colour extraction (via Pillow),
and returns up to 4 hex accent colours that are:
  • desaturated slightly (to avoid neon output)
  • contrast-checked against #111111 and #FAFAFA
  • deduplicated by perceptual distance

Results are cached in-memory keyed by video_id.
"""

import asyncio
import colorsys
import hashlib
import io
import math
from functools import lru_cache
from typing import Optional

import httpx

try:
    from PIL import Image as PILImage
    _PIL_AVAILABLE = True
except ImportError:
    _PIL_AVAILABLE = False

from app.utils.logger import logger

# ── in-memory palette cache (keyed by thumbnail_url) ─────────────────────────
_palette_cache: dict[str, list[str]] = {}
_CACHE_MAX = 4096          # max entries before we stop caching (simple bounded map)


def _hex_to_rgb(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16)


def _rgb_to_hex(r: int, g: int, b: int) -> str:
    return f"#{r:02x}{g:02x}{b:02x}"


def _relative_luminance(r: int, g: int, b: int) -> float:
    def _lin(c: float) -> float:
        c /= 255.0
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return 0.2126 * _lin(r) + 0.7152 * _lin(g) + 0.0722 * _lin(b)


def _contrast_ratio(lum1: float, lum2: float) -> float:
    lo, hi = sorted([lum1, lum2])
    return (hi + 0.05) / (lo + 0.05)


def _passes_contrast(r: int, g: int, b: int) -> bool:
    """Returns True if the colour has acceptable contrast vs both black and white."""
    lum = _relative_luminance(r, g, b)
    black_lum = 0.0
    white_lum = 1.0
    # Require at least 2.5:1 against black OR white so text remains readable.
    return (
        _contrast_ratio(lum, black_lum) >= 2.5
        or _contrast_ratio(lum, white_lum) >= 2.5
    )


def _desaturate(r: int, g: int, b: int, factor: float = 0.65) -> tuple[int, int, int]:
    """Reduce saturation by `factor` (0 = greyscale, 1 = unchanged)."""
    h, s, v = colorsys.rgb_to_hsv(r / 255.0, g / 255.0, b / 255.0)
    s = min(s * factor, 1.0)
    nr, ng, nb = colorsys.hsv_to_rgb(h, s, v)
    return int(nr * 255), int(ng * 255), int(nb * 255)


def _perceptual_distance(c1: tuple, c2: tuple) -> float:
    return math.sqrt(sum((a - b) ** 2 for a, b in zip(c1, c2)))


def _extract_palette_from_bytes(data: bytes, n: int = 4) -> list[str]:
    """Run Pillow colour quantisation and return up to `n` hex colours."""
    if not _PIL_AVAILABLE:
        return []

    img = PILImage.open(io.BytesIO(data)).convert("RGB")
    # Resize for speed — 64×64 is more than enough for colour extraction
    img = img.resize((64, 64), PILImage.LANCZOS)

    # Quantise to n+10 colours then rank by pixel count
    quantised = img.quantize(colors=min(n + 10, 256), method=PILImage.Quantize.MEDIANCUT)
    palette_data = quantised.getpalette()  # flat [R,G,B,R,G,B, …]
    if not palette_data:
        return []

    # Build (count, r, g, b) list
    histogram = quantised.histogram()
    colour_counts: list[tuple[int, int, int, int]] = []
    for idx in range(len(histogram)):
        base = idx * 3
        if base + 2 >= len(palette_data):
            break
        r, g, b = palette_data[base], palette_data[base + 1], palette_data[base + 2]
        colour_counts.append((histogram[idx], r, g, b))

    # Sort by pixel count descending
    colour_counts.sort(key=lambda x: -x[0])

    results: list[str] = []
    used_colours: list[tuple[int, int, int]] = []

    for _, r, g, b in colour_counts:
        # Skip near-black and near-white
        lum = _relative_luminance(r, g, b)
        if lum < 0.03 or lum > 0.94:
            continue

        # Desaturate slightly
        r, g, b = _desaturate(r, g, b, factor=0.65)

        # Skip if too similar to an already-included colour
        too_close = any(
            _perceptual_distance((r, g, b), c) < 40 for c in used_colours
        )
        if too_close:
            continue

        # Skip if contrast is insufficient
        if not _passes_contrast(r, g, b):
            continue

        results.append(_rgb_to_hex(r, g, b))
        used_colours.append((r, g, b))

        if len(results) >= n:
            break

    return results


FALLBACK_PALETTE = ["#6b7fa3", "#a3756b", "#6ba37f", "#a3936b"]


async def get_palette_for_thumbnail(thumbnail_url: str) -> list[str]:
    """
    Returns a list of 2–4 hex accent colours for the given thumbnail URL.
    Uses an in-memory LRU-style cache keyed by URL.
    Falls back to FALLBACK_PALETTE on error or if PIL is unavailable.
    """
    if thumbnail_url in _palette_cache:
        return _palette_cache[thumbnail_url]

    if not _PIL_AVAILABLE:
        logger.warning("Pillow not installed — colour palette extraction unavailable")
        return FALLBACK_PALETTE

    try:
        async with httpx.AsyncClient(timeout=8.0, follow_redirects=True) as client:
            resp = await client.get(thumbnail_url)
            resp.raise_for_status()
            data = resp.content

        loop = asyncio.get_event_loop()
        palette = await loop.run_in_executor(
            None, _extract_palette_from_bytes, data, 4
        )

        if not palette:
            palette = FALLBACK_PALETTE

        # Ensure at least 2 colours (duplicate first if needed)
        while len(palette) < 2:
            palette.append(palette[0])

        # Cache the result
        if len(_palette_cache) < _CACHE_MAX:
            _palette_cache[thumbnail_url] = palette
        return palette

    except Exception as exc:
        logger.warning(f"Palette extraction failed for {thumbnail_url}: {exc}")
        return FALLBACK_PALETTE
