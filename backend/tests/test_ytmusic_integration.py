import pytest
from unittest.mock import MagicMock, patch

from app.downloader.source_errors import (
    SourceError,
    SourceFailure,
    classify_ytmusic_error,
)
from app.services.ytmusic import (
    verify_ytmusic_startup,
    search_ytmusic_songs,
    _extract_best_thumbnail,
    _parse_duration_seconds,
)


def test_parse_duration_seconds():
    assert _parse_duration_seconds("03:45") == 225
    assert _parse_duration_seconds("01:02:03") == 3723
    assert _parse_duration_seconds(None) == 0
    assert _parse_duration_seconds("invalid") == 0


def test_extract_best_thumbnail():
    thumbs = [
        {"url": "http://img/small.jpg=w120-h120", "width": 120},
        {"url": "http://img/large.jpg=w540-h540", "width": 540},
    ]
    assert _extract_best_thumbnail(thumbs) == "http://img/large.jpg"
    assert _extract_best_thumbnail([]) == ""


def test_classify_ytmusic_error_auth_expired():
    err = Exception("Unauthorized: Invalid OAuth token")
    classified = classify_ytmusic_error(err)
    assert classified.failure == SourceFailure.AUTH_EXPIRED
    assert classified.retryable is False


def test_classify_ytmusic_error_rate_limited():
    err = Exception("HTTP 429: Too Many Requests")
    classified = classify_ytmusic_error(err)
    assert classified.failure == SourceFailure.RATE_LIMITED
    assert classified.retryable is True


def test_classify_ytmusic_error_parse_error():
    err = KeyError("contents")
    classified = classify_ytmusic_error(err)
    assert classified.failure == SourceFailure.SOURCE_PARSE_ERROR
    assert classified.retryable is False


def test_classify_ytmusic_error_network_error():
    err = Exception("Connection timed out")
    classified = classify_ytmusic_error(err)
    assert classified.failure == SourceFailure.NETWORK_ERROR
    assert classified.retryable is True


def test_ytmusic_startup_check_success():
    with patch("app.services.ytmusic.get_ytmusic_client") as mock_get_client:
        mock_client = MagicMock()
        mock_client.search.return_value = [{"videoId": "abc12345"}]
        mock_get_client.return_value = mock_client

        assert verify_ytmusic_startup() is True
        mock_client.search.assert_called_once_with("test", limit=1, filter="songs")


def test_ytmusic_startup_check_failure():
    with patch("app.services.ytmusic.get_ytmusic_client") as mock_get_client, patch("app.services.ytmusic.YTMusic") as mock_yt_cls:
        mock_client = MagicMock()
        mock_client.search.side_effect = Exception("Unauthorized: 401 token expired")
        mock_get_client.return_value = mock_client

        fallback_client = MagicMock()
        fallback_client.search.side_effect = Exception("Network down")
        mock_yt_cls.return_value = fallback_client

        assert verify_ytmusic_startup() is False



def test_search_ytmusic_songs_mapping():
    mock_raw = [
        {
            "videoId": "vid_123",
            "title": "Song Title",
            "artists": [{"name": "Artist 1"}, {"name": "Artist 2"}],
            "album": {"name": "Album One"},
            "thumbnails": [{"url": "http://img.jpg=w540-h540", "width": 540}],
            "duration": "03:30",
            "duration_seconds": 210,
        }
    ]
    with patch("app.services.ytmusic.get_ytmusic_client") as mock_get_client:
        mock_client = MagicMock()
        mock_client.search.return_value = mock_raw
        mock_get_client.return_value = mock_client

        res = search_ytmusic_songs("test query", limit=10)
        assert len(res) == 1
        song = res[0]
        assert song["id"] == "vid_123"
        assert song["title"] == "Song Title"
        assert song["channel"] == "Artist 1, Artist 2"
        assert song["album_name"] == "Album One"
        assert song["thumbnail_url"] == "http://img.jpg"
        assert song["duration"] == 210
        assert song["webpage_url"] == "https://youtube.com/watch?v=vid_123"


def test_search_service_fallback_on_ytmusic_error():
    import asyncio
    from app.services.search_service import search

    async def _run():
        mock_db = MagicMock()
        fallback_raw = [{
            "id": "fallback_vid",
            "title": "Fallback Track",
            "channel": "Fallback Channel",
            "duration": 180,
            "webpage_url": "https://youtube.com/watch?v=fallback_vid"
        }]
        with (
            patch("app.services.search_service.search_ytmusic_songs", side_effect=Exception("Unauthorized: OAuth token expired")),
            patch("app.services.search_service._search_youtube_api", return_value=fallback_raw) as mock_yt_api,
            patch("app.services.search_service.get_cache", return_value=None),
            patch("app.services.search_service.set_cache", return_value=None),
            patch("app.services.search_service.get_palette_for_thumbnail", return_value=["#111111", "#222222"]),
        ):
            response = await search("fallback query", limit=5, db=mock_db)
            assert len(response.results) == 1
            assert response.results[0].video_id == "fallback_vid"
            mock_yt_api.assert_called_once()

    asyncio.run(_run())



