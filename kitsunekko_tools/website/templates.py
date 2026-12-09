# Copyright: Ajatt-Tools and contributors; https://github.com/Ajatt-Tools
# License: GNU AGPL, version 3 or later; http://www.gnu.org/licenses/agpl.html
import dataclasses
import datetime
import enum
import mimetypes
import os
import pathlib
from types import SimpleNamespace
from typing import Any

import jinja2
from beartype import beartype
from jinja2 import Environment, FileSystemLoader, pass_context, select_autoescape

from kitsunekko_tools.common import KitsuError, join_url, no_trailing_slash
from kitsunekko_tools.consts import FALLBACK_MIME_TYPE
from kitsunekko_tools.website.context import SiteContext
from kitsunekko_tools.website.filesystem import (
    as_relative_to,
    full_site_url_to_resource,
    url_quote_path,
)

DATE_FORMAT_FULL = "%a, %d %b %Y %H:%M:%S %z"
DATE_FORMAT_UNIX = "%s"
DATE_ALL_POSTS_HEADER = "%B %Y"
DATE_ALL_POSTS_POST = "%B %d, %Y"  #  January 08, 2025

from kitsunekko_tools.config import KitsuConfig


# Adapted from Tatsublog's tatsublog/templates.py
@pass_context
def relative_to_output_filter(context: jinja2.runtime.Context, resource_path: pathlib.Path) -> str:
    """Compute the relative path from the current HTML file to a resource."""
    ctx: SimpleNamespace = context["ctx"]
    return as_relative_to(ctx.output_file_path, resource_path).as_posix()


@pass_context
def make_relative_url(context: jinja2.runtime.Context, resource_path: pathlib.Path) -> str:
    """Encode a filesystem path for a relative URL, keeping directory separators intact."""
    ctx: SimpleNamespace = context["ctx"]
    return url_quote_path(as_relative_to(ctx.output_file_path, resource_path))


@beartype
def timestamp_int(dt: datetime.datetime) -> int:
    return int(dt.timestamp())


@beartype
def strftime_filter(dt: datetime.datetime, format_str: str) -> str:
    return dt.strftime(format_str)


@beartype
def date_allposts_filter(dt: datetime.datetime) -> str:
    return strftime_filter(dt, DATE_ALL_POSTS_HEADER)


@beartype
def date_allposts_post_filter(dt: datetime.datetime) -> str:
    return strftime_filter(dt, DATE_ALL_POSTS_POST)


@beartype
def date_full_filter(dt: datetime.datetime) -> str:
    return strftime_filter(dt, DATE_FORMAT_FULL)


@beartype
def as_subtitle_download_url(path: pathlib.Path, cfg: KitsuConfig) -> str:
    """
    Make a URL like this: https://raw.githubusercontent.com/Ajatt-Tools/kitsunekko-mirror/refs/heads/main/subtitles/ShowName/file.srt
    """
    return full_site_url_to_resource(
        global_url=cfg.raw_subtitles_dir_url,
        site_dir=cfg.destination,
        file_path=path,
    )


def size_bytes_to_human(size_bytes: int) -> str:
    for unit in ["B", "KiB", "MiB", "GiB", "TiB"]:
        if size_bytes < 1024:
            return f"{size_bytes:.2f} {unit}"
        size_bytes /= 1024
    return f"{size_bytes:.2f} PB"


def mime_type_filter(path: pathlib.Path | str) -> str:
    """
    Jinja2 filter: guess the MIMEtype of a file from its extension.
    Detects the favicon MIME type at template time so the right value lands in `<link rel="icon" type="...">`.
    Returns "application/octet-stream" when the extension is unrecognized.
    """
    mime, _ = mimetypes.guess_type(pathlib.Path(path).name)
    return mime or FALLBACK_MIME_TYPE


# Older templates pass the output file explicitly: {{ ctx.css_file_path | as_relative_to(ctx.output_file_path) }}.
@beartype
def relative_filter(resource_path: pathlib.Path, html_file_path: pathlib.Path) -> str:
    """Return the unencoded POSIX path to a resource from the specified HTML file."""
    return as_relative_to(html_file_path, resource_path).as_posix()


@beartype
class TemplateType(enum.Enum):
    blog = enum.auto()
    landing = enum.auto()


@beartype
class JinjaEnvHolder:
    @beartype
    def __init__(self, config: KitsuConfig, templates_dir_path: pathlib.Path, site_dir_path: pathlib.Path) -> None:
        self._cfg = config
        self._templates_dir_path = templates_dir_path
        self._site_dir_path = site_dir_path
        self._template_env = self._create_tmpl_env()

    @property
    def template_env(self) -> jinja2.Environment:
        return self._template_env

    @beartype
    def _create_tmpl_env(self) -> jinja2.Environment:
        """Create a Jinja2 template environment."""
        env = Environment(
            loader=FileSystemLoader(self._templates_dir_path),
            autoescape=select_autoescape(["html", "xml"]),
            trim_blocks=True,
            lstrip_blocks=True,
            undefined=jinja2.StrictUndefined,
        )

        self._register_path_filters(env)

        # Add custom filter for integer timestamps
        env.filters["timestamp_int"] = timestamp_int
        env.filters["no_trailing_slash"] = no_trailing_slash
        env.filters["strftime"] = strftime_filter
        env.filters["date_allposts"] = date_allposts_filter
        env.filters["date_allposts_post"] = date_allposts_post_filter
        env.filters["date_full"] = date_full_filter

        # Files size
        env.filters["size_bytes_to_human"] = size_bytes_to_human

        # MIME-type detection (replaces BashBlog's `file --mime-type` call).
        env.filters["mime_type"] = mime_type_filter

        # Global functions available in templates.
        env.globals["join_url"] = join_url

        return env

    def _register_path_filters(self, env: jinja2.Environment) -> None:
        """Register the catalog path and URL filters, including the legacy two-argument filter."""
        # Add custom filters for file paths and converting paths to HTML
        env.filters["as_relative_to"] = relative_filter
        env.filters["as_rel"] = relative_to_output_filter
        env.filters["as_rel_url"] = make_relative_url
        env.filters["as_root_url"] = self._make_root_url_filter
        env.filters["relative_to_site_dir"] = self._relative_to_site_dir_filter
        env.filters["as_full_url"] = self._full_url_filter
        env.filters["as_abs_path_to_site_dir"] = self._as_abs_path_to_site_dir_filter
        env.filters["as_subtitle_download_url"] = self._as_subtitle_download_url_filter
        env.filters["as_subtitle_git_url"] = self._as_subtitle_git_url_filter

    def _make_root_url_filter(self, path: str | pathlib.Path) -> str:
        """Return the encoded URL from the site root. Raise ValueError for paths outside the output directory."""
        # Normalize ".." without following symlinks away from their published names.
        relative = pathlib.Path(os.path.abspath(path)).relative_to(os.path.abspath(self._site_dir_path))
        if not relative.parts:
            return "/"
        return "/" + url_quote_path(relative)

    @beartype
    def _relative_to_site_dir_filter(self, path: str | pathlib.Path) -> str:
        """Return the filesystem path relative to the generated site directory."""
        return str(pathlib.Path(path).relative_to(self._site_dir_path))

    @beartype
    def _full_url_filter(self, path: str | pathlib.Path) -> str:
        """Return the resource's absolute URL under the configured site URL."""
        return full_site_url_to_resource(
            global_url=self._cfg.site_url,
            site_dir=self._site_dir_path,  # _site
            file_path=pathlib.Path(path),
        )

    @beartype
    def _as_abs_path_to_site_dir_filter(self, path: str | pathlib.Path) -> pathlib.Path:
        """Join a site-relative filesystem path to the absolute output directory."""
        return self._site_dir_path.resolve().joinpath(path)

    @beartype
    def _as_subtitle_download_url_filter(self, path: pathlib.Path) -> str:
        """
        Make a URL like this: https://raw.githubusercontent.com/Ajatt-Tools/kitsunekko-mirror/refs/heads/main/subtitles/ShowName/file.srt
        """
        return as_subtitle_download_url(path, self._cfg)

    @beartype
    def _as_subtitle_git_url_filter(self, path: pathlib.Path) -> str:
        """
        Make a URL like this: https://github.com/Ajatt-Tools/kitsunekko-mirror/tree/main/subtitles/ShowName
        """
        return full_site_url_to_resource(
            global_url=no_trailing_slash(self._cfg.git_subtitles_dir_url),
            site_dir=self._cfg.destination,
            file_path=path,
        )


@beartype
def render_template(template_name: str, context: SiteContext, template_env: Environment) -> str:
    """Render a template with the given context."""
    template = template_env.get_template(template_name)
    return template.render(dataclasses.asdict(context))
