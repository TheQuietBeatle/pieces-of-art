"""Lightweight in-memory sliding-window rate limiter (no external dependencies)."""
import time
from collections import defaultdict, deque
from typing import Deque, Dict

from fastapi import HTTPException, Request


def client_ip(request: Request) -> str:
    """Best-effort client IP, respecting X-Forwarded-For behind Vercel/proxies."""
    forwarded = request.headers.get("x-forwarded-for", "")
    if forwarded:
        first = forwarded.split(",")[0].strip()
        if first:
            return first
    return request.client.host if request.client else "unknown"


class RateLimiter:
    """Per-key sliding-window rate limiter."""

    def __init__(self, max_requests: int, window_seconds: int, detail: str = "Too many requests. Please try again later."):
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self.detail = detail
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)

    def check(self, key: str) -> None:
        now = time.monotonic()
        cutoff = now - self.window_seconds
        q = self._hits[key]
        while q and q[0] <= cutoff:
            q.popleft()
        if len(q) >= self.max_requests:
            raise HTTPException(429, self.detail)
        q.append(now)

        # Bound memory if many unique keys accumulate over time
        if len(self._hits) > 5000:
            stale = [k for k, dq in self._hits.items() if not dq or dq[-1] <= cutoff]
            for k in stale:
                del self._hits[k]

    def __call__(self, request: Request) -> None:
        self.check(client_ip(request))
