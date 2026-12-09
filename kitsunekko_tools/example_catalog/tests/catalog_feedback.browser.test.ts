// Copyright: Ajatt-Tools and contributors; https://github.com/Ajatt-Tools
// License: GNU AGPL, version 3 or later; http://www.gnu.org/licenses/agpl.html

import { beforeEach, describe, expect, test } from "vitest";

import "../resources/site.css";

describe.each(["light", "pink", "dark"])("catalog operation feedback on the %s page", theme => {
    beforeEach(() => {
        const root = document.documentElement;
        const section = document.createElement("section");
        const table = document.createElement("table");
        // Sorting marks the table. Bulk downloading marks the enclosing subtitle section.
        table.className = "entries_table";
        section.append(table);
        const style = document.createElement("style");
        // Inspect the settled CSS state rather than a frame in the fade-out transition.
        style.textContent = ":root::after { transition: none !important }";
        document.head.append(style);
        document.body.append(section);
        root.classList.add(theme);
        return () => {
            root.classList.remove(theme);
            section.remove();
            style.remove();
        };
    });

    test.each([
        { selector: "section > table.entries_table", flag: "isSorting", message: "Sorting..." },
        { selector: "section", flag: "isDownloading", message: "Downloading..." },
    ])("shows $message only while the operation is active", ({ selector, flag, message }) => {
        const target = document.querySelector<HTMLElement>(selector)!;
        const feedback = getComputedStyle(document.documentElement, "::after");
        expect(feedback.display).toBe("none");
        target.dataset[flag] = "true";
        expect(feedback.content).toBe(JSON.stringify(message));
        expect(feedback.display).toBe("block");
        expect(feedback.opacity).toBe("1");
        expect(Number(feedback.zIndex)).toBeGreaterThan(0);
        delete target.dataset[flag];
        expect(feedback.display).toBe("none");
    });
});
