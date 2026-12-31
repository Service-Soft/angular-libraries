import { DomTestingUtilities } from 'testing/dom';

/**
 * Utilities for using forms in jsdom the way a user does: typing into inputs and pressing buttons. Render afterwards,
 * like with `fixture.whenStable()`.
 */
export abstract class FormTestingUtilities {
    /**
     * Finds an input by its name.
     * @param root - The element the input is in.
     * @param name - The name of the input.
     * @returns The input, or null when there is none.
     */
    static findInput(root: ParentNode, name: string): HTMLInputElement | null {
        return root.querySelector<HTMLInputElement>(`input[name="${name}"]`);
    }

    /**
     * Finds an input by the text of its label, like a user does, ignoring the mark of a required one after it.
     * @param root - The element the input and its label are in.
     * @param label - The text of the label.
     * @returns The input, or undefined when there is none.
     */
    static findLabelledInput(root: ParentNode, label: string): HTMLInputElement | undefined {
        const input: Element | undefined = this.findLabelled(root, label);
        return input instanceof HTMLInputElement ? input : undefined;
    }

    /**
     * Finds a field of several lines by the text of its label, like a user does, ignoring the mark of a required one
     * after it.
     * @param root - The element the field and its label are in.
     * @param label - The text of the label.
     * @returns The field, or undefined when there is none.
     */
    static findLabelledTextarea(root: ParentNode, label: string): HTMLTextAreaElement | undefined {
        const textarea: Element | undefined = this.findLabelled(root, label);
        return textarea instanceof HTMLTextAreaElement ? textarea : undefined;
    }

    /**
     * Finds a native select by the text of its label, like a user does, ignoring the mark of a required one after it.
     * A select of ui is hidden behind its combobox, which this doesn't find.
     * @param root - The element the select and its label are in.
     * @param label - The text of the label.
     * @returns The select, or undefined when there is none.
     */
    static findLabelledSelect(root: ParentNode, label: string): HTMLSelectElement | undefined {
        const select: Element | undefined = this.findLabelled(root, label);
        return select instanceof HTMLSelectElement ? select : undefined;
    }

    /**
     * Finds the input a searchable select or multi select of ui is typed in by the text of its label, like a user does,
     * ignoring the mark of a required one after it. The label is the one of the native select underneath, which
     * labels the input as well.
     * @param root - The element the select and its label are in.
     * @param label - The text of the label.
     * @returns The input, or undefined when there is none.
     */
    static findLabelledCombobox(root: ParentNode, label: string): HTMLInputElement | undefined {
        const element: HTMLLabelElement | undefined = [...root.querySelectorAll('label')]
            .find(candidate => candidate.textContent.replace('*', '').trim() === label);
        return element == undefined
            ? undefined
            : root.querySelector<HTMLInputElement>(`input[role="combobox"][aria-labelledby="${CSS.escape(element.id)}"]`) ?? undefined;
    }

    /**
     * Types a value into an input, which fires its input event like typing does.
     * @param root - The element the input is in.
     * @param name - The name of the input.
     * @param value - The value to type.
     * @throws {Error} When there is no such input.
     */
    static type(root: ParentNode, name: string, value: string): void {
        const input: HTMLInputElement | null = this.findInput(root, name);
        if (input == undefined) {
            throw new Error(`There is no input named "${name}".`);
        }
        input.value = value;
        input.dispatchEvent(new Event('input'));
    }

    /**
     * Clicks the button or link of a name: its text, or its aria-label, which names an icon button.
     * @param root - The element the button is in.
     * @param text - The text or the aria-label of the button.
     * @throws {Error} When there is no such button or link.
     */
    static click(root: ParentNode, text: string): void {
        const element: HTMLElement | undefined = DomTestingUtilities.findNamed<HTMLElement>(root, 'button, a', text)[0];
        if (element == undefined) {
            throw new Error(`There is no button or link "${text}".`);
        }
        element.click();
    }

    /**
     * Gets the text of the first element that matches a selector.
     * @param root - The element to look in.
     * @param selector - The css selector, like '[role="alert"]'.
     * @returns The trimmed text, or an empty string when nothing matches.
     */
    static getText(root: ParentNode, selector: string): string {
        return root.querySelector(selector)?.textContent.trim() ?? '';
    }

    private static findLabelled(root: ParentNode, label: string): Element | undefined {
        const element: HTMLLabelElement | undefined = [...root.querySelectorAll('label')]
            .find(candidate => candidate.textContent.replace('*', '').trim() === label);
        return element == undefined ? undefined : root.querySelector(`#${CSS.escape(element.htmlFor)}`) ?? undefined;
    }
}