from __future__ import annotations

import calendar
import datetime
from collections import Counter, defaultdict
from typing import Any, Dict, List, Optional, Tuple

from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.models import PlayEvent, SearchHistory, Track, TrackHighlight

WEEKDAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]


def _format_timestamp(seconds: int) -> str:
    s = max(0, int(seconds or 0))
    return f"{s // 60}:{s % 60:02d}"


def _resolve_period_window(
    period: str, value: Optional[str]
) -> Tuple[str, str, str, Optional[datetime.datetime], Optional[datetime.datetime]]:
    now = datetime.datetime.utcnow()
    p = (period or "month").lower().strip()
    if p == "all":
        return "all", "all", "All Time", None, None

    if p == "year":
        try:
            year = int(value) if value else now.year
        except ValueError:
            year = now.year
        year = max(2020, min(2100, year))
        start = datetime.datetime(year, 1, 1)
        end = datetime.datetime(year + 1, 1, 1)
        return "year", str(year), str(year), start, end

    # default: month
    year, month = now.year, now.month
    if value and "-" in value:
        parts = value.split("-", 1)
        try:
            y = int(parts[0])
            m = int(parts[1])
            if 2020 <= y <= 2100 and 1 <= m <= 12:
                year, month = y, m
        except ValueError:
            pass
    start = datetime.datetime(year, month, 1)
    if month == 12:
        end = datetime.datetime(year + 1, 1, 1)
    else:
        end = datetime.datetime(year, month + 1, 1)
    label = f"{calendar.month_name[month]} {year}"
    return "month", f"{year:04d}-{month:02d}", label, start, end


def _clock_persona(peak_hour: int) -> Dict[str, str]:
    if 0 <= peak_hour < 5:
        return {"title": "Certified 2am Menace", "tagline": "Sleep schedule? Never heard of her."}
    if 5 <= peak_hour < 11:
        return {"title": "Morning Coffee DJ", "tagline": "Functioning purely on caffeine and choruses."}
    if 11 <= peak_hour < 17:
        return {"title": "Afternoon Desk Drummer", "tagline": "Pretending to be productive with great acoustics."}
    if 17 <= peak_hour < 21:
        return {"title": "Golden Hour Main Character", "tagline": "Every commute felt like a movie trailer."}
    return {"title": "Late-Night Overthinker", "tagline": "The lights went down and the volume went up."}


def _listening_persona(
    discovery_ratio: float, skip_rate: float, peak_hour: int, max_single_day: int
) -> Dict[str, str]:
    if max_single_day >= 10:
        return {
            "title": "The Loop Goblin",
            "tagline": "You found one song and refused to let it leave the house.",
        }
    if skip_rate >= 0.35:
        return {
            "title": "The Aux Perfectionist",
            "tagline": "No song was safe in its first 15 seconds.",
        }
    if discovery_ratio >= 0.7:
        return {
            "title": "The Genre Tourist",
            "tagline": "Rarely heard the same track twice. Restless ears.",
        }
    if 0 <= peak_hour < 5:
        return {
            "title": "The Midnight Archivist",
            "tagline": "Your real listening hours start when normal people sleep.",
        }
    return {
        "title": "The Reliable Audiophile",
        "tagline": "Balanced taste, steady replays, suspiciously good vibes.",
    }


def _longest_streak(day_set: set[datetime.date]) -> int:
    if not day_set:
        return 0
    sorted_days = sorted(day_set)
    best = 1
    current = 1
    for i in range(1, len(sorted_days)):
        if (sorted_days[i] - sorted_days[i - 1]).days == 1:
            current += 1
            if current > best:
                best = current
        else:
            current = 1
    return best


async def get_wrapped_stats(
    db: AsyncSession,
    user_id,
    period: str = "month",
    value: Optional[str] = None,
) -> Dict[str, Any]:
    norm_period, norm_value, label, start_dt, end_dt = _resolve_period_window(period, value)

    # 1. Play events joined with tracks
    play_stmt = (
        select(PlayEvent, Track)
        .join(Track, PlayEvent.track_id == Track.id)
        .where(PlayEvent.user_id == user_id)
        .order_by(PlayEvent.played_at.asc())
    )
    if start_dt and end_dt:
        play_stmt = play_stmt.where(PlayEvent.played_at >= start_dt, PlayEvent.played_at < end_dt)

    play_rows = (await db.execute(play_stmt)).all()

    total_plays = len(play_rows)
    total_skips = 0
    qualified_plays = 0
    total_seconds = 0

    track_plays: Counter[str] = Counter()
    track_seconds: defaultdict[str, int] = defaultdict(int)
    track_meta: Dict[str, Track] = {}

    artist_plays: Counter[str] = Counter()
    artist_seconds: defaultdict[str, int] = defaultdict(int)
    artist_thumb: Dict[str, str] = {}

    hourly = [0] * 24
    weekday_counts = [0] * 7
    active_days: set[datetime.date] = set()
    daily_track_counts: Counter[Tuple[str, str]] = Counter()
    context_counts: Counter[str] = Counter()

    first_track_payload: Optional[Dict[str, Any]] = None

    for idx, (ev, track) in enumerate(play_rows):
        track_meta[track.id] = track

        if idx == 0:
            first_track_payload = {
                "video_id": track.id,
                "title": track.title,
                "channel": track.channel,
                "thumbnail_url": track.thumbnail_url,
                "played_at": ev.played_at.isoformat() if ev.played_at else None,
            }

        # Use real listened_seconds when tracked; fallback to track.duration for legacy events
        raw_listened = int(ev.listened_seconds or 0)
        eff_seconds = raw_listened if raw_listened > 0 else max(0, int(track.duration or 0))
        is_skip = bool(ev.skipped) or (raw_listened > 0 and raw_listened < 20 and not ev.completed)

        if is_skip:
            total_skips += 1
        else:
            qualified_plays += 1

        total_seconds += eff_seconds
        track_plays[track.id] += 1
        track_seconds[track.id] += eff_seconds

        artist_name = (track.channel or "Unknown Artist").strip()
        artist_plays[artist_name] += 1
        artist_seconds[artist_name] += eff_seconds
        if artist_name not in artist_thumb and track.thumbnail_url:
            artist_thumb[artist_name] = track.thumbnail_url

        context_counts[(ev.context or "app").strip() or "app"] += 1

        if ev.played_at:
            local_dt = ev.played_at
            if ev.tz_offset_min is not None:
                local_dt = ev.played_at + datetime.timedelta(minutes=ev.tz_offset_min)
            hourly[local_dt.hour] += 1
            weekday_counts[local_dt.weekday()] += 1
            day_date = local_dt.date()
            active_days.add(day_date)
            daily_track_counts[(track.id, day_date.isoformat())] += 1

    # Top tracks (sorted by real listening time first, then play count)
    top_tracks: List[Dict[str, Any]] = []
    for tid, secs in sorted(
        track_seconds.items(), key=lambda kv: (kv[1], track_plays[kv[0]]), reverse=True
    )[:10]:
        t = track_meta[tid]
        count = track_plays[tid]
        share = round((secs / total_seconds) * 100, 1) if total_seconds > 0 else 0.0
        top_tracks.append(
            {
                "video_id": t.id,
                "title": t.title,
                "channel": t.channel,
                "thumbnail_url": t.thumbnail_url,
                "duration": t.duration,
                "play_count": count,
                "listened_seconds": secs,
                "listened_minutes": round(secs / 60, 1),
                "share_percent": share,
            }
        )

    # Top artists
    top_artists: List[Dict[str, Any]] = []
    for artist, secs in sorted(
        artist_seconds.items(), key=lambda kv: (kv[1], artist_plays[kv[0]]), reverse=True
    )[:10]:
        count = artist_plays[artist]
        share = round((secs / total_seconds) * 100, 1) if total_seconds > 0 else 0.0
        top_artists.append(
            {
                "artist": artist,
                "play_count": count,
                "listened_seconds": secs,
                "listened_minutes": round(secs / 60, 1),
                "thumbnail_url": artist_thumb.get(artist),
                "share_percent": share,
            }
        )

    # Obsession (most replays of one song in a single day)
    obsession: Optional[Dict[str, Any]] = None
    max_single_day = 0
    if daily_track_counts:
        (obs_tid, obs_day), obs_count = daily_track_counts.most_common(1)[0]
        max_single_day = obs_count
        t = track_meta[obs_tid]
        obsession = {
            "video_id": t.id,
            "title": t.title,
            "channel": t.channel,
            "thumbnail_url": t.thumbnail_url,
            "day": obs_day,
            "count": obs_count,
        }

    peak_hour = hourly.index(max(hourly)) if any(hourly) else 20
    peak_weekday_idx = weekday_counts.index(max(weekday_counts)) if any(weekday_counts) else 4
    unique_tracks = len(track_plays)
    unique_artists = len(artist_plays)
    discovery_ratio = round(unique_tracks / total_plays, 2) if total_plays > 0 else 0.0
    skip_rate = round(total_skips / total_plays, 2) if total_plays > 0 else 0.0

    # 2. Top search query in period
    search_stmt = select(SearchHistory.query).where(SearchHistory.user_id == user_id)
    if start_dt and end_dt:
        search_stmt = search_stmt.where(SearchHistory.created_at >= start_dt, SearchHistory.created_at < end_dt)
    search_rows = (await db.execute(search_stmt)).scalars().all()
    top_search: Optional[Dict[str, Any]] = None
    if search_rows:
        cleaned = [q.strip().lower() for q in search_rows if q and q.strip()]
        if cleaned:
            q_text, q_count = Counter(cleaned).most_common(1)[0]
            top_search = {"query": q_text, "count": q_count}

    # 3. TrackHighlight showcase (Audixel exclusive!)
    hl_stmt = (
        select(TrackHighlight, Track)
        .join(Track, TrackHighlight.track_id == Track.id)
        .where(TrackHighlight.user_id == user_id)
        .order_by(desc(TrackHighlight.created_at))
    )
    if start_dt and end_dt:
        hl_stmt = hl_stmt.where(TrackHighlight.created_at >= start_dt, TrackHighlight.created_at < end_dt)
    hl_rows = (await db.execute(hl_stmt)).all()

    highlights_list: List[Dict[str, Any]] = []
    for hl, t in hl_rows[:5]:
        highlights_list.append(
            {
                "track_id": t.id,
                "title": t.title,
                "channel": t.channel,
                "thumbnail_url": t.thumbnail_url,
                "duration": t.duration,
                "timestamp": hl.timestamp,
                "timestamp_label": _format_timestamp(hl.timestamp),
                "created_at": hl.created_at.isoformat() if hl.created_at else None,
            }
        )

    favorite_highlight = highlights_list[0] if highlights_list else None

    return {
        "period": norm_period,
        "value": norm_value,
        "label": label,
        "total_plays": total_plays,
        "qualified_plays": qualified_plays,
        "total_skips": total_skips,
        "total_seconds": total_seconds,
        "total_minutes": round(total_seconds / 60, 1),
        "total_hours": round(total_seconds / 3600, 1),
        "unique_tracks": unique_tracks,
        "unique_artists": unique_artists,
        "active_days": len(active_days),
        "longest_streak_days": _longest_streak(active_days),
        "discovery_ratio": discovery_ratio,
        "skip_rate": skip_rate,
        "top_tracks": top_tracks,
        "top_artists": top_artists,
        "hourly_activity": hourly,
        "peak_hour": peak_hour,
        "peak_weekday": WEEKDAY_NAMES[peak_weekday_idx],
        "clock_persona": _clock_persona(peak_hour),
        "listening_persona": _listening_persona(discovery_ratio, skip_rate, peak_hour, max_single_day),
        "obsession": obsession,
        "first_track": first_track_payload,
        "context_breakdown": dict(context_counts),
        "top_search": top_search,
        "favorite_highlight": favorite_highlight,
        "highlights": highlights_list,
        "total_highlights": len(hl_rows),
    }
