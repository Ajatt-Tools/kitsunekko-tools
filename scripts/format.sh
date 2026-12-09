#!/bin/bash

set -euo pipefail

# Return true when an executable command is available on PATH.
is_installed() {
	[[ -x $(command -v "$1") ]]
}

# Print a consistent fatal error and terminate the calling script.
die() {
	echo "oops: $*" >&2
	exit 1
}

ensure_dependencies() {
	# Check every formatter before the first one can modify the working tree.
	for tool in pyupgrade isort black prettier; do
		if ! is_installed "$tool"; then
			die "Missing required formatter: $tool"
		fi
	done
}

main() {
	ROOT_DIR="$(git rev-parse --show-toplevel)" || die "can't find git repository root"
	readonly ROOT_DIR

	cd -- "$ROOT_DIR" || exit 1
	echo "Formatting $ROOT_DIR"

	ensure_dependencies

	readarray -t FILES <<<"$(git ls-files | grep -P '\.py$')"
	readonly -a FILES

	echo "Running pyupgrade"
	# Successful rewrites must not stop fix mode before isort and Black run.
	pyupgrade --exit-zero-even-if-changed --py313-plus "${FILES[@]}"

	echo "Running isort"
	isort "${FILES[@]}"

	echo "Running black"
	black "${FILES[@]}"

	echo "Running prettier"
	prettier -w kitsunekko_tools/example_catalog/resources \
		kitsunekko_tools/example_catalog/tests \
		kitsunekko_tools/example_catalog/*.json \
		kitsunekko_tools/example_catalog/*.js

}

main "$@"
