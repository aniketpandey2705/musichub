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
