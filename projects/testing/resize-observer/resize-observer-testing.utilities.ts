/**
 * The observers of the page, which resize calls back.
 */
const observers: Set<FakeResizeObserver> = new Set();

/**
 * A ResizeObserver that calls back only once a test says that sizes changed, as jsdom has no layout and nothing in it
 * ever changes its size by itself.
 */
class FakeResizeObserver implements ResizeObserver {
    // what is observed, so that an observer that observes nothing is not called back, like in a browser
    private readonly targets: Set<Element> = new Set();

    constructor(private readonly callback: ResizeObserverCallback) {
        observers.add(this);
    }

    /**
     * Observes the target, which is called back on resize.
     * @param target - The element to observe.
     */
    observe(target: Element): void {
        this.targets.add(target);
    }

    /**
     * Stops observing the target.
     * @param target - The element to stop observing.
     */
    unobserve(target: Element): void {
        this.targets.delete(target);
    }

    /**
     * Stops observing everything.
     */
    disconnect(): void {
        this.targets.clear();
        observers.delete(this);
    }

    /**
     * Calls back, if anything is observed.
     */
    notify(): void {
        if (this.targets.size > 0) {
            // what changed isn't known, as jsdom has no sizes. The components read the sizes themselves.
            this.callback([], this);
        }
    }
}

/**
 * Utilities for testing what watches sizes in jsdom.
 */
export abstract class ResizeObserverTestingUtilities {
    /**
     * Lets components create a ResizeObserver in jsdom, which has none: it observes, but only calls back on
     * resize, as nothing in jsdom has a size that could change. Test the layout itself in a real browser. A
     * ResizeObserver jsdom has is left as it is.
     * @returns A function that removes it again.
     */
    static addResizeObservers(): () => void {
        if ('ResizeObserver' in globalThis) {
            return () => undefined;
        }
        globalThis.ResizeObserver = FakeResizeObserver;
        return () => {
            observers.clear();
            Reflect.deleteProperty(globalThis, 'ResizeObserver');
        };
    }

    /**
     * Calls back every observer that observes something, like a browser after a size changed. Set the sizes the
     * components read, like the scrollWidth, before.
     */
    static resize(): void {
        for (const observer of observers) {
            observer.notify();
        }
    }
}