// Copyright: Ajatt-Tools and contributors; https://github.com/Ajatt-Tools
// License: GNU AGPL, version 3 or later; http://www.gnu.org/licenses/agpl.html

import { describe, expect, test } from "vitest";

import { bootCatalogPage } from "./site_js_helpers";

describe("catalog link targets", () => {
    test.each([
        ["https://example.org/guide", "", "_blank"],
        ["drama.html", "", ""],
        ["https://subtitles.example.test/index.html", "catalog", "catalog"],
        ["#top", "", ""],
        ["mailto:editor@example.org", "_self", "_self"],
    ])("handles %s during page initialization", async (href, initialTarget, expectedTarget) => {
        const { win, dom } = await bootCatalogPage("index.html", window => {
            const link = window.document.createElement("a");
            link.id = "test-link";
            link.href = href;
            if (initialTarget) link.target = initialTarget;
            window.document.body.append(link);
        });
        try {
            expect(win.document.querySelector<HTMLAnchorElement>("#test-link")!.target).toBe(expectedTarget);
        } finally {
            dom.window.close();
        }
    });
});
