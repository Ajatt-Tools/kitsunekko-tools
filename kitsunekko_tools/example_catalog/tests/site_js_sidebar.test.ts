// Copyright: Ajatt-Tools and contributors; https://github.com/Ajatt-Tools
// License: GNU AGPL, version 3 or later; http://www.gnu.org/licenses/agpl.html

import { describe, expect, test } from "vitest";

import { bootCatalogPage, listCatalogPages } from "./site_js_helpers";

describe("catalog sidebar markup", () => {
    // The standalone GitHub Pages error document has only a Home link.
    test.each(listCatalogPages().filter(page => page !== "404.html"))(
        "opens and closes through menu labels on %s",
        async page => {
            const { dom, win } = await bootCatalogPage(page);
            const toggle = win.document.querySelector<HTMLInputElement>("#menu-btn")!;
            win.document.querySelector<HTMLLabelElement>('header label[for="menu-btn"]')!.click();
            // This is the selector used by the shared CSS to reveal the sidebar.
            expect(win.document.querySelector("header:has(#menu-btn:checked) ~ #sidebar")).not.toBeNull();
            expect(toggle.getAttribute("aria-controls")).toBe("sidebar");
            expect(toggle.getAttribute("aria-label")).toBe("Menu");
            win.document.querySelector<HTMLLabelElement>('#sidebar label[for="menu-btn"]')!.click();
            expect(toggle.checked).toBe(false);
            dom.window.close();
        },
    );
});

// Both indexes share a template, as do all entries. Exercise the click matrix once per layout.
describe.each(["index.html", "anime_tv/spy×family-season-3.html"])("catalog sidebar interactions on %s", page => {
    test.each([
        { target: "body", staysOpen: false },
        { target: "main", staysOpen: false },
        { target: "footer", staysOpen: false },
        { target: "header", staysOpen: true },
        { target: "#sidebar", staysOpen: true },
        { target: "#dark", staysOpen: true },
        { target: "#sidebar-go-top", staysOpen: false },
    ])("handles clicks on $target without shared blog.js", async ({ target, staysOpen }) => {
        const { dom, win } = await bootCatalogPage(page);
        const toggle = win.document.querySelector<HTMLInputElement>("#menu-btn")!;
        toggle.checked = true;
        win.document.querySelector<HTMLElement>(target)!.click();
        expect(toggle.checked).toBe(staysOpen);
        dom.window.close();
    });

    test("ignores click events whose target is not an element", async () => {
        const { dom, win } = await bootCatalogPage(page);
        const toggle = win.document.querySelector<HTMLInputElement>("#menu-btn")!;
        toggle.checked = true;
        win.document.dispatchEvent(new win.Event("click"));
        expect(toggle.checked).toBe(true);
        dom.window.close();
    });
});
