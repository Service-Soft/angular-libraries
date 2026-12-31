import { InputTextBadge } from './input-text-badge.model';
import { InputTextEdit } from './input-text-edit.model';
import { InputTextSegment } from './input-text-segment.model';
import { InputTextSelection } from './input-text-selection.model';

/**
 * Where an edit changed the text: what it removed of the text before it and what it inserted there.
 */
type TextChange = {
    /**
     * Where the change starts.
     */
    start: number,
    /**
     * Where what it removed of the text before ends, the start when it removed nothing.
     */
    end: number,
    /**
     * What it inserted.
     */
    inserted: string
};

/**
 * Keeps the badges of the text of an input in place while the user edits it: an edit that cuts into a badge removes
 * the badge as a whole, the badges after an edit move with their text, and the cursor and the selection never stop
 * inside one.
 */
export abstract class InputTextBadgeUtilities {
    /**
     * Resolves the badges that fit into a text, in their order: the ones inside it, which no badge before them overlaps.
     * @param text - The text.
     * @param badges - The badges.
     * @returns The badges that fit.
     */
    static resolveFitting(text: string, badges: InputTextBadge[]): InputTextBadge[] {
        const sorted: InputTextBadge[] = badges
            .filter(badge => badge.length > 0 && badge.start >= 0 && badge.start + badge.length <= text.length)
            .sort((a, b) => a.start - b.start);
        let end: number = 0;
        return sorted.filter(badge => {
            if (badge.start < end) {
                return false;
            }
            end = badge.start + badge.length;
            return true;
        });
    }

    /**
     * Resolves what an edit of the user leaves of a text with badges. A badge the edit cuts into is removed as a whole,
     * with what the user typed in its place, and a badge after the edit moves with its text.
     * @param previous - The text before the edit.
     * @param next - The text the browser made of it.
     * @param caret - Where the cursor is after the edit.
     * @param badges - The badges of the text before the edit, as resolveFitting gives them.
     * @param rewrite - Whether the text may be changed from what the user typed, which it may not while an input method
     * composes a text. A badge cut into is then only removed as a badge.
     * @returns The text, the badges and where the cursor goes.
     */
    static resolveEdit(previous: string, next: string, caret: number, badges: InputTextBadge[], rewrite: boolean): InputTextEdit {
        const change: TextChange = this.resolveChange(previous, next, caret);
        const hit: InputTextBadge[] = badges.filter(badge => this.isCut(badge, change));
        if (hit.length === 0 || !rewrite) {
            const delta: number = change.inserted.length - (change.end - change.start);
            return { value: next, badges: this.resolveMoved(badges, hit, change, delta), caret: undefined };
        }
        const start: number = Math.min(change.start, ...hit.map(badge => badge.start));
        const end: number = Math.max(change.end, ...hit.map(badge => badge.start + badge.length));
        const widened: TextChange = { start, end, inserted: change.inserted };
        const delta: number = change.inserted.length - (end - start);
        return {
            value: previous.slice(0, start) + change.inserted + previous.slice(end),
            badges: this.resolveMoved(badges, hit, widened, delta),
            caret: start + change.inserted.length
        };
    }

    /**
     * Resolves where the selection of a text with badges goes, so that neither of its ends stops inside a badge. An end
     * that moved into a badge passes it in the direction it moved, so the cursor skips a badge. A selection whose ends
     * both changed, like by a double click into a badge, grows to hold the badges it ends in.
     * @param selection - The selection the browser made.
     * @param previous - The selection before it.
     * @param badges - The badges, as resolveFitting gives them.
     * @returns The selection, undefined when it can stay as it is.
     */
    static resolveSelection(
        selection: InputTextSelection,
        previous: InputTextSelection,
        badges: InputTextBadge[]
    ): InputTextSelection | undefined {
        const bothMoved: boolean = selection.start !== selection.end
            && selection.start !== previous.start
            && selection.end !== previous.end;
        const start: number = bothMoved
            ? this.resolveOutside(selection.start, 'start', badges)
            : this.resolvePassed(selection.start, previous.start, badges);
        const end: number = selection.start === selection.end
            ? start
            : bothMoved
                ? this.resolveOutside(selection.end, 'end', badges)
                : this.resolvePassed(selection.end, previous.end, badges);
        return start === selection.start && end === selection.end ? undefined : { start, end };
    }

    /**
     * Resolves the pieces a text with badges is drawn in: the badges, and the text between them.
     * @param text - The text.
     * @param badges - The badges, as resolveFitting gives them.
     * @returns The pieces, in their order.
     */
    static resolveSegments(text: string, badges: InputTextBadge[]): InputTextSegment[] {
        const segments: InputTextSegment[] = [];
        let position: number = 0;
        for (const badge of badges) {
            if (badge.start > position) {
                segments.push({ text: text.slice(position, badge.start), badge: false });
            }
            segments.push({ text: text.slice(badge.start, badge.start + badge.length), badge: true });
            position = badge.start + badge.length;
        }
        if (position < text.length) {
            segments.push({ text: text.slice(position), badge: false });
        }
        return segments;
    }

    // the edit is placed right before the cursor, where the user typed or deleted: the browser only says what the text
    // is now, and a repeated letter would otherwise leave it open which of them changed.
    private static resolveChange(previous: string, next: string, caret: number): TextChange {
        let suffix: number = 0;
        const maxSuffix: number = Math.min(previous.length, next.length, Math.max(0, next.length - caret));
        while (suffix < maxSuffix && previous[previous.length - 1 - suffix] === next[next.length - 1 - suffix]) {
            suffix++;
        }
        let prefix: number = 0;
        const maxPrefix: number = Math.min(previous.length, next.length) - suffix;
        while (prefix < maxPrefix && previous[prefix] === next[prefix]) {
            prefix++;
        }
        return { start: prefix, end: previous.length - suffix, inserted: next.slice(prefix, next.length - suffix) };
    }

    // text typed right before or after a badge is no cut, the badge keeps its text.
    private static isCut(badge: InputTextBadge, change: TextChange): boolean {
        const end: number = badge.start + badge.length;
        return change.end > change.start
            ? change.start < end && change.end > badge.start
            : change.start > badge.start && change.start < end;
    }

    private static resolveMoved(badges: InputTextBadge[], hit: InputTextBadge[], change: TextChange, delta: number): InputTextBadge[] {
        return badges
            .filter(badge => !hit.includes(badge))
            .map(badge => badge.start >= change.end ? { ...badge, start: badge.start + delta } : badge);
    }

    private static resolvePassed(position: number, previous: number, badges: InputTextBadge[]): number {
        const badge: InputTextBadge | undefined = this.findAround(position, badges);
        if (badge == undefined) {
            return position;
        }
        const end: number = badge.start + badge.length;
        if (position === previous) {
            return position - badge.start <= end - position ? badge.start : end;
        }
        return position > previous ? end : badge.start;
    }

    private static resolveOutside(position: number, side: 'start' | 'end', badges: InputTextBadge[]): number {
        const badge: InputTextBadge | undefined = this.findAround(position, badges);
        if (badge == undefined) {
            return position;
        }
        return side === 'start' ? badge.start : badge.start + badge.length;
    }

    private static findAround(position: number, badges: InputTextBadge[]): InputTextBadge | undefined {
        return badges.find(badge => position > badge.start && position < badge.start + badge.length);
    }
}