# Copyright: Ajatt-Tools and contributors; https://github.com/Ajatt-Tools
# License: GNU AGPL, version 3 or later; http://www.gnu.org/licenses/agpl.html

import dataclasses
import datetime
import functools
import io
import os
import os.path
import pathlib
import tomllib
import typing
from collections.abc import Sequence

from beartype.door import die_if_unbearable

from kitsunekko_tools.common import KitsuException
from kitsunekko_tools.consts import (
    ARCHIVE_FILE_TYPES,
    DEFAULT_SERVER_BIND_ADDRESS,
    DEFAULT_SERVER_BIND_PORT,
    PROG_NAME,
    SETTINGS_FILE_NAME,
    SUBTITLE_FILE_TYPES,
)
from kitsunekko_tools.entry import EntryType

DEFAULT_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; rv:108.0) Gecko/20100101 Firefox/108.0",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Charset": "ISO-8859-1,utf-8;q=0.7,*;q=0.3",
    "Accept-Encoding": "none",
    "Accept-Language": "en-US,en;q=0.8",
    "Connection": "keep-alive",
}


@functools.cache
def get_xdg_config_dir() -> pathlib.Path:
    return pathlib.Path(os.environ.get("XDG_CONFIG_HOME", pathlib.Path.home() / ".config"))


@functools.cache
def config_locations() -> Sequence[pathlib.Path]:
    return (
        get_xdg_config_dir() / PROG_NAME / SETTINGS_FILE_NAME,
        pathlib.Path.home() / SETTINGS_FILE_NAME,
        pathlib.Path("/etc/") / PROG_NAME / SETTINGS_FILE_NAME,
    )


def default_config_not_found_description() -> str:
    with io.StringIO() as si:
        si.write("Couldn't find config file. ")
        si.write("Create the file in one of the following locations:\n")
        si.write("\n".join(f"・ {location}" for location in config_locations()))
        return si.getvalue()


@dataclasses.dataclass
class ConfigFileNotFoundError(KitsuException, FileNotFoundError):
    what: str = default_config_not_found_description()


@dataclasses.dataclass
class DestDirNotFoundError(KitsuException):
    what: str


@dataclasses.dataclass
class ConfigFileInvalidError(KitsuException, ValueError):
    what: str


def as_toml_str(d: dict[str, pathlib.Path | str | int | dict]) -> str:
    with io.StringIO() as si:
        for key, value in d.items():
            match value:
                case None:
                    si.write(f'{key} = ""\n')
                case frozenset():
                    si.write(f"{key} = {list(value)}\n")
                case str() | pathlib.Path():
                    si.write(f'{key} = "{value}"\n')
                case int():
                    si.write(f"{key} = {value}\n")
                case datetime.timedelta():
                    value = str(value).split(",")[0]
                    si.write(f'{key} = "{value}"\n')
                case dict():
                    si.write(f"[{key}]\n")
                    si.write(as_toml_str(value))
                case _:
                    raise RuntimeError(f"Unknown value type {type(value)}")
        return si.getvalue()


class ApiHeaders(typing.TypedDict):
    Authorization: str


def convert_time_delta(skip_older: str | datetime.timedelta) -> datetime.timedelta:
    if isinstance(skip_older, datetime.timedelta):
        return skip_older
    die_if_unbearable(skip_older, str, exception_prefix="Parameter 'skip_older' is expected to be a string.")
    period, time_unit = skip_older.split()
    return datetime.timedelta(**{time_unit: int(period)})


@dataclasses.dataclass(frozen=True)
class KitsuConfig:
    # Downloads
    destination: pathlib.Path  # E.g. "/mnt/archive/japanese/kitsunekko-mirror/subtitles"
    skip_older: datetime.timedelta  # E.g. 30 days
    allowed_file_types: frozenset[str]  # E.g. ['ssa', 'ass', 'srt']
    proxy: str | None = "socks5://127.0.0.1:9050"
    download_root: str = "https://kitsunekko.net/dirlst.php?dir=subtitles%2Fjapanese%2F"  # scrap target
    timeout: int = 120
    # Downloads with API
    api_url: str = "https://kitsunekko.net"  # URL of a subtitle server. Normally looks like 'https://example.com'.
    api_key: str = ""  # API key of the subtitle server
    headers: dict[str, str] = dataclasses.field(default_factory=lambda: DEFAULT_HEADERS.copy())
    # Catalog website
    site_url: str = "https://subtitles.ajatt.top/"  # for building the catalog.
    site_blog_url: str = "https://ajatt.top/blog/"
    raw_subtitles_dir_url: str = (
        "https://raw.githubusercontent.com/Ajatt-Tools/kitsunekko-mirror/refs/heads/main/subtitles/"
    )
    git_subtitles_dir_url: str = "https://github.com/Ajatt-Tools/kitsunekko-mirror/tree/main/subtitles/"
    repo_github_url: str = "https://github.com/Ajatt-Tools/kitsunekko-mirror/"
    # Site metadata
    site_description: str = "Japanese subtitles for Japanese anime, dramas, TV shows, and movies"
    site_title: str = "Japanese subtitles - AJATT"
    site_author: str = "Tatsumoto Ren"
    site_keywords: str = "japanese, subtitles, anime, TV, dramas, AJATT"
    # Local catalog server settings. Command-line options take precedence over these defaults.
    server_bind_address: str = DEFAULT_SERVER_BIND_ADDRESS
    server_bind_port: int = DEFAULT_SERVER_BIND_PORT

    @classmethod
    def default(cls) -> typing.Self:
        return cls(
            allowed_file_types=frozenset([*SUBTITLE_FILE_TYPES, *ARCHIVE_FILE_TYPES]),
            skip_older=datetime.timedelta(days=30),
            destination=pathlib.Path.home().joinpath("kitsunekko").resolve(),
        )

    @classmethod
    def from_file(cls, file: typing.BinaryIO) -> typing.Self:
        instance = cls.default()
        data = tomllib.load(file)
        try:
            data["destination"] = pathlib.Path(data["destination"]).expanduser().resolve()
        except KeyError:
            data["destination"] = instance.destination
        try:
            data["skip_older"] = convert_time_delta(data["skip_older"])
        except KeyError:
            data["skip_older"] = instance.skip_older
        try:
            data["allowed_file_types"] = frozenset(data["allowed_file_types"])
        except KeyError:
            data["allowed_file_types"] = instance.allowed_file_types

        instance = cls(**data)
        if "dirlst.php?dir=" not in instance.download_root:
            raise ConfigFileInvalidError(
                f"Download root '{instance.download_root}' doesn't appear to be a valid kitsunekko URL."
            )
        return dataclasses.replace(
            instance,
            proxy=instance.proxy or None,  # coerce proxy to null if it's empty
            api_key=os.getenv("KITSU_API_KEY", instance.api_key),
            api_url=os.getenv("KITSU_API_URL", instance.api_url),
        )

    def all_destinations(self) -> frozenset[pathlib.Path]:
        return frozenset((self.destination, *(self.destination.joinpath(entry_type.name) for entry_type in EntryType)))

    def ensure_subdirectories(self) -> None:
        """Create missing entry-type directories under an existing mirror root."""
        # A mistyped destination must not authorize replacing sibling resources and templates.
        if not self.destination.is_dir():
            raise DestDirNotFoundError(f"Destination directory does not exist: {self.destination}")
        # Git does not track empty directories, so a fresh clone may have no directory for some types.
        for dest in self.all_destinations():
            try:
                dest.mkdir(exist_ok=True, parents=True)
            except (FileExistsError, NotADirectoryError) as ex:
                raise DestDirNotFoundError(f"Expected a directory at {dest}") from ex

    def raise_for_destination(self) -> None:
        for dest in self.all_destinations():
            if not dest.is_dir():
                raise DestDirNotFoundError(f"Destination directory does not exist: {dest}")

    def as_toml_str(self) -> str:
        return as_toml_str(dataclasses.asdict(self))

    def api_headers(self) -> ApiHeaders:
        return {"Authorization": self.api_key}

    def is_allowed_file_type(self, file_path: pathlib.Path) -> bool:
        if not self.allowed_file_types:
            return True

        @functools.cache
        def allowed_file_extensions(allowed_file_types: frozenset[str]) -> frozenset[str]:
            return frozenset(f".{ext}".lower() for ext in allowed_file_types)

        return file_path.suffix.lower() in allowed_file_extensions(self.allowed_file_types)

    @property
    def work_root(self) -> pathlib.Path:
        """Return the directory containing the mirror and generated catalog."""
        return self.destination.resolve().parent


class ReadConfigResult(typing.NamedTuple):
    data: KitsuConfig
    file_path: pathlib.Path


@functools.cache
def read_config_file(config_file_path: pathlib.Path) -> ReadConfigResult:
    try:
        with open(config_file_path, "rb") as f:
            return ReadConfigResult(KitsuConfig.from_file(f), pathlib.Path(config_file_path))
    except FileNotFoundError as ex:
        raise ConfigFileNotFoundError() from ex


@functools.cache
def get_config(config_file_path: pathlib.Path | str | None = None) -> ReadConfigResult:
    if config_file_path:
        return read_config_file(pathlib.Path(config_file_path).expanduser())
    for config_file_path in config_locations():
        try:
            return read_config_file(config_file_path)
        except ConfigFileNotFoundError:
            continue
    raise ConfigFileNotFoundError()


class Config:
    """
    Proxy to get access to the config.
    """

    def __init__(self, config_path: str | None) -> None:
        self._config_path = config_path

    def load(self) -> ReadConfigResult:
        return get_config(self._config_path)

    def data(self) -> KitsuConfig:
        return self.load().data

    def file_path(self) -> pathlib.Path:
        return self.load().file_path

    def default_file_path(self) -> pathlib.Path:
        return pathlib.Path(self._config_path or config_locations()[0])

    def create_config_file(self) -> pathlib.Path:
        config_file_path = self.default_file_path()
        if config_file_path.is_file():
            raise RuntimeError(f"File already exists: {config_file_path}")
        config_file_path.parent.mkdir(exist_ok=True, parents=True)
        config_file_path.write_text(KitsuConfig.default().as_toml_str(), encoding="utf-8")
        return config_file_path


def main() -> None:
    from pprint import pprint

    pprint(KitsuConfig.default(), indent=2)


if __name__ == "__main__":
    main()
