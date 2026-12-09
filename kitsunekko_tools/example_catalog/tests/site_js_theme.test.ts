// Copyright: Ajatt-Tools and contributors; https://github.com/Ajatt-Tools
// License: GNU AGPL, version 3 or later; http://www.gnu.org/licenses/agpl.html

import { describe, expect, test, vi } from "vitest";

import { bootCatalogPage, restrictThemeStorage } from "./site_js_helpers";

describe("catalog themes", () => {
    test.each([
        [undefined, "light", "pink"],
        ["retired", "light", "dark"],
        ["pink", "pink", "dark"],
        ["dark", "dark", "light"],
    ])("restores %s and remembers the next selection", async (saved, expected, next) => {
        const { win, dom } = await bootCatalogPage("index.html", window => {
            if (saved) window.localStorage.setItem("blog-theme", saved);
        });
        expect(win.document.documentElement.className).toBe(expected);
        expect(win.document.querySelector<HTMLInputElement>(`#${expected}`)!.checked).toBe(true);
        win.document.querySelector<HTMLInputElement>(`#${next}`)!.click();
        expect(win.document.documentElement.className).toBe(next);
        expect(win.localStorage.getItem("blog-theme")).toBe(next);
        dom.window.close();
    });

    test.each(["blocked access", "read-only storage"] as const)("keeps the catalog usable with %s", async policy => {
        const log = vi.fn();
        const { dom, win } = await bootCatalogPage("anime_tv/spy×family-season-3.html", window => {
            window.console.log = log;
            restrictThemeStorage(window, policy);
        });
        try {
            expect(win.document.documentElement.className).toBe(policy === "blocked access" ? "light" : "pink");
            expect(win.document.querySelector("main pre .code_select_button")).not.toBeNull();
            if (policy === "blocked access") {
                expect(log).toHaveBeenCalledWith(expect.stringContaining("Could not read"), expect.any(DOMException));
            } else {
                expect(log).not.toHaveBeenCalled();
            }
            win.document.querySelector<HTMLInputElement>("#dark")!.click();
            expect(win.document.documentElement.className).toBe("dark");
            expect(log).toHaveBeenLastCalledWith(expect.stringContaining("Could not save"), expect.any(DOMException));
        } finally {
            dom.window.close();
        }
    });
});
