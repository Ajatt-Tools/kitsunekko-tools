// Copyright: Ajatt-Tools and contributors; https://github.com/Ajatt-Tools
// License: GNU AGPL, version 3 or later; http://www.gnu.org/licenses/agpl.html

import { describe, expect, onTestFinished, test, vi } from "vitest";

import { bootCatalogPage, bootCopyControls } from "./site_js_helpers";

/** A denied write should select every character of the clicked command, in its own block. */
function expectCommandSelected(win: Window, command: HTMLPreElement): void {
    const selection = win.getSelection()!;
    expect(command.innerText.trim()).not.toBe("");
    expect(selection.getRangeAt(0).commonAncestorContainer).toBe(command);
    expect(selection.toString()).toBe(command.innerText);
}

describe("command copy controls", () => {
    test("installs one button per command when the entry finishes loading", async () => {
        const { win, dom } = await bootCatalogPage("anime_tv/spy×family-season-3.html");
        try {
            if (win.document.readyState !== "complete") {
                await new Promise<void>(resolve => win.addEventListener("load", () => resolve(), { once: true }));
            }
            const commands = win.document.querySelectorAll("main pre");
            expect(commands.length).toBeGreaterThan(0);
            for (const command of commands) expect(command.querySelectorAll(".code_select_button")).toHaveLength(1);
        } finally {
            dom.window.close();
        }
    });

    test.each(["missing", "throwing getter", "throwing write", "rejected write"])(
        "selects the command for a %s clipboard",
        async failure => {
            const { win, commands, buttons } = await bootCopyControls(onTestFinished);
            Object.defineProperty(win.navigator, "clipboard", {
                get() {
                    if (failure === "throwing getter") throw new Error("Access denied");
                    if (failure === "missing") return undefined;
                    if (failure === "throwing write")
                        return {
                            writeText() {
                                throw new Error("Write denied");
                            },
                        };
                    return { writeText: vi.fn().mockRejectedValue(new Error("Write denied")) };
                },
            });
            buttons[0].click();
            await vi.advanceTimersByTimeAsync(0);
            expect(buttons[0].getAttribute("status")).toBe("selected");
            expectCommandSelected(win, commands[0]);
        },
    );

    test.each([
        { next: 0, success: true },
        { next: 0, success: false },
        { next: 1, success: true },
        { next: 1, success: false },
    ])("ignores an older denial after button $next completes (success=$success)", async ({ next, success }) => {
        const { win, commands, buttons } = await bootCopyControls(onTestFinished);
        const older = Promise.withResolvers<void>();
        const newer = Promise.withResolvers<void>();
        const writeText = vi.fn().mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise);
        Object.defineProperty(win.navigator, "clipboard", { value: { writeText } });
        buttons[0].click();
        buttons[next].click();
        expect(writeText.mock.calls).toEqual([[commands[0].innerText], [commands[next].innerText]]);
        if (success) newer.resolve();
        else newer.reject(new Error("Second write denied"));
        await vi.advanceTimersByTimeAsync(0);
        older.reject(new Error("First write denied"));
        await vi.advanceTimersByTimeAsync(0);
        expect(buttons[next].getAttribute("status")).toBe(success ? "copied" : "selected");
        if (next !== 0) expect(buttons[0].hasAttribute("status")).toBe(false);
        if (success) expect(win.getSelection()!.rangeCount).toBe(0);
        else expectCommandSelected(win, commands[next]);
    });

    test("selects the whole command even if the visitor selected a word while copying", async () => {
        const { win, commands, buttons } = await bootCopyControls(onTestFinished);
        const pending = Promise.withResolvers<void>();
        Object.defineProperty(win.navigator, "clipboard", { value: { writeText: () => pending.promise } });
        buttons[0].click();
        const text = commands[0].querySelector("code")!.firstChild!;
        const selection = win.getSelection()!;
        selection.setBaseAndExtent(text, 0, text, 4);
        expect(selection.toString()).toBe("wget");
        expect(selection.toString()).not.toBe(commands[0].innerText);
        pending.reject(new Error("Write denied"));
        await vi.advanceTimersByTimeAsync(0);
        expectCommandSelected(win, commands[0]);
        expect(buttons[0].getAttribute("status")).toBe("selected");
    });

    test("gives a second click its full feedback interval", async () => {
        const { win, buttons } = await bootCopyControls(onTestFinished);
        Object.defineProperty(win.navigator, "clipboard", {
            value: { writeText: vi.fn().mockResolvedValue(undefined) },
        });
        buttons[0].click();
        await vi.advanceTimersByTimeAsync(400);
        buttons[0].click();
        await vi.advanceTimersByTimeAsync(799);
        expect(buttons[0].getAttribute("status")).toBe("copied");
        await vi.advanceTimersByTimeAsync(1);
        expect(buttons[0].hasAttribute("status")).toBe(false);
    });
});
