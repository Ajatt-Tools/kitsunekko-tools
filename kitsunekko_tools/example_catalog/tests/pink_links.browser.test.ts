// Copyright: Ajatt-Tools and contributors; https://github.com/Ajatt-Tools
// License: GNU AGPL, version 3 or later; http://www.gnu.org/licenses/agpl.html

import { describe, expect, onTestFinished, test } from "vitest";
import { page } from "vitest/browser";

import "../resources/site.css";

/** Convert an opaque sRGB pixel to WCAG relative luminance.
 * https://www.w3.org/WAI/WCAG22/Understanding/relative-luminance.html
 */
function luminance(pixels: Uint8ClampedArray, offset = 0): number {
    const linear = [0, 1, 2].map(channel => {
        const value = pixels[offset + channel] / 255;
        if (value <= 0.04045) return value / 12.92;
        return ((value + 0.055) / 1.055) ** 2.4;
    });
    return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}

/** Paint the rendered background, including the translucent sidebar pattern. */
async function paintBackdrop(backdrop: HTMLElement): Promise<CanvasRenderingContext2D> {
    const background = getComputedStyle(backdrop);
    const image = new Image();
    if (background.backgroundImage !== "none") {
        image.src = background.backgroundImage.slice(5, -2);
        await image.decode();
    }
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth || 1;
    canvas.height = image.naturalHeight || 1;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = background.backgroundColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (image.naturalWidth) ctx.drawImage(image, 0, 0);
    return ctx;
}

/** Sample the lowest contrast behind the link, including the link's own hover or focus background. */
async function minimumContrast(link: HTMLAnchorElement, backdrop: HTMLElement): Promise<number> {
    const ctx = await paintBackdrop(backdrop);
    const canvas = ctx.canvas;
    ctx.fillStyle = getComputedStyle(link).backgroundColor;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    ctx.fillStyle = getComputedStyle(link).color;
    ctx.fillRect(0, 0, 1, 1);
    const foreground = luminance(ctx.getImageData(0, 0, 1, 1).data);
    let minimum = Infinity;
    for (let i = 0; i < pixels.length; i += 4) {
        const bg = luminance(pixels, i);
        minimum = Math.min(minimum, (Math.max(bg, foreground) + 0.05) / (Math.min(bg, foreground) + 0.05));
    }
    return minimum;
}

/** Mount the themed content and open sidebar for the duration of a contrast measurement. */
function mountPinkLinks(): HTMLElement {
    const root = document.documentElement;
    root.classList.add("pink");
    const fixture = document.createElement("div");
    fixture.innerHTML = `<header><input type="checkbox" id="menu-btn" checked></header>
            <div id="sidebar"><div class="important-links"><a href="#guide">Guide</a></div></div>
            <main><a href="#entry">Entry</a></main>`;
    document.body.append(fixture);
    onTestFinished(() => {
        fixture.remove();
        root.classList.remove("pink");
    });
    return fixture;
}

describe("pink link contrast", () => {
    test.each(["content", "sidebar", "hover", "focus"])("keeps %s links readable", async state => {
        const fixture = mountPinkLinks();
        const content = state === "content";
        const link = fixture.querySelector<HTMLAnchorElement>(content ? "main a" : "#sidebar a")!;
        // Disable the link's transition before changing state so we measure its final colors.
        link.style.transition = "none";
        if (state === "hover") await page.getByRole("link", { name: "Guide" }).hover();
        if (state === "focus") link.focus();
        if (state === "hover" || state === "focus") expect(link.matches(`:${state}`)).toBe(true);
        const backdrop = content ? document.body : fixture.querySelector<HTMLElement>("#sidebar")!;
        expect(await minimumContrast(link, backdrop)).toBeGreaterThanOrEqual(4.5);
    });
});
