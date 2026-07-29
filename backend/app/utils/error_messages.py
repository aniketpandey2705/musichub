def friendly_media_error(error: object) -> str:
    message = str(error).strip()
    lower = message.lower()

    if "private video" in lower or "video unavailable" in lower or "unavailable" in lower:
        return "This video is unavailable. Try another result or open it on YouTube to confirm access."
    if "sign in" in lower or "age-restricted" in lower or "confirm your age" in lower:
        return "YouTube is requiring sign-in for this video, so MusicHub cannot access it."
    if "429" in lower or "too many requests" in lower or "rate" in lower:
        return "YouTube is rate limiting requests. Try again shortly."
    if "copyright" in lower or "blocked" in lower:
        return "This video is blocked for playback or download in the current region."
    if "ffmpeg" in lower:
        return "Audio conversion failed. Check that FFmpeg is installed and available."
    if "cancel" in lower:
        return "Cancelled by user."
    if "network" in lower or "timed out" in lower or "timeout" in lower:
        return "The network request timed out. Check your connection and try again."
    if not message:
        return "Something went wrong while talking to YouTube. Try again."
    return "YouTube returned an error for this track. Try another result or try again shortly."
