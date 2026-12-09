// Copyright: Ajatt-Tools and contributors; https://github.com/Ajatt-Tools
// License: GNU AGPL, version 3 or later; http://www.gnu.org/licenses/agpl.html

import { expect, test } from "vitest";
import catalogIndex from "../_site/index.html?raw";
import "../resources/site.css";

test.each([288, 320, 375])("fits the sidebar controls in a %ipx panel", width => {
    const doc = new DOMParser().parseFromString(catalogIndex, "text/html");
    const sidebar = doc.querySelector<HTMLElement>("#sidebar")!;
    sidebar.style.width = `${width}px`;
    document.body.append(sidebar);
    try {
        const row = sidebar.querySelector<HTMLElement>(".sidebar_header")!;
        const controls = Array.from(row.children, control => control.getBoundingClientRect());
        const bounds = row.getBoundingClientRect();
        // An empty or hidden row would otherwise satisfy the minimum-width checks.
        expect(controls).toHaveLength(6);
        expect(bounds.width).toBeGreaterThan(0);
        expect(bounds.height).toBeGreaterThan(0);
        const minimum = Math.min(bounds.height, bounds.width / controls.length);
        for (const control of controls) {
            // Allow subpixel rounding when the panel width isn't divisible by the number of controls.
            expect(control.width).toBeGreaterThanOrEqual(minimum - 0.1);
            expect(control.left).toBeGreaterThanOrEqual(bounds.left - 0.1);
            expect(control.right).toBeLessThanOrEqual(bounds.right + 0.1);
        }
    } finally {
        sidebar.remove();
    }
});
