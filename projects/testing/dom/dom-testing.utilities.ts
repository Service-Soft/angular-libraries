/**
 * Utilities for finding what a view renders later, in tests and in the play functions of stories.
 */
export abstract class DomTestingUtilities {
    /**
     * Waits for an element the view renders once it is clicked or once the api answered. Gives up after 5 seconds.
     * @param root - The element or document to look in.
     * @param selector - The selector of the element.
     * @param text - The text the element has, without the whitespace around it. Any text when left out.
     * @returns The first element that matches.
     */
    static async waitForElement<T extends Element>(root: ParentNode, selector: string, text?: string): Promise<T> {
        for (let attempt: number = 0; attempt < 250; attempt++) {
            const found: T | undefined = [...root.querySelectorAll<T>(selector)]
                .find(element => text == undefined || element.textContent.trim() === text);
            if (found != undefined) {
                return found;
            }
            await new Promise(resolve => setTimeout(resolve, 20));
        }
        throw new Error(`Nothing matches ${selector}.`);
    }

    /**
     * Finds the elements of a selector by their name: their text, or their aria-label, which names an icon button.
     * @param root - The element or document to look in.
     * @param selector - The selector of the elements, like 'button'.
     * @param name - The text or the aria-label, without the whitespace around it.
     * @returns The elements, none when there are none.
     */
    static findNamed<T extends Element>(root: ParentNode, selector: string, name: string): T[] {
        return [...root.querySelectorAll<T>(selector)]
            .filter(element => element.textContent.trim() === name || element.getAttribute('aria-label') === name);
    }

    /**
     * Finds a button by its name: its text, or its aria-label.
     * @param root - The element or document the button is in.
     * @param name - The text or the aria-label.
     * @returns The first button of the name.
     * @throws {Error} When there is none.
     */
    static findButton(root: ParentNode, name: string): HTMLButtonElement {
        const button: HTMLButtonElement | undefined = this.findNamed<HTMLButtonElement>(root, 'button', name)[0];
        if (button == undefined) {
            throw new Error(`There is no button "${name}".`);
        }
        return button;
    }

    /**
     * Finds the buttons of a name: their text, or their aria-label.
     * @param root - The element or document the buttons are in.
     * @param name - The text or the aria-label.
     * @returns The buttons, none when there are none.
     */
    static findButtons(root: ParentNode, name: string): HTMLButtonElement[] {
        return this.findNamed<HTMLButtonElement>(root, 'button', name);
    }
}