// Copyright: Ajatt-Tools and contributors; https://github.com/Ajatt-Tools
// License: GNU AGPL, version 3 or later; http://www.gnu.org/licenses/agpl.html

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { JSDOM } from "jsdom";

const dirname = path.dirname(fileURLToPath(import.meta.url));
const siteScriptPath = path.join(dirname, "..", "resources", "site.js");
const siteScript = fs.readFileSync(siteScriptPath, "utf8");
const generatedSitePath = path.join(dirname, "..", "_site");

/** List the real generated catalog pages so navigation tests cover every page type. */
export function listCatalogPages(): string[] {
    return fs
        .readdirSync(generatedSitePath, { recursive: true })
        .filter(name => name.endsWith(".html"))
        .sort();
}

/**
 * Load a generated catalog page with only the catalog's own script.
 * Configure the window before startup to simulate a returning visitor or a browser storage policy.
 */
export async function bootCatalogPage(
    page: string,
    configure?: (win: Window) => void,
): Promise<{ dom: JSDOM; win: Window }> {
    const dom = new JSDOM(fs.readFileSync(path.join(generatedSitePath, page), "utf8"), {
        runScripts: "outside-only",
        url: `https://subtitles.example.test/${page}`,
    });
    configure?.(dom.window);
    await loadSiteScript(dom.window);
    return { dom, win: dom.window };
}

/** Simulate denied storage access or a saved theme that can be read but not overwritten. */
export function restrictThemeStorage(window: Window, policy: "blocked access" | "read-only storage"): void {
    if (policy === "blocked access") {
        Object.defineProperty(window, "localStorage", {
            get() {
                throw new DOMException("Storage blocked", "SecurityError");
            },
        });
    } else {
        window.localStorage.setItem("blog-theme", "pink");
        Object.defineProperty(Object.getPrototypeOf(window.localStorage), "setItem", {
            value() {
                throw new DOMException("Storage full", "QuotaExceededError");
            },
        });
    }
}

/** Return all command blocks and their copy buttons in document order. Register cleanup for the isolated window. */
export async function bootCopyControls(
    cleanup: (callback: () => void) => void,
): Promise<{ win: Window; commands: HTMLPreElement[]; buttons: HTMLButtonElement[] }> {
    const { dom, win } = await bootCatalogPage("anime_tv/spy×family-season-3.html");
    cleanup(() => dom.window.close());
    const commands = [...win.document.querySelectorAll<HTMLPreElement>("main pre")];
    for (const command of commands) {
        // JSDOM has no layout engine. Supply the rendered command text a browser passes to the clipboard.
        Object.defineProperty(command, "innerText", { value: command.querySelector("code")!.textContent });
    }
    return { win, commands, buttons: commands.map(command => command.querySelector<HTMLButtonElement>("button")!) };
}

type SectionOptions = {
    type: string;
    count: number;
};

type BootSiteOptions = {
    sections?: SectionOptions[];
};

/**
 * Build one subtitle checkbox table row for the test DOM.
 * @param sectionType Subtitle format represented by the row.
 * @param index One-based row index.
 * @returns HTML for one checkbox row.
 */
function checkboxRow(sectionType: string, index: number): string {
    return `
    <tr data-timestamp="${index}" data-file-size="${index}">
      <td data-cell="#" class="entry_number"><span class="font-mono">${index}</span></td>
      <td data-cell="Name" class="entry_name">
        <input type="checkbox" class="file-checkbox" data-download-url="/subtitles/${sectionType}/${index}.srt" data-filename="${sectionType}-${index}.srt">
        <a href="/subtitles/${sectionType}/${index}.srt" download="${sectionType}-${index}.srt">${sectionType}-${index}.srt</a>
      </td>
      <td data-cell="Size" class="file_size"><span class="font-mono">${index} B</span></td>
      <td data-cell="Last modified" class="last_modified"><span class="font-mono">01 Jan 2026 00:00:00</span></td>
    </tr>`;
}

/**
 * Build one subtitle format section for the test DOM.
 * @param options Subtitle format and number of rows to create.
 * @returns HTML for one subtitle section.
 */
function subtitleSection({ type, count }: SectionOptions): string {
    return `
    <section class="group_${type}" data-entry-name="Example ${type}">
      <div class="button_row_container download_bar">
        <button type="button" class="select-all-btn">Select all</button>
        <button type="button" class="download-selected-btn" disabled>Download selected (<span class="selected-count">0</span>)</button>
      </div>
      <table class="entries_table file_list_table">
        <thead>
          <tr>
            <th scope="col" class="entry_number">#</th>
            <th scope="col" class="entry_name">Name</th>
            <th scope="col" class="file_size">Size</th>
            <th scope="col" class="last_modified">Last modified (UTC)</th>
          </tr>
        </thead>
        <tbody>${Array.from({ length: count }, (_, index) => checkboxRow(type, index + 1)).join("")}</tbody>
      </table>
    </section>`;
}

/**
 * Create an isolated catalog DOM containing the requested subtitle sections.
 * @param options Optional section definitions.
 * @returns The isolated JSDOM instance.
 */
function makeSiteDom({ sections = [{ type: "srt", count: 4 }] }: BootSiteOptions = {}): JSDOM {
    const themes = ["light", "pink", "dark"].map(id => `<input type="radio" name="blog-theme" id="${id}">`).join("");
    return new JSDOM(`${themes}<main class="no-js">${sections.map(subtitleSection).join("")}</main>`, {
        runScripts: "outside-only",
        url: "https://subtitles.example.test/anime_tv/example.html",
    });
}

/**
 * Evaluate the script before JSDOM fires DOMContentLoaded, then wait for its handlers.
 * @param win Window belonging to the isolated test DOM.
 */
async function loadSiteScript(win: Window): Promise<void> {
    win.eval(`${siteScript}\n//# sourceURL=file://${siteScriptPath}`);
    // Dispatching a synthetic event here would install a second set of handlers at native load.
    await new Promise<void>(resolve =>
        win.document.addEventListener("DOMContentLoaded", () => resolve(), { once: true }),
    );
}

/**
 * Create and initialize an isolated catalog page for a test.
 * @param options Optional section definitions.
 * @returns The DOM, its window, and initialized subtitle sections.
 */
export async function bootSite(
    options: BootSiteOptions = {},
): Promise<{ dom: JSDOM; win: Window; sections: HTMLElement[] }> {
    const dom = makeSiteDom(options);
    const win = dom.window;
    win.URL.createObjectURL = () => "blob:subtitles-test";
    win.URL.revokeObjectURL = () => {};
    await loadSiteScript(win);
    return {
        dom,
        win,
        sections: [...win.document.querySelectorAll("section[data-entry-name]")] as HTMLElement[],
    };
}

/**
 * Return all file checkboxes in a subtitle section.
 * @param section Subtitle section to query.
 * @returns File checkboxes in document order.
 */
export function checkboxes(section: HTMLElement): HTMLInputElement[] {
    return [...section.querySelectorAll(".file-checkbox")] as HTMLInputElement[];
}

/**
 * Dispatch a realistic checkbox click with an optional Shift modifier.
 * @param win Window used to construct the mouse event.
 * @param checkbox Checkbox receiving the click.
 * @param shiftKey Whether the Shift key is pressed.
 */
export function clickCheckbox(win: Window, checkbox: HTMLInputElement, shiftKey = false): void {
    checkbox.dispatchEvent(new win.MouseEvent("click", { bubbles: true, shiftKey }));
}

/**
 * Read the displayed selected-file count from a subtitle section.
 * @param section Subtitle section to query.
 * @returns Displayed selected-file count.
 */
export function selectedCount(section: HTMLElement): string {
    return section.querySelector(".selected-count")?.textContent ?? "";
}

/**
 * Return the download button from a subtitle section.
 * @param section Subtitle section to query.
 * @returns The section's download button.
 */
export function downloadButton(section: HTMLElement): HTMLButtonElement {
    const win = section.ownerDocument.defaultView;
    const button = section.querySelector(".download-selected-btn");
    if (!win || !(button instanceof win.HTMLButtonElement)) {
        throw new Error("download button not found");
    }
    return button;
}
