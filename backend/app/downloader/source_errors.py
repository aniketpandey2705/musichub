from dataclasses import dataclass
from enum import StrEnum

from app.api.contract import ErrorCode


class SourceFailure(StrEnum):
    BOT_DETECTED = "BOT_DETECTED"
    RATE_LIMITED = "RATE_LIMITED"
    SOURCE_UNAVAILABLE = "SOURCE_UNAVAILABLE"
    NETWORK_ERROR = "NETWORK_ERROR"
    UNKNOWN_SOURCE_ERROR = "UNKNOWN_SOURCE_ERROR"
    AUTH_EXPIRED = "AUTH_EXPIRED"
    SOURCE_PARSE_ERROR = "SOURCE_PARSE_ERROR"


@dataclass(slots=True)
class SourceError(Exception):
    failure: SourceFailure
    message: str
    retryable: bool
    raw_message: str = ""

    def __str__(self) -> str:
        return self.message


def source_failure_to_error_code(failure: SourceFailure) -> ErrorCode:
    return ErrorCode(failure.value)


def classify_ytmusic_error(error: object) -> SourceError:
    from app.utils.logger import logger

    raw = str(error).strip()
    lower = raw.lower()

    # Detect Auth Expired / Token Invalid
    auth_markers = (
        "unauthorized",
        "invalid_grant",
        "token expired",
        "oauth",
        "401",
        "403 forbidden",
        "authentication failed",
        "cookie",
        "login required",
    )
    if any(marker in lower for marker in auth_markers) or "Unauthorized" in type(error).__name__:
        logger.critical(f"ALERT [ytmusicapi]: Authentication expired or invalid! Raw error: {raw}")
        return SourceError(
            SourceFailure.AUTH_EXPIRED,
            "YTMusic authentication has expired or is invalid.",
            retryable=False,
            raw_message=raw,
        )

    # Detect Rate Limited
    if "429" in lower or "rate limit" in lower or "too many requests" in lower:
        logger.warning(f"Warning [ytmusicapi]: Rate limit encountered: {raw}")
        return SourceError(
            SourceFailure.RATE_LIMITED,
            "YTMusic rate limit reached.",
            retryable=True,
            raw_message=raw,
        )

    # Detect Network Error
    network_markers = (
        "timed out",
        "timeout",
        "connection",
        "network",
        "dns",
        "connecterror",
        "readtimeout",
    )
    if any(marker in lower for marker in network_markers):
        logger.warning(f"Warning [ytmusicapi]: Network error: {raw}")
        return SourceError(
            SourceFailure.NETWORK_ERROR,
            "YTMusic network request failed.",
            retryable=True,
            raw_message=raw,
        )

    # Detect Parse Error (YouTube changed structural response or KeyError / TypeError during response parsing)
    parse_markers = ("keyerror", "typeerror", "indexerror", "jsondecodeerror", "parse error", "element not found")
    if any(marker in lower for marker in parse_markers) or isinstance(error, (KeyError, TypeError, IndexError)):
        logger.error(f"Error [ytmusicapi]: Source parse error encountered (response schema mismatch): {raw}")
        return SourceError(
            SourceFailure.SOURCE_PARSE_ERROR,
            "YTMusic response parser error. YouTube schema may have changed.",
            retryable=False,
            raw_message=raw,
        )

    return SourceError(
        SourceFailure.UNKNOWN_SOURCE_ERROR,
        "YTMusic returned an unexpected error.",
        retryable=True,
        raw_message=raw,
    )


def classify_source_error(error: object) -> SourceError:

    raw = str(error).strip()
    lower = raw.lower()

    bot_markers = (
        "confirm you're not a bot",
        "captcha",
        "unusual traffic",
        "automated queries",
        "cookies stale",
    )
    if any(marker in lower for marker in bot_markers):
        return SourceError(
            SourceFailure.BOT_DETECTED,
            "Source bot detection is active.",
            retryable=True,
            raw_message=raw,
        )

    if "429" in lower or "too many requests" in lower or "rate limit" in lower:
        return SourceError(
            SourceFailure.RATE_LIMITED,
            "Source rate limit reached.",
            retryable=True,
            raw_message=raw,
        )

    unavailable_markers = (
        "private video",
        "video unavailable",
        "has been removed",
        "this video is unavailable",
        "this video is not available",
        "not available",
        "not available in your country",
        "copyright",
        "blocked",
        "age-restricted",
        "members-only",
        "sign in to confirm",
        "join this channel",
    )
    if any(marker in lower for marker in unavailable_markers):
        return SourceError(
            SourceFailure.SOURCE_UNAVAILABLE,
            "Source track is unavailable.",
            retryable=False,
            raw_message=raw,
        )

    network_markers = (
        "timed out",
        "timeout",
        "temporary failure",
        "connection reset",
        "connection aborted",
        "network",
        "dns",
    )
    if any(marker in lower for marker in network_markers):
        return SourceError(
            SourceFailure.NETWORK_ERROR,
            "Source network request failed.",
            retryable=True,
            raw_message=raw,
        )

    return SourceError(
        SourceFailure.UNKNOWN_SOURCE_ERROR,
        "Source returned an unexpected error.",
        retryable=True,
        raw_message=raw,
    )
