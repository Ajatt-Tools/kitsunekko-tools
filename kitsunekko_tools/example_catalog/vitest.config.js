// Copyright: Ajatt-Tools and contributors; https://github.com/Ajatt-Tools
// License: GNU AGPL, version 3 or later; http://www.gnu.org/licenses/agpl.html

import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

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
                        provider: playwright({ launchOptions: { executablePath: process.env.CHROMIUM_EXECUTABLE } }),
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
