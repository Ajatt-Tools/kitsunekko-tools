# Copyright: Ajatt-Tools and contributors; https://github.com/Ajatt-Tools
# License: GNU AGPL, version 3 or later; http://www.gnu.org/licenses/agpl.html
import dataclasses
import pathlib
from unittest.mock import Mock

import httpx2
import pytest

from kitsunekko_tools.api_access.download import ApiRateLimitedError, get_directory_files, get_http_api_client
from kitsunekko_tools.api_access.rate_limit import RateLimit
from kitsunekko_tools.common import datetime_now_utc
from kitsunekko_tools.config import KitsuConfig
from kitsunekko_tools.file_downloader import (
    DownloadStatus,
    KitsuConnectionError,
    KitsuSubtitleDownload,
    KitsuSubtitleDownloader,
    SubtitleFileUrl,
)
from kitsunekko_tools.ignore import IgnoreTSVForDir
from kitsunekko_tools.scrapper.download import get_http_client


class TestHttpClients:
    """Verify the HTTP behavior used by both sync commands."""

    @pytest.mark.asyncio
    @pytest.mark.parametrize("proxy", [None, "socks5://127.0.0.1:9050"])
    async def test_client_settings(self, proxy: str | None) -> None:
        """Create both clients with direct or SOCKS transport and keep API credentials scoped to the API."""
        config = dataclasses.replace(KitsuConfig.default(), api_key="test-key", proxy=proxy, timeout=7)
        async with get_http_api_client(config) as api, get_http_client(config) as scraper:
            assert api.headers["Authorization"] == "test-key"
            assert scraper.headers.get("Authorization") is None
            assert scraper.headers["User-Agent"] == httpx2.Headers(config.headers)["User-Agent"]
            for client in (api, scraper):
                assert client.timeout == httpx2.Timeout(7)
                assert client.follow_redirects is False

    @pytest.mark.asyncio
    async def test_rate_limit(self) -> None:
        """Preserve the API's retry interval when the response contains mixed-case HTTP headers."""
        headers = {
            "X-RateLimit-Limit": "25",
            "X-RateLimit-Remaining": "0",
            "X-RateLimit-Reset": "100",
            "X-RateLimit-Reset-After": "1.5",
        }
        response = httpx2.Response(429, headers=headers)
        async with httpx2.AsyncClient(transport=httpx2.MockTransport(Mock(return_value=response))) as client:
            with pytest.raises(ApiRateLimitedError) as raised:
                await get_directory_files(client, "https://example.test/files")
        assert raised.value.rate_limit == RateLimit(25, 0, 100, 1.5)

    @pytest.mark.asyncio
    @pytest.mark.parametrize("error_type", [httpx2.ReadTimeout, httpx2.ConnectError])
    async def test_connection_errors(self, error_type: type[httpx2.RequestError]) -> None:
        """Keep the original transport failure as the cause of the domain error."""
        error = error_type("request failed")
        async with httpx2.AsyncClient(transport=httpx2.MockTransport(Mock(side_effect=error))) as client:
            with pytest.raises(KitsuConnectionError) as raised:
                await get_directory_files(client, "https://example.test/files")
        assert raised.value.__cause__ is error

    @pytest.mark.asyncio
    @pytest.mark.parametrize("status", [200, 404])
    async def test_subtitle_download(self, tmp_path: pathlib.Path, status: int) -> None:
        """Encode the filename once and save the exact response bytes only on success."""
        content = b"\xef\xbb\xbf1\r\n" + "字幕\r\n".encode()
        handler = Mock(return_value=httpx2.Response(status, content=content))
        subtitle = KitsuSubtitleDownload(
            SubtitleFileUrl("https://example.test/字幕%20A.srt"), tmp_path / "字幕 A.srt", datetime_now_utc()
        )
        downloader = KitsuSubtitleDownloader(KitsuConfig.default())
        async with httpx2.AsyncClient(transport=httpx2.MockTransport(handler)) as client:
            result = await downloader.download_sub(client, subtitle, IgnoreTSVForDir(tmp_path / ".kitsuignore"))
        assert handler.call_args.args[0].url.raw_path == b"/%E5%AD%97%E5%B9%95%20A.srt"
        assert result.status_code == status
        if status == 200:
            assert result.reason == DownloadStatus.saved
            assert subtitle.file_path.read_bytes() == content
        else:
            assert result.reason == DownloadStatus.download_failed
            assert not subtitle.file_path.exists()
