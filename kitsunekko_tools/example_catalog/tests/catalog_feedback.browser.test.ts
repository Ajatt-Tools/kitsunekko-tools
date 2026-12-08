// Copyright: Ajatt-Tools and contributors; https://github.com/Ajatt-Tools
// License: GNU AGPL, version 3 or later; http://www.gnu.org/licenses/agpl.html

import { describe, expect, test } from "vitest";

import "../resources/site.css";

describe("catalog operation feedback", () => {
    test.each(["light", "pink", "dark"])("shows both messages above the %s page", theme => {
        const root = document.documentElement;
        const section = document.createElement("section");
        section.className = "entries_table";
        const style = document.createElement("style");
        // Inspect the settled CSS state rather than a frame in the fade-out transition.
        style.textContent = ":root::after { transition: none !important }";
        document.head.append(style);
        document.body.append(section);
        root.classList.add(theme);
        try {
            const feedback = getComputedStyle(root, "::after");
            expect(feedback.display).toBe("none");
            for (const [state, message] of [
                ["isSorting", "Sorting..."],
                ["isDownloading", "Downloading..."],
            ]) {
                section.dataset[state] = "true";
                expect(feedback.content).toBe(JSON.stringify(message));
                expect(feedback.display).toBe("block");
                expect(feedback.opacity).toBe("1");
                expect(Number(feedback.zIndex)).toBeGreaterThan(0);
                delete section.dataset[state];
                expect(feedback.display).toBe("none");
            }
        } finally {
            root.classList.remove(theme);
            section.remove();
            style.remove();
        }
    });
});
