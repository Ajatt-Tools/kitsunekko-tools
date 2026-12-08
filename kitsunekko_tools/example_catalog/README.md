# Example subtitle catalog

This example builds a browsable catalog from the small subtitle mirror in `subtitles/`.
The `templates/` and `resources/` directories are the sources bundled with kitsunekko-tools.
Use `bash rebuild.sh` directly here. `ktools copy-site-resources` is for external subtitle catalogs only.

## Build and preview

With Hatch and Python 3.13 installed, run these commands from the repository root:

```sh
cd kitsunekko_tools/example_catalog
bash rebuild.sh
hatch run ktools -c ktools.toml server
```

The sample `ktools.toml` points to the local `subtitles/` directory, so no download or sync is needed.
The server opens `http://127.0.0.1:8801/`.
Browse the Anime or Drama index and open an entry to see its subtitle files.
Press Ctrl+C to stop the server.

## Edit the catalog

Edit `templates/` to change the generated HTML.
Edit `resources/` to change the styling, interactions, or images.
To change which entries and files appear, edit the sample mirror in `subtitles/`.
Run `bash rebuild.sh` again from this directory, then refresh the browser.
The rebuild replaces `_site/`, so edit the source files rather than the generated pages.

## Run the tests

The JavaScript suite uses Node.js 26 or newer and pnpm 11.3.0.
From `kitsunekko_tools/example_catalog/`, install the locked dependencies:

```sh
pnpm install --frozen-lockfile
```

Run `pnpm test` in that directory. It uses `chromium` or `google-chrome` from your `PATH` when available.
If neither is available, install Playwright's headless Chromium first:

```sh
pnpm exec playwright install --only-shell chromium
pnpm test
```

Set `CHROMIUM_EXECUTABLE` to override browser detection. For example:

```sh
CHROMIUM_EXECUTABLE=/usr/bin/chromium pnpm test
```

The suite uses the checked-in example pages. If you change a template or resource, run `bash rebuild.sh`
from this directory before testing so the generated pages match your changes.

## Update test dependencies

To upgrade the catalog's test dependencies, run this script from the repository root:

```sh
scripts/update_site_dependencies.sh
```

It runs `pnpm update --latest` in the catalog directory, updates the lockfile, then runs `pnpm test`.
For normal setup, use `pnpm install --frozen-lockfile` to keep the versions already recorded.
