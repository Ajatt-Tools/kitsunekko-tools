// Copyright: Ajatt-Tools and contributors; https://github.com/Ajatt-Tools
// License: GNU AGPL, version 3 or later; http://www.gnu.org/licenses/agpl.html

import { accessSync, constants, statSync } from "node:fs";
import { delimiter, resolve } from "node:path";

import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

/** Prefer an explicit browser, then one on PATH. An undefined path lets Playwright use its own installation. */
function findChromiumExecutable() {
    if (process.env.CHROMIUM_EXECUTABLE) return process.env.CHROMIUM_EXECUTABLE;
    const directories = (process.env.PATH ?? "").split(delimiter).filter(Boolean);
    for (const browser of ["chromium", "google-chrome"]) {
        for (const directory of directories) {
            const candidate = resolve(directory, browser + (process.platform === "win32" ? ".exe" : ""));
            try {
                accessSync(candidate, constants.X_OK);
                if (statSync(candidate).isFile()) return candidate;
            } catch {
                // A missing or inaccessible candidate should not hide a later browser on PATH.
            }
        }
    }
}

export default defineConfig({
    test: {
        projects: [
            {
                test: {
                    name: "dom",
                    environment: "jsdom",
                    include: ["tests/**/*.test.ts"],
                    exclude: ["tests/**/*.browser.test.ts"],
                    setupFiles: ["tests/setup.ts"],
                },
            },
            {
                test: {
                    name: "browser",
                    include: ["tests/**/*.browser.test.ts"],
                    browser: {
                        enabled: true,
                        headless: true,
                        provider: playwright({ launchOptions: { executablePath: findChromiumExecutable() } }),
                        instances: [{ browser: "chromium" }],
                    },
                },
            },
        ],
        coverage: {
            provider: "v8",
            include: ["resources/*.js"],
            reporter: ["text"],
        },
    },
});
