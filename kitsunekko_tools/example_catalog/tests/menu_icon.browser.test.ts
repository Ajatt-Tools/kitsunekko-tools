// Copyright: Ajatt-Tools and contributors; https://github.com/Ajatt-Tools
// License: GNU AGPL, version 3 or later; http://www.gnu.org/licenses/agpl.html

import { expect, test } from "vitest";

import "../resources/site.css";

test("opening the sidebar keeps the header hamburger static and reveals the separate Close control", () => {
    const fixture = document.createElement("div");
    fixture.innerHTML = `<header><input type="checkbox" id="menu-btn">
        <label for="menu-btn" class="menu-btn"><span class="menu-icon hamburger"></span></label></header>
        <div id="sidebar"><label for="menu-btn" class="menu-btn"><span class="menu-icon close-btn">Close</span></label></div>`;
    document.body.append(fixture);
    try {
        const icon = fixture.querySelector(".hamburger")!;
        fixture.querySelector<HTMLLabelElement>("header label")!.click();
        expect(getComputedStyle(fixture.querySelector(".close-btn")!).visibility).toBe("visible");
        for (const stroke of [null, "::before", "::after"]) {
            const style = getComputedStyle(icon, stroke);
            expect(style.rotate).toBe("none");
            expect(style.transitionDuration).toBe("0s");
            expect(style.backgroundColor).toBe(style.color);
        }
    } finally {
        fixture.remove();
    }
});
