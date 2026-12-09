// Copyright: Ajatt-Tools and contributors; https://github.com/Ajatt-Tools
// License: GNU AGPL, version 3 or later; http://www.gnu.org/licenses/agpl.html

import { expect, onTestFinished, test } from "vitest";
import { userEvent } from "vitest/browser";

import entry from "../_site/anime_tv/spy×family-season-3.html?raw";
import index from "../_site/index.html?raw";
import "../resources/site.css";

/** Mount generated markup with a focus target after the page to observe where Tab lands. */
function mountPage(html: string): HTMLElement {
    const body = new DOMParser().parseFromString(html, "text/html").body;
    const fixture = document.createElement("div");
    fixture.append(...Array.from(body.children), document.createElement("button"));
    document.body.append(fixture);
    onTestFinished(() => fixture.remove());
    return fixture;
}

test.each([
    { name: "index", html: index },
    { name: "entry", html: entry },
])("Tab skips the $name page content only while the menu is open", async ({ html }) => {
    const fixture = mountPage(html);
    const toggle = fixture.querySelector<HTMLInputElement>("#menu-btn")!;
    const sidebar = fixture.querySelector<HTMLElement>("#sidebar")!;
    toggle.focus();
    await userEvent.keyboard("[Space][Tab]");
    expect(toggle.checked).toBe(true);
    expect(document.activeElement).toBe(sidebar.querySelector(".home-btn"));

    sidebar.querySelector<HTMLElement>(".important-links:last-child a:last-child")!.focus();
    await userEvent.keyboard("[Tab]");
    expect(document.activeElement).toBe(fixture.lastElementChild);

    await Promise.all(sidebar.getAnimations().map(animation => animation.finished));
    toggle.focus();
    // Tab while the panel is still sliding out, not after visibility becomes hidden.
    await userEvent.keyboard("[Space][Tab]");
    expect(toggle.checked).toBe(false);
    const focused = document.activeElement;
    expect(fixture.querySelector("main")!.contains(focused)).toBe(true);
    await expect.poll(() => getComputedStyle(sidebar).visibility).toBe("hidden");
    expect(document.activeElement).toBe(focused);
});
