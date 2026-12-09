# Copyright: Ajatt-Tools and contributors; https://github.com/Ajatt-Tools
# License: GNU AGPL, version 3 or later; http://www.gnu.org/licenses/agpl.html
import pathlib
import urllib.parse
from collections.abc import Iterable

from beartype import beartype

from kitsunekko_tools.common import KitsuError, join_url


@beartype
def walk_parents(dir_or_file_path: str | pathlib.Path) -> Iterable[pathlib.Path]:
    current_dir = pathlib.Path(dir_or_file_path).absolute()
    if current_dir.is_dir():
        yield current_dir
    while not current_dir.samefile(current_dir.parent):
        yield current_dir.parent
        current_dir = current_dir.parent


@beartype
def find_file_in_parents(file_name: str, start_from: str = ".") -> pathlib.Path:
    for parent_dir in walk_parents(start_from):
        if (path := parent_dir.joinpath(file_name)).is_file():
            return path
    raise FileNotFoundError(f"couldn't find file '{file_name}'")


def resolve_parent_only(path: pathlib.Path) -> pathlib.Path:
    """Resolve the parent directory without replacing a published symlink's filename with its target."""
    return path.parent.resolve() / path.name


@beartype
def as_relative_to(html_file: pathlib.Path, css_or_js_include: str | pathlib.Path) -> pathlib.Path:
    """Return a filesystem Path from an HTML file's directory to a published page or resource.

    Python callers that need the former POSIX string result can use `.as_posix()`.

    Examples:
    as_relative_to(pathlib.Path("blog/post.html"), "blog/post.html") -> Path("post.html")
    as_relative_to(pathlib.Path("blog/post.html"), "blog/res/blog.css") -> Path("res/blog.css")
    as_relative_to(pathlib.Path("blog/post.html"), "res/blog.css") -> Path("../res/blog.css")
    as_relative_to(pathlib.Path("post.html"), "res/blog.css") -> Path("res/blog.css")
    as_relative_to(pathlib.Path("articles/post.html"), "css/blog.css") -> Path("../css/blog.css")
    """
    # Convert string path to Path object
    html_file = resolve_parent_only(html_file)
    include_path = resolve_parent_only(pathlib.Path(css_or_js_include))
    # Get the directory of the HTML file
    html_dir = html_file.parent

    # Find common prefix length
    common_prefix_len = 0
    for i in range(min(len(html_dir.parts), len(include_path.parts))):
        if html_dir.parts[i] == include_path.parts[i]:
            common_prefix_len += 1
        else:
            break

    # Calculate how many levels up we need to go from html_dir
    levels_up = len(html_dir.parts) - common_prefix_len

    # Calculate the remaining path from the common prefix
    remaining_path_parts = include_path.parts[common_prefix_len:]

    # Build the relative path
    if levels_up > 0:
        relative_path = pathlib.Path("../" * levels_up)
        if remaining_path_parts:
            relative_path = relative_path / pathlib.Path(*remaining_path_parts)
    else:
        # No levels up needed, use remaining path directly
        relative_path = pathlib.Path(*remaining_path_parts) if remaining_path_parts else pathlib.Path(".")

    return relative_path


def url_quote_path(path: pathlib.Path) -> str:
    """Encode the path once, preserving slashes and leaving fragment handling to the caller."""
    return urllib.parse.quote(path.as_posix(), safe="/")


def full_site_url_to_resource(global_url: str, site_dir: pathlib.Path, file_path: pathlib.Path) -> str:
    """Get the URL for a post.

    Constructs the full URL by combining the global URL with the relative path
    from the site directory to the post file.
    """
    # Convert to relative path from site directory
    relative_path: pathlib.Path = file_path.resolve().relative_to(site_dir)
    # Return the URL by joining the global URL with the relative path
    if relative_path.is_absolute():
        raise KitsuError(f"not a relative path: {relative_path}")
    return join_url(global_url, *(urllib.parse.quote(part) for part in relative_path.parts))
