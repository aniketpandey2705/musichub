from enum import StrEnum
from typing import Any
from uuid import uuid4

from fastapi import HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.utils.logger import logger


class ErrorCode(StrEnum):
    VALIDATION_ERROR = "VALIDATION_ERROR"
    NOT_AUTHENTICATED = "NOT_AUTHENTICATED"
    FORBIDDEN = "FORBIDDEN"
    NOT_FOUND = "NOT_FOUND"
    CONFLICT = "CONFLICT"
    RATE_LIMITED = "RATE_LIMITED"
    BOT_DETECTED = "BOT_DETECTED"
    SOURCE_UNAVAILABLE = "SOURCE_UNAVAILABLE"
    NETWORK_ERROR = "NETWORK_ERROR"
    UNKNOWN_SOURCE_ERROR = "UNKNOWN_SOURCE_ERROR"
    INTERNAL_ERROR = "INTERNAL_ERROR"
    AUTH_EXPIRED = "AUTH_EXPIRED"
    SOURCE_PARSE_ERROR = "SOURCE_PARSE_ERROR"


ERROR_MESSAGES: dict[ErrorCode, str] = {
    ErrorCode.VALIDATION_ERROR: "Some request fields are invalid.",
    ErrorCode.NOT_AUTHENTICATED: "Please sign in to continue.",
    ErrorCode.FORBIDDEN: "You do not have permission to do that.",
    ErrorCode.NOT_FOUND: "The requested item was not found.",
    ErrorCode.CONFLICT: "This request conflicts with the current state.",
    ErrorCode.RATE_LIMITED: "Too many requests. Please wait a moment and try again.",
    ErrorCode.BOT_DETECTED: "We're having trouble reaching this source right now. Trying again shortly.",
    ErrorCode.SOURCE_UNAVAILABLE: "This track is unavailable. Try another result.",
    ErrorCode.NETWORK_ERROR: "The network request failed. Check your connection and try again.",
    ErrorCode.UNKNOWN_SOURCE_ERROR: "The source returned an unexpected error. Try again shortly.",
    ErrorCode.INTERNAL_ERROR: "Something went wrong. Please try again.",
    ErrorCode.AUTH_EXPIRED: "Source authentication is invalid or expired.",
    ErrorCode.SOURCE_PARSE_ERROR: "Failed to parse source response structure.",
}

RETRYABLE_ERRORS: set[ErrorCode] = {
    ErrorCode.RATE_LIMITED,
    ErrorCode.BOT_DETECTED,
    ErrorCode.NETWORK_ERROR,
    ErrorCode.UNKNOWN_SOURCE_ERROR,
}



class APIError(HTTPException):
    def __init__(
        self,
        code: ErrorCode,
        status_code: int,
        message: str | None = None,
        retryable: bool | None = None,
        details: Any = None,
    ) -> None:
        super().__init__(status_code=status_code, detail=message or ERROR_MESSAGES[code])
        self.code = code
        self.message = message or ERROR_MESSAGES[code]
        self.retryable = code in RETRYABLE_ERRORS if retryable is None else retryable
        self.details = details


def success(data: Any = None, meta: dict[str, Any] | None = None) -> dict[str, Any]:
    payload: dict[str, Any] = {"data": data}
    if meta is not None:
        payload["meta"] = meta
    return payload


def error_payload(
    code: ErrorCode,
    message: str | None = None,
    retryable: bool | None = None,
    correlation_id: str | None = None,
    details: Any = None,
) -> dict[str, Any]:
    payload: dict[str, Any] = {
        "error": {
            "code": code.value,
            "message": message or ERROR_MESSAGES[code],
            "retryable": code in RETRYABLE_ERRORS if retryable is None else retryable,
        }
    }
    if correlation_id:
        payload["error"]["correlation_id"] = correlation_id
    if details is not None:
        payload["error"]["details"] = details
    return payload


def _correlation_id(request: Request) -> str:
    incoming = request.headers.get("X-Request-ID")
    return incoming.strip() if incoming else str(uuid4())


def _http_error_code(status_code: int) -> ErrorCode:
    if status_code == status.HTTP_401_UNAUTHORIZED:
        return ErrorCode.NOT_AUTHENTICATED
    if status_code == status.HTTP_403_FORBIDDEN:
        return ErrorCode.FORBIDDEN
    if status_code == status.HTTP_404_NOT_FOUND:
        return ErrorCode.NOT_FOUND
    if status_code == status.HTTP_409_CONFLICT:
        return ErrorCode.CONFLICT
    if status_code == status.HTTP_429_TOO_MANY_REQUESTS:
        return ErrorCode.RATE_LIMITED
    if 400 <= status_code < 500:
        return ErrorCode.VALIDATION_ERROR
    return ErrorCode.INTERNAL_ERROR


async def api_error_handler(request: Request, exc: APIError) -> JSONResponse:
    correlation_id = _correlation_id(request)
    if exc.status_code >= 500:
        logger.error(f"{correlation_id} | API error {exc.code}: {exc.message}")
    return JSONResponse(
        status_code=exc.status_code,
        content=error_payload(
            exc.code,
            message=exc.message,
            retryable=exc.retryable,
            correlation_id=correlation_id,
            details=exc.details,
        ),
    )


async def http_error_handler(request: Request, exc: StarletteHTTPException) -> JSONResponse:
    correlation_id = _correlation_id(request)
    code = _http_error_code(exc.status_code)
    message = str(exc.detail) if exc.detail else ERROR_MESSAGES[code]
    return JSONResponse(
        status_code=exc.status_code,
        content=error_payload(code, message=message, correlation_id=correlation_id),
    )


async def validation_error_handler(request: Request, exc: RequestValidationError) -> JSONResponse:
    correlation_id = _correlation_id(request)
    details = [
        {
            "field": ".".join(str(part) for part in err.get("loc", [])),
            "message": err.get("msg", "Invalid value"),
        }
        for err in exc.errors()
    ]
    return JSONResponse(
        status_code=status.HTTP_400_BAD_REQUEST,
        content=error_payload(
            ErrorCode.VALIDATION_ERROR,
            correlation_id=correlation_id,
            details=details,
        ),
    )


async def unhandled_error_handler(request: Request, exc: Exception) -> JSONResponse:
    correlation_id = _correlation_id(request)
    logger.exception(f"{correlation_id} | Unhandled request error: {exc}")
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content=error_payload(ErrorCode.INTERNAL_ERROR, correlation_id=correlation_id),
    )


class APIResponse(BaseModel):
    data: Any
    meta: dict[str, Any] | None = None
