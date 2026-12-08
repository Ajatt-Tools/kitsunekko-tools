/**
 *
 * @licstart  The following is the entire license notice for the
 *  JavaScript code in this page.
 *
 * Copyright (C) 2026  Ajatt-Tools and contributors
 *
 * The JavaScript code in this page is free software: you can
 * redistribute it and/or modify it under the terms of the GNU Affero
 * General Public License as published by the Free Software Foundation,
 * either version 3 of the License, or (at your option) any later version.
 *
 * The code is distributed WITHOUT ANY WARRANTY; without even the
 * implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.
 * See the GNU Affero General Public License for more details.
 *
 * As additional permission under GNU Affero General Public License
 * section 7, you may distribute non-source (e.g., minimized or compacted)
 * forms of that code without the copy of the GNU Affero General Public
 * License normally required by section 4, provided you include this
 * license notice and a URL through which recipients can access the
 * Corresponding Source.
 *
 * @licend  The above is the entire license notice
 * for the JavaScript code in this page.
 *
 */

(function () {
    "use strict";

    /** Look up a catalog control by its HTML id. */
    const $ = id => document.getElementById(id);

    // Sort direction constants
    const SortDirection = {
        ASC: "sort-asc",
        DESC: "sort-desc",
    };

    // Sort state data class
    class SortState {
        constructor(column = null, isAscending = true) {
            this.currentSortColumn = column;
            this.isAscending = isAscending; // boolean to indicate sort direction
        }

        // Get the string representation of sort direction
        get direction() {
            return this.isAscending ? SortDirection.ASC : SortDirection.DESC;
        }

        // Toggle sort direction for a column
        toggleDirection(column) {
            if (this.currentSortColumn === column) {
                // Second click sorts in reverse
                this.isAscending = !this.isAscending;
            } else {
                this.isAscending = true;
                this.currentSortColumn = column;
            }
            return this.direction;
        }
    }

    // Single instance of sort state for the page
    const sortState = new SortState();

    function dateTimeZoneShort(date) {
        const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
        const format = new Intl.DateTimeFormat("en", {
            timeZone: timeZone,
            timeZoneName: "short",
        });
        return format.formatToParts(date).find(part => part.type === "timeZoneName").value;
    }

    function formatUnixTimestamp(timestamp) {
        const date = new Date(timestamp * 1000);

        // Format according to strftime("%d %b %Y %H:%M:%S") pattern
        // <td data-cell="Last modified" class="last_modified"><span class="font-mono">15 Dec 2025 07:13:38</span></td>

        const day = date.getDate().toString().padStart(2, "0");
        const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        const month = months[date.getMonth()];
        const year = date.getFullYear();

        const hours = date.getHours().toString().padStart(2, "0");
        const minutes = date.getMinutes().toString().padStart(2, "0");
        const seconds = date.getSeconds().toString().padStart(2, "0");

        return `${day} ${month} ${year} ${hours}:${minutes}:${seconds}`;
    }

    // Get sort value for a row based on column class
    function getSortValue(row, columnClass) {
        switch (columnClass) {
            case "file_size":
                return parseInt(row.getAttribute("data-file-size")) || 0;
            case "entry_type": // Type column
                return row.getAttribute("data-entry-type") || "";
            case "last_modified": // Last modified column
                return parseInt(row.getAttribute("data-timestamp")) || 0;
            default:
                const node = row.querySelector(`.${columnClass}`);
                return node ? node.textContent.toLowerCase() : "";
        }
    }

    // Compare function for sorting
    function compareRows(valueA, valueB) {
        let comparison = 0;
        if (typeof valueA === "string" && typeof valueB === "string") {
            comparison = valueA.localeCompare(valueB);
        } else if (typeof valueA === "number" && typeof valueB === "number") {
            comparison = valueA - valueB;
        } else {
            comparison = String(valueA).localeCompare(String(valueB));
        }
        return sortState.isAscending ? comparison : -comparison;
    }

    function getSortableRows(tbody) {
        return Array.from(
            // Get all sortable rows in tbody.
            tbody.querySelectorAll("tr:not(.subtitle_catalog_end):not([data-entry-type='unsorted'])"),
        );
    }

    /**
     * Sort table rows by column class and update the DOM.
     * @param {HTMLElement} entries_table
     * @param {string} columnClass
     */
    function performSort(entries_table, columnClass) {
        const tbody = entries_table.querySelector("tbody");
        // Pre-compute sort values.
        const sortData = getSortableRows(tbody).map(row => ({
            row: row,
            sort_value: getSortValue(row, columnClass),
        }));
        // Sort the pre-computed data.
        sortData.sort((rowA, rowB) => compareRows(rowA.sort_value, rowB.sort_value));
        // Update the DOM by using DocumentFragment
        const fragment = document.createDocumentFragment();
        sortData.forEach(item => fragment.appendChild(item.row));
        tbody.prepend(fragment);
    }

    /**
     * Clear the sorting state and update sort direction indicators.
     * @param {HTMLElement} entries_table
     */
    function finishSort(entries_table) {
        entries_table.removeAttribute("data-is-sorting");
        updateSortDirectionIndicators(entries_table);
    }

    /**
     * Wait for the browser to complete a full paint cycle.
     * Uses double requestAnimationFrame to guarantee that any pending
     * visual changes have been painted before the returned Promise resolves.
     * @returns {Promise<void>}
     */
    function waitForPaint() {
        return new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }

    // Sort table rows by column with class "columnClass".
    function sortTable(entries_table, columnClass) {
        sortState.toggleDirection(columnClass);
        entries_table.setAttribute("data-is-sorting", true);
        waitForPaint()
            .then(() => performSort(entries_table, columnClass))
            .catch(error => alert(`Sorting failed: ${error.message}`))
            .finally(() => finishSort(entries_table));
    }

    // Update header indicators to show sort direction (▲/▼).
    function updateSortDirectionIndicators(entries_table) {
        // Clear previous indicators
        entries_table.querySelectorAll("thead th").forEach(header => {
            header.classList.remove(SortDirection.ASC, SortDirection.DESC, "sort-indicator");
        });

        // Add indicator to current sort column
        if (sortState.currentSortColumn) {
            const currentHeader = entries_table.querySelector(`thead th.${sortState.currentSortColumn}`);
            if (currentHeader) {
                currentHeader.classList.add(sortState.direction, "sort-indicator");
            }
        }
    }

    // Add event listeners to table headers for sorting
    function addSortingListeners() {
        const sort_by = ["entry_name", "file_size", "entry_type", "english_name", "japanese_name", "last_modified"];
        document.querySelectorAll(".entries_table").forEach(entries_table => {
            // We have one table on the main page, but up to 3 tables on each entry page.
            entries_table.querySelectorAll("thead th").forEach(header => {
                const columnClass = Array.from(header.classList).find(class_name => sort_by.includes(class_name));
                if (columnClass) {
                    header.setAttribute("title", "Click to sort Table by this column.");
                    header.addEventListener("click", () => {
                        sortTable(entries_table, columnClass);
                    });
                }
            });
        });
    }

    function adjustModTimeColumnNameToLocalTimeZone() {
        // Update the header to show the local timezone abbreviation.
        for (const lastModifiedHeader of document.querySelectorAll("th.last_modified")) {
            const tzAbbreviation = dateTimeZoneShort(new Date());
            lastModifiedHeader.textContent = `Last modified (${tzAbbreviation})`;
        }
    }

    function adjustTableRowsToLocalTimeZone() {
        // Update all data rows to show modification times in local time zone.
        for (const entry of document.querySelectorAll(".entries_table tr")) {
            const timestamp = entry.getAttribute("data-timestamp");
            const last_modified = entry.querySelector("td.last_modified .font-mono");
            if (timestamp && last_modified) {
                last_modified.textContent = formatUnixTimestamp(timestamp);
            }
        }
    }

    // Multi-file download with checkboxes

    /**
     * Get all file checkboxes within a section.
     * @param {HTMLElement} section
     * @returns {HTMLInputElement[]}
     */
    function getFileCheckboxes(section) {
        // <input type="checkbox" class="file-checkbox" ... >
        return Array.from(section.querySelectorAll(".file-checkbox"));
    }

    /**
     * Get the checked file checkboxes in a section.
     * @param {HTMLElement} section
     * @returns {HTMLInputElement[]}
     */
    function getSelectedFileCheckboxes(section) {
        return getFileCheckboxes(section).filter(checkbox => checkbox.checked);
    }

    /**
     * Update the "Select all" / "Deselect all" button text based on checked count.
     * @param {HTMLElement} section
     * @param {number} checkedCount
     */
    function updateSelectAllButtonText(section, checkedCount) {
        const selectAllFilesButton = section.querySelector(".select-all-btn");
        const totalFileCount = getFileCheckboxes(section).length;
        if (selectAllFilesButton) {
            selectAllFilesButton.textContent = checkedCount === totalFileCount ? "Deselect all" : "Select all";
        }
    }

    /**
     * Update the download button's selected count and disabled state.
     * @param {HTMLElement} section
     * @param {number} checkedCount
     */
    function updateSelectedSubtitleCount(section, checkedCount) {
        const downloadButton = section.querySelector(".download-selected-btn");
        const selectedCountSpan = section.querySelector(".selected-count");
        if (downloadButton && selectedCountSpan) {
            selectedCountSpan.textContent = String(checkedCount);
            downloadButton.disabled = checkedCount === 0;
        }
    }

    /**
     * Update the download button's selected count and disabled state for a section.
     * Also updates the "Select all" / "Deselect all" button text.
     * @param {HTMLElement} section
     */
    function updateDownloadBar(section) {
        const checkedCount = getSelectedFileCheckboxes(section).length;
        updateSelectAllButtonText(section, checkedCount);
        updateSelectedSubtitleCount(section, checkedCount);
    }

    /**
     * Toggle all file checkboxes within the section.
     * If all are checked, uncheck all; otherwise, check all.
     * @param {HTMLElement} section
     */
    function toggleSelectAll(section) {
        const checkboxes = getFileCheckboxes(section);
        const allChecked = checkboxes.every(cb => cb.checked);
        checkboxes.forEach(cb => {
            cb.checked = !allChecked;
        });
        updateDownloadBar(section);
    }

    /**
     * Get the inclusive checkbox range between two checkboxes in document order.
     * @param {HTMLInputElement[]} checkboxes
     * @param {HTMLInputElement} rangeStart
     * @param {HTMLInputElement} rangeEnd
     * @returns {HTMLInputElement[]}
     */
    function getCheckboxRange(checkboxes, rangeStart, rangeEnd) {
        const startIndex = checkboxes.indexOf(rangeStart);
        const endIndex = checkboxes.indexOf(rangeEnd);
        if (startIndex === -1 || endIndex === -1) {
            return [];
        }
        return checkboxes.slice(Math.min(startIndex, endIndex), Math.max(startIndex, endIndex) + 1);
    }

    /**
     * Apply the current checkbox state to every checkbox in the clicked range.
     * @param {HTMLElement} section
     * @param {HTMLInputElement} rangeStart
     * @param {HTMLInputElement} rangeEnd
     */
    function selectCheckboxRange(section, rangeStart, rangeEnd) {
        getCheckboxRange(getFileCheckboxes(section), rangeStart, rangeEnd).forEach(checkbox => {
            checkbox.checked = rangeEnd.checked;
        });
    }

    /**
     * Trigger a browser download from a Blob.
     * @param {Blob} blob
     * @param {string} filename
     */
    function triggerBlobDownload(blob, filename) {
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement("a");
        try {
            anchor.href = url;
            anchor.download = filename;
            document.body.appendChild(anchor);
            anchor.click();
        } finally {
            anchor.remove();
            URL.revokeObjectURL(url);
        }
    }

    /**
     * Fetch a single file as a blob, returning its filename and data.
     * @param {string} url
     * @param {string} filename
     * @returns {Promise<{filename: string, blob: Blob}>}
     */
    async function fetchFileAsBlob(url, filename) {
        const response = await fetch(url);
        if (!response.ok) {
            throw new Error(`Failed to fetch ${filename}: ${response.status} ${response.statusText}`);
        }
        return { filename: filename, blob: await response.blob() };
    }

    /**
     * Fetch the file associated with a checkbox element as a blob.
     * @param {HTMLInputElement} checkbox
     * @returns {Promise<{filename: string, blob: Blob}>}
     */
    function fetchCheckboxFile(checkbox) {
        return fetchFileAsBlob(checkbox.getAttribute("data-download-url"), checkbox.getAttribute("data-filename"));
    }

    /**
     * Fetch a file by URL and trigger its download.
     * @param {string} url
     * @param {string} filename
     */
    function fetchAndDownload(url, filename) {
        fetchFileAsBlob(url, filename)
            .then(({ blob, filename }) => triggerBlobDownload(blob, filename))
            .catch(error => alert(`Download failed: ${error.message}`));
    }

    /**
     * Fetch and download the file associated with a single checkbox.
     * @param {HTMLInputElement} checkbox
     */
    function downloadSingleFile(checkbox) {
        fetchAndDownload(checkbox.getAttribute("data-download-url"), checkbox.getAttribute("data-filename"));
    }

    /**
     * Create a zip archive from fetched file results and trigger its download.
     * @param {{filename: string, blob: Blob}[]} results
     * @param {string} entryName
     * @returns {Promise<void>}
     */
    function zipAndDownload(results, entryName) {
        const zip = new JSZip();
        results.forEach(({ filename, blob }) => zip.file(filename, blob));
        return zip.generateAsync({ type: "blob" }).then(zipBlob => triggerBlobDownload(zipBlob, `${entryName}.zip`));
    }

    /**
     * Download selected files as a zip archive using JSZip.
     * If only one file is selected, download it directly.
     * @param {HTMLElement} section
     */
    function downloadSelected(section) {
        const checked = getSelectedFileCheckboxes(section);
        if (checked.length === 0) {
            return;
        }

        if (checked.length === 1) {
            downloadSingleFile(checked[0]);
            return;
        }

        // Multiple files: fetch all, then zip.
        const entryName = section.getAttribute("data-entry-name") || "subtitles";
        section.setAttribute("data-is-downloading", "true");
        Promise.all(checked.map(fetchCheckboxFile))
            .then(results => zipAndDownload(results, entryName))
            .catch(error => alert(`Download failed: ${error.message}`))
            .finally(() => section.removeAttribute("data-is-downloading"));
    }

    /**
     * Add file checkbox listeners and keep a Shift-click anchor local to one subtitle section.
     * @param {HTMLElement} section
     */
    function addCheckboxListeners(section) {
        let lastClickedCheckbox = null;
        for (const checkbox of getFileCheckboxes(section)) {
            checkbox.addEventListener("change", () => updateDownloadBar(section));
            checkbox.addEventListener("click", event => {
                if (event.shiftKey && lastClickedCheckbox) {
                    selectCheckboxRange(section, lastClickedCheckbox, checkbox);
                }
                lastClickedCheckbox = checkbox;
            });
        }
    }

    /**
     * Initialize checkbox listeners and download buttons for all entry sections.
     */
    function initDownloadCheckboxes() {
        for (const section of document.querySelectorAll("section[data-entry-name]")) {
            addCheckboxListeners(section);

            // "Select all" button.
            const selectAllBtn = section.querySelector(".select-all-btn");
            if (selectAllBtn) {
                selectAllBtn.addEventListener("click", () => toggleSelectAll(section));
            }

            // "Download selected" button.
            const downloadBtn = section.querySelector(".download-selected-btn");
            if (downloadBtn) {
                downloadBtn.addEventListener("click", () => downloadSelected(section));
            }

            // Intercept direct link clicks to force download (cross-origin URLs ignore the download attribute).
            for (const link of section.querySelectorAll("a[download]")) {
                link.addEventListener("click", event => {
                    event.preventDefault();
                    fetchAndDownload(link.href, link.download);
                });
            }
        }
    }

    function remove_no_js_elements() {
        document.querySelectorAll(".no-js").forEach(el => el.classList.remove("no-js"));
        document.querySelectorAll(".no-js-msg").forEach(el => el.remove());
    }

    /**
     * Close the mobile sidebar menu by unchecking the #menu-btn checkbox.
     * The sidebar visibility is CSS-controlled via the :checked pseudo-class.
     */
    function close_sidebar() {
        const btn = document.querySelector("#menu-btn");
        if (btn) {
            btn.checked = false;
        }
    }

    /**
     * Dismiss the menu when a click lands outside the header and sidebar.
     * https://github.com/tatsumoto-ren/tatsumoto-ren.github.io/blob/5e1c932e4dcd8b730c108d7290aa6ad0ce06d9a9/blog/res/blog.js#L287-L295
     */
    function closeSidebarOnOutsideClick(event) {
        // Inert content sends outside clicks to the body, not necessarily to the catalog wrapper.
        if (event.target instanceof Element && !event.target.closest("header, #sidebar")) {
            close_sidebar();
        }
    }

    /** Wire sidebar dismissal on catalog index and entry pages. */
    function initSidebar() {
        document.addEventListener("click", closeSidebarOnOutsideClick);
        document.querySelector("#sidebar-go-top")?.addEventListener("click", close_sidebar);
    }

    // Theme selection adapted from:
    // https://github.com/tatsumoto-ren/tatsumoto-ren.github.io/blob/5e1c932e4dcd8b730c108d7290aa6ad0ce06d9a9/blog/res/blog.js#L239-L259
    const ThemePicker = Object.freeze({
        key: "blog-theme",
        /** Use the default theme if the browser blocks storage access. */
        readPreference() {
            try {
                return localStorage.getItem(this.key);
            } catch (error) {
                console.log("Could not read the saved theme. Using light for this visit.", error);
                return null;
            }
        },
        /** Remember the current theme when the browser allows writes. */
        savePreference(theme) {
            try {
                localStorage.setItem(this.key, theme);
            } catch (error) {
                console.log("Could not save the selected theme. It still applies for this visit.", error);
            }
        },
        /** Apply a theme immediately, independently of whether it can be saved. */
        set_onclick_handlers() {
            document.querySelectorAll(`input[name="${this.key}"]`).forEach(input_element => {
                input_element.addEventListener("click", () => {
                    // fallback for no :has() support
                    document.documentElement.className = input_element.id;
                    this.savePreference(input_element.id);
                });
            });
        },
        /** Restore the saved theme, defaulting to light. */
        restore_theme_on_load() {
            const savedTheme = this.readPreference();
            const controls = document.querySelectorAll(`input[name="${this.key}"]`);
            // A stale preference may no longer correspond to a theme control.
            const selected = Array.from(controls).find(input => input.id === savedTheme) ?? $("light");
            selected.checked = true;
            document.documentElement.className = selected.id;
        },
        /** Initialize the three theme controls on the catalog page. */
        init() {
            this.restore_theme_on_load();
            this.set_onclick_handlers();
        },
    });

    /**
     * Copy the command text, letting the caller select it manually if copying fails.
     * https://github.com/tatsumoto-ren/tatsumoto-ren.github.io/blob/5e1c932e4dcd8b730c108d7290aa6ad0ce06d9a9/blog/res/blog.js#L42-L77
     * @param {string} str - Rendered code from the clicked block.
     * @returns {Promise<void>} Rejects even if clipboard access throws before writeText returns a promise.
     */
    const copy_to_clipboard = async str => {
        const clipboard = navigator.clipboard;
        if (!clipboard?.writeText) throw new Error("The Clipboard API is not available.");
        return clipboard.writeText(str);
    };

    /** Select the command block's contents so the visitor can copy them manually. */
    const select_text = text_node => {
        const [range, sel] = [document.createRange(), window.getSelection()];
        range.selectNodeContents(text_node);
        sel.removeAllRanges();
        sel.addRange(range);
    };

    const COPY_FEEDBACK_MS = 800;

    // All copy buttons share the document selection. A late denial must not select an older block.
    let latestCopyClick = 0;

    /** Create a copy button with its own feedback timer. */
    const create_code_select_button = text_node => {
        let feedbackTimer;
        return Object.assign(document.createElement("button"), {
            type: "button",
            className: "code_select_button",
            title: "Copy to clipboard",
            onclick: async click => {
                const button = click.currentTarget;
                const thisClick = ++latestCopyClick;
                clearTimeout(feedbackTimer);
                button.removeAttribute("status");
                const status = await copy_to_clipboard(text_node.innerText).then(
                    () => "copied",
                    () => "selected",
                );
                // Clipboard requests can finish in a different order than the clicks.
                if (thisClick !== latestCopyClick) return;
                if (status === "selected") select_text(text_node);
                button.setAttribute("status", status);
                feedbackTimer = setTimeout(() => button.removeAttribute("status"), COPY_FEEDBACK_MS);
            },
        });
    };

    /** Return whether an anchor points to a different host.
     * https://github.com/tatsumoto-ren/tatsumoto-ren.github.io/blob/5e1c932e4dcd8b730c108d7290aa6ad0ce06d9a9/blog/res/blog.js#L38-L40
     */
    const is_external = anchor => {
        return anchor.host && anchor.host !== window.location.host;
    };

    /** Open external links in a new tab without changing existing targets on local links. */
    function open_all_external_links_in_a_new_tab() {
        // Walk the anchors directly so a large catalog index needs no temporary link arrays.
        for (const anchor of document.getElementsByTagName("a")) {
            if (is_external(anchor)) {
                anchor.target = "_blank";
            }
        }
    }

    /** Initialize the catalog controls and sidebar. */
    function main() {
        remove_no_js_elements();
        adjustModTimeColumnNameToLocalTimeZone();
        adjustTableRowsToLocalTimeZone();
        addSortingListeners();
        initDownloadCheckboxes();
        initSidebar();
        ThemePicker.init();
        open_all_external_links_in_a_new_tab();
        document.querySelectorAll("main pre").forEach(pre => pre.append(create_code_select_button(pre)));
    }

    document.addEventListener("DOMContentLoaded", main);
})();
