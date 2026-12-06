"""Bounded, public HTTPS requests for the reviewed employer feeds."""

import http.client
import ipaddress
import socket
import ssl
import zlib
from dataclasses import dataclass
from time import monotonic
from urllib.parse import urljoin, urlsplit

MAX_BYTES = 12 * 1024 * 1024
MAX_REDIRECTS = 4
REQUEST_SECONDS = 30
TLS = ssl.create_default_context()


class RequestFailed(Exception):
    """An inconclusive request or a response outside the fetch policy."""


class UnsafeDestination(RequestFailed):
    """The destination is outside the approved public hosts."""


@dataclass(frozen=True)
class Response:
    url: str
    status: int
    content_type: str
    body: bytes


def approved_url(url: str, hosts: frozenset[str]) -> bool:
    if not url.isascii() or any(ord(char) <= 32 or ord(char) == 127 for char in url) or "\\" in url:
        return False
    try:
        parts = urlsplit(url)
        # Match the entire authority. This also excludes credentials and non-default ports.
        return parts.scheme == "https" and parts.netloc.lower() in hosts
    except ValueError:
        return False


class PublicHTTPSConnection(http.client.HTTPSConnection):
    def connect(self) -> None:
        deadline = monotonic() + self.timeout
        addresses = socket.getaddrinfo(self.host, 443, type=socket.SOCK_STREAM)
        if not addresses or any(
            not ipaddress.ip_address(info[4][0]).is_global
            or ipaddress.ip_address(info[4][0]).is_multicast
            for info in addresses
        ):
            raise UnsafeDestination("host did not resolve exclusively to public addresses")

        # Connect to the checked IP while retaining the original hostname for TLS.
        last_error = None
        for family, kind, protocol, _, address in addresses[:4]:
            remaining = deadline - monotonic()
            if remaining <= 0:
                break
            connection = socket.socket(family, kind, protocol)
            connection.settimeout(remaining)
            try:
                connection.connect(address)
                self.sock = TLS.wrap_socket(connection, server_hostname=self.host)
                return
            except OSError as error:
                connection.close()
                last_error = error
        raise RequestFailed("connection failed") from last_error


def get(url: str, hosts: frozenset[str]) -> Response:
    """Follow a bounded number of redirects, rechecking policy on each request."""
    deadline = monotonic() + REQUEST_SECONDS
    for _ in range(MAX_REDIRECTS + 1):
        if not approved_url(url, hosts):
            raise UnsafeDestination("destination outside approved HTTPS hosts")
        parts = urlsplit(url)
        target = parts.path or "/"
        if parts.query:
            target += "?" + parts.query
        remaining = deadline - monotonic()
        if remaining <= 0:
            raise RequestFailed("request timed out")
        connection = PublicHTTPSConnection(parts.netloc, timeout=min(4, remaining))
        try:
            connection.request("GET", target, headers={
                "User-Agent": "InternRadar/2.0",
                "Accept": "application/json, text/html",
                "Accept-Encoding": "gzip",
            })
            response = connection.getresponse()
            if response.status in {301, 302, 303, 307, 308}:
                location = response.getheader("Location")
                if not location:
                    raise RequestFailed("redirect without a destination")
                url = urljoin(url, location)
                continue
            content_type = response.getheader("Content-Type", "").split(";")[0].strip().lower()
            if response.status != 200:
                return Response(url, response.status, content_type, b"")
            encoding = response.getheader("Content-Encoding", "identity").lower()
            if encoding not in {"identity", "gzip"}:
                raise RequestFailed("unsupported content encoding")
            decoder = zlib.decompressobj(16 + zlib.MAX_WBITS) if encoding == "gzip" else None
            body = bytearray()
            bytes_received = 0
            while bytes_received <= MAX_BYTES and len(body) <= MAX_BYTES:
                if monotonic() >= deadline:
                    raise RequestFailed("response timed out")
                chunk = response.read1(64 * 1024)
                if not chunk:
                    if response.length or (decoder and (not decoder.eof or decoder.unused_data)):
                        raise RequestFailed("incomplete response")
                    return Response(url, response.status, content_type, bytes(body))
                bytes_received += len(chunk)
                body.extend(decoder.decompress(chunk, MAX_BYTES + 1 - len(body)) if decoder else chunk)
            raise RequestFailed("response exceeded size limit")
        except (OSError, http.client.HTTPException, ValueError, zlib.error) as error:
            raise RequestFailed("HTTP request failed") from error
        finally:
            connection.close()
    raise RequestFailed("redirect limit exceeded")
