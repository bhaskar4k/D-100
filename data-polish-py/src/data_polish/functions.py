"""Functions exposed to the Node API. Add new ones here and decorate them with @expose.

Return a SuccessDto / ErrorDto (or any JSON-serialisable value, which is wrapped in a SuccessDto).
Arguments and return values cross the Node <-> Python boundary as JSON.
"""

import os

from . import __version__
from .dto import BaseDto, ErrorDto, SuccessDto
from .enums import HttpStatusCode
from .registry import expose


@expose
def ping() -> BaseDto:
    """Health check: proves the package is installed and callable."""
    return SuccessDto({"package": "data-polish", "version": __version__}, "pong", HttpStatusCode.OK)


@expose
def echo(text: str) -> BaseDto:
    """Returns the text unchanged (checks that Unicode survives the round trip)."""
    return SuccessDto({"text": text, "length": len(text)}, "Echoed.", HttpStatusCode.OK)


@expose
def add(a: float, b: float) -> BaseDto:
    """Adds two numbers (checks that arguments and results cross the boundary)."""
    return SuccessDto({"a": a, "b": b, "sum": a + b}, "Added.", HttpStatusCode.OK)


@expose
def divide(a: float, b: float) -> BaseDto:
    """Divides a by b; dividing by zero returns an ErrorDto (checks the handled-error path)."""
    if b == 0:
        return ErrorDto(None, "Cannot divide by zero.", HttpStatusCode.BAD_REQUEST, {"a": a, "b": b})

    return SuccessDto({"a": a, "b": b, "quotient": a / b}, "Divided.", HttpStatusCode.OK)
