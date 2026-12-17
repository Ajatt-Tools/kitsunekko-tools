# kitsunekko-tools

[![PyPi](https://img.shields.io/pypi/v/kitsunekko-tools?style=for-the-badge)](https://pypi.org/project/kitsunekko-tools/)
[![Chat](https://img.shields.io/badge/chat-join-green?style=for-the-badge&logo=Telegram&logoColor=green)](https://tatsumoto.neocities.org/blog/join-our-community)
[![Support](https://img.shields.io/badge/support-developer-orange?style=for-the-badge&logo=Patreon&logoColor=orange)](https://ajatt.top/blog/donating-to-tatsumoto.html)
[![Channel](https://shields.io/badge/channel-subscribe-blue?style=for-the-badge&logo=telegram&color=3faee8)](https://t.me/ajatt_tools)

A set of scripts for creating a
local [kitsunekko](https://kitsunekko.net/)
mirror.

The main benefit of having all subtitles saved locally
is that you can browse them using [lf](https://wiki.archlinux.org/title/Lf)
and quickly search with [fzf](https://wiki.archlinux.org/title/Fzf).

## Install

Install using [pipx](https://pipx.pypa.io/stable/) from [pypi](https://pypi.org/project/kitsunekko-tools/).

```bash
pipx install kitsunekko-tools
```

The `ktools` executable will be available in your `$PATH`.

> [!NOTE]
> On [Windows-like systems](https://reactos.org/),
> you may need to add the folder containing the `ktools` executable to your `$PATH` manually.

> [!NOTE]
> If you don't have the required python version, install it first with [hatch](https://github.com/pypa/hatch).
>
> ```
> hatch python install 3.13
> pipx install kitsunekko-tools --python ~/.local/share/hatch/pythons/3.13/python/bin/python
> ```

## Configure

Run this command to create the config file.

```bash
ktools config create
```

Edit the config file.

 * `destination` - the local folder where the files should be downloaded.
 * `proxy` - Your proxy settings.
   Set to `""` (empty string) if you don't use proxies.
   By default, it is set to the default Tor address.

Everything else usually doesn't need to be changed.

## Usage

> [!TIP]
> Clone [kitsunekko-mirror](https://github.com/Ajatt-Tools/kitsunekko-mirror)
> before downloading from kitsunekko directly.

The first time, run full sync.
It will download everything.

``` bash
ktools sync --full
```

Run sync.
If you already have downloaded everything once,
this command will skip files that have not been modified recently.

``` bash
ktools sync
```

The `skip_older` config parameter controls what files should be skipped during regular runs.

## Preview the catalog

Build the catalog, then serve the generated `_site` directory locally.

For an existing mirror, back up any customized templates and resources first.
Run `ktools copy-site-resources` before rebuilding to install the updated catalog layout and sidebar controls.
This replaces the mirror's local templates and resources.

```bash
ktools build
ktools server
```

The server opens `http://127.0.0.1:8801/` in your system browser.
Configure `server_bind_address` and `server_bind_port` in `kitsunekko-tools.toml`,
or override either value for one run:

```bash
ktools server --address=127.0.0.1 --port=9000
```

Use `--no-browser` when running without a graphical browser.
The server supports IPv4 addresses and hostnames.
Use `--port=0` to let the OS choose an available port.
Browser startup failures are warnings and do not stop the server.

## Upload your mirror to Mega

1) Install [megatools](https://archlinux.org/packages/extra/x86_64/megatools/).
2) Create `~/.megarc` and [specify](https://megatools.megous.com/man/megarc.html) your credentials.
3) Run `ktools upload`.

## Ignoring certain files

To prevent some files from being downloaded (because they are too big, broken, etc.),
Create a file named `.kitsuignore` in the root of `destination`
and fill it with paths relative to `destination`.

## Help

Run `ktools --help` to print a help page.

## Environment variables

* `KITSU_API_KEY` - overwrite api_key in the config.
* `KITSU_API_URL` - overwrite api_url in the config.

## Kitsunekko mirror

[kitsunekko-mirror](https://github.com/Ajatt-Tools/kitsunekko-mirror)
is a git repository with Japanese anime subtitles.
