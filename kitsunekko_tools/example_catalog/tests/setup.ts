// Copyright: Ajatt-Tools and contributors; https://github.com/Ajatt-Tools
// License: GNU AGPL, version 3 or later; http://www.gnu.org/licenses/agpl.html

import { afterEach, beforeEach, vi } from "vitest";

/** Control clipboard feedback timeouts while letting JSDOM finish loading the page. */
function enableFakeTimers(): void {
    // JSDOM 31 uses setImmediate to dispatch DOMContentLoaded. Faking it stalls the boot helpers.
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
}

/** Restore timer and mock state after each catalog JavaScript test. */
function restoreTestEnvironment(): void {
    vi.useRealTimers();
    vi.restoreAllMocks();
}

beforeEach(enableFakeTimers);
afterEach(restoreTestEnvironment);
