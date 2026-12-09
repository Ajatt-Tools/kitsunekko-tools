# Copyright: Ajatt-Tools and contributors; https://github.com/Ajatt-Tools
# License: GNU AGPL, version 3 or later; http://www.gnu.org/licenses/agpl.html
import pathlib
from types import SimpleNamespace

import pytest

from kitsunekko_tools.config import KitsuConfig
from kitsunekko_tools.website.filesystem import as_relative_to
from kitsunekko_tools.website.templates import JinjaEnvHolder


class TestRelativeLinks:
    """Verify relative paths and encoded links from real template renders."""

    @pytest.mark.parametrize(
        "target,expected",
        [(".", "/"), ("404.html", "/404.html"), ("sub/字幕 #100%.css", "/sub/%E5%AD%97%E5%B9%95%20%23100%25.css")],
    )
    def test_root_url(self, tmp_path: pathlib.Path, target: str, expected: str) -> None:
        """Root URLs use the published path without a domain or current-page context."""
        env = JinjaEnvHolder(KitsuConfig.default(), tmp_path, tmp_path).template_env
        assert env.from_string("{{ path | as_root_url }}").render(path=tmp_path / target) == expected

    @pytest.mark.parametrize("target", ["../private", "sub/../../private"])
    def test_root_url_rejects_outside_path(self, tmp_path: pathlib.Path, target: str) -> None:
        """Reject paths that escape the published directory after normalization."""
        env = JinjaEnvHolder(KitsuConfig.default(), tmp_path, tmp_path).template_env
        with pytest.raises(ValueError):
            env.from_string("{{ path | as_root_url }}").render(path=tmp_path / target)

    @pytest.mark.parametrize("output,prefix", [("index.html", ""), ("anime_tv/entry.html", "../")])
    def test_render_links(self, tmp_path: pathlib.Path, output: str, prefix: str) -> None:
        """Only URL attributes encode the published filename, leaving the fragment separate."""
        env = JinjaEnvHolder(KitsuConfig.default(), tmp_path, tmp_path).template_env
        resource = tmp_path / "resources" / "字幕 #100%.css"
        template = env.from_string(
            "{{ resource | as_rel }}|{{ resource | as_relative_to(ctx.output_file_path) }}|"
            '<a href="{{ resource | as_rel_url }}#top">Top</a>'
        )
        rendered = template.render(ctx=SimpleNamespace(output_file_path=tmp_path / output), resource=resource)
        relative = f"{prefix}resources/字幕 #100%.css"
        url = f"{prefix}resources/%E5%AD%97%E5%B9%95%20%23100%25.css"
        assert rendered == f'{relative}|{relative}|<a href="{url}#top">Top</a>'

    @pytest.mark.parametrize("target_exists", [True, False], ids=["published", "dangling"])
    def test_published_symlink_name(self, tmp_path: pathlib.Path, target_exists: bool) -> None:
        """Follow directory aliases but preserve the link's published basename."""
        directory = tmp_path / "resources"
        directory.mkdir()
        alias = tmp_path / "alias"
        alias.symlink_to(directory, target_is_directory=True)
        target = tmp_path / "original.css"
        if target_exists:
            target.touch()
        (directory / "theme.css").symlink_to(target)
        assert as_relative_to(tmp_path / "index.html", alias / "theme.css") == pathlib.Path("resources/theme.css")
