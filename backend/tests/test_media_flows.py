import pytest

from app.utils.error_messages import friendly_media_error
from app.downloader.ytdlp_client import _build_download_opts


def test_friendly_media_error_maps_video_unavailable():
    assert "unavailable" in friendly_media_error(Exception("Video unavailable")).lower()


def test_download_opts_checks_cancel_before_progress_callback():
    called = False

    def progress_hook(_: dict) -> None:
        nonlocal called
        called = True

    opts = _build_download_opts(
        download_id="job",
        fmt="webm",
        progress_hook=progress_hook,
        out_dir=__import__("pathlib").Path("."),
        cancel_checker=lambda: True,
    )

    with pytest.raises(Exception):
        opts["progress_hooks"][0]({"status": "downloading"})
    assert called is False


@pytest.mark.anyio
async def test_stream_audio_excludes_content_length():
    from unittest.mock import AsyncMock, MagicMock, patch
    from fastapi import Request
    from app.api.player import stream_audio

    mock_resp = AsyncMock()
    mock_resp.status_code = 200
    mock_resp.headers = {
        "Content-Type": "audio/webm",
        "Content-Length": "10485760",
        "Accept-Ranges": "bytes",
    }
    
    async def fake_aiter_bytes(chunk_size=8192):
        yield b"audio_chunk_1"
        yield b"audio_chunk_2"

    mock_resp.aiter_bytes = fake_aiter_bytes

    mock_client = MagicMock()
    mock_client.build_request.return_value = MagicMock()
    mock_client.send = AsyncMock(return_value=mock_resp)

    mock_request = MagicMock(spec=Request)
    mock_request.headers = {}

    with (
        patch("app.api.player.get_stream_url", AsyncMock(return_value="https://googlevideo.com/stream")),
        patch("app.api.player.get_http_client", return_value=mock_client),
    ):
        response = await stream_audio(video_id="test_vid", request=mock_request)
        assert response.status_code == 200
        assert "content-length" not in response.headers
        assert response.headers.get("content-type") == "audio/webm"
        assert response.headers.get("accept-ranges") == "bytes"

