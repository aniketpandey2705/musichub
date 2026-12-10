from app.utils.error_messages import friendly_media_error


def test_friendly_media_error_maps_video_unavailable():
    assert "unavailable" in friendly_media_error(Exception("Video unavailable")).lower()
