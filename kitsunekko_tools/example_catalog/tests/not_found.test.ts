// Copyright: Ajatt-Tools and contributors; https://github.com/Ajatt-Tools
// License: GNU AGPL, version 3 or later; http://www.gnu.org/licenses/agpl.html

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { JSDOM } from "jsdom";
import { describe, expect, test } from "vitest";

const errorPage = readFileSync(resolve(import.meta.dirname, "../_site/404.html"), "utf8");

describe("GitHub Pages error document", () => {
    test.each(["/missing", "/anime_tv/missing.html?lang=en", "/deeply/nested/missing/"])(
        "resolves links at %s",
        path => {
            const origin = "https://preview.example";
            const dom = new JSDOM(errorPage, { url: origin + path + "#previous" });
            const doc = dom.window.document;
            try {
                expect(doc.querySelector("h1")!.textContent).toBe("Page Not Found");
                expect(doc.querySelector("script, style, link, base")).toBeNull();
                expect(doc.links).toHaveLength(1);
                expect(doc.links[0].textContent).toBe("Home page");
                expect(doc.links[0].href).toBe(origin + "/index.html");
            } finally {
                dom.window.close();
            }
        },
    );
});
