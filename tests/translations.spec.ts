import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

import type { ɵParsedMessage, ɵParsedTranslation } from '@angular/localize';
import { Xliff1TranslationParser } from '@angular/localize/tools';
import { describe, expect, test } from 'vitest';

import { type TranslationUnit, type TranslationUpdate, TranslationUtilities } from '../scripts/translations';

const ROOT: string = path.resolve(import.meta.dirname, '..');

/**
 * The translation file as Angular loads it when an app is built. The declarations of `@angular/localize/tools` import
 * `ɵParsedTranslation` from an index the package doesn't ship, so its own type of the translations is unresolved.
 */
type TranslationBundle = Omit<ReturnType<Xliff1TranslationParser['parse']>, 'translations'> & {
    /**
     * The translations by the id of their text.
     */
    translations: Record<string, ɵParsedTranslation | undefined>
};

/**
 * The parts of the package.json of a built library this test reads.
 */
type BuiltManifest = {
    /**
     * The translation files by their locale, relative to the package.
     */
    translations?: Record<string, string>
};

/**
 * Parses a translation file with the parser of Angular, the one an app uses to translate its texts.
 * @param filePath - The path of the file.
 * @returns What Angular reads from it.
 * @throws {Error} When Angular can't read it as XLIFF 1.2.
 */
function resolveBundle(filePath: string): TranslationBundle {
    const parser: Xliff1TranslationParser = new Xliff1TranslationParser();
    const content: string = readFileSync(filePath, 'utf8');
    const analysis: ReturnType<Xliff1TranslationParser['analyze']> = parser.analyze(filePath, content);
    if (!analysis.canParse) {
        throw new Error(analysis.diagnostics.formatDiagnostics(`${filePath} is no XLIFF 1.2 file:`));
    }
    return parser.parse(filePath, content, analysis.hint);
}

// every published library with texts, by its directory
const LIBRARY_MESSAGES: Map<string, ɵParsedMessage[]> = new Map(
    TranslationUtilities.findLibraries(path.join(ROOT, 'projects'))
        .map(libraryPath => [libraryPath, TranslationUtilities.resolveMessages(libraryPath)] as const)
        .filter(([libraryPath, messages]) => {
            return messages.length > 0 || existsSync(TranslationUtilities.getTranslationFilePath(libraryPath));
        })
);

test('the libraries have texts to translate', () => {
    expect(LIBRARY_MESSAGES.size).toBeGreaterThan(0);
});

describe.each([...LIBRARY_MESSAGES.keys()].map(libraryPath => path.basename(libraryPath)))('%s', library => {
    const libraryPath: string = path.join(ROOT, 'projects', library);
    const messages: ɵParsedMessage[] = LIBRARY_MESSAGES.get(libraryPath) ?? [];
    const filePath: string = TranslationUtilities.getTranslationFilePath(libraryPath);
    const fileUnits: TranslationUnit[] = existsSync(filePath) ? TranslationUtilities.parseUnits(readFileSync(filePath, 'utf8')) : [];
    const sourceUnits: TranslationUnit[] = TranslationUtilities.resolveSourceUnits(messages);

    test('its translation file has a unit for each of its texts and none for others, as the code extracts it', () => {
        const message: string = 'run `npm run translations:update`';
        expect(fileUnits.map(unit => unit.id).sort(), message).toEqual(sourceUnits.map(unit => unit.id).sort());
        expect(Object.fromEntries(fileUnits.map(unit => [unit.id, unit.source])), message)
            .toEqual(Object.fromEntries(sourceUnits.map(unit => [unit.id, unit.source])));
    });

    test('every text has a German target', () => {
        expect(fileUnits.filter(unit => !unit.target?.trim()).map(unit => unit.id)).toEqual([]);
    });

    test('Angular reads the targets with the placeholders of their source', () => {
        const bundle: TranslationBundle = resolveBundle(filePath);

        expect(bundle.diagnostics.messages.filter(diagnostic => diagnostic.type === 'error')).toEqual([]);
        expect(bundle.locale).toBe('de');
        for (const message of messages) {
            const id: string = message.customId ?? message.id;
            // the order of the placeholders may change in German, but none may be missing or added
            expect([...bundle.translations[id]?.placeholderNames ?? []].sort(), id).toEqual([...message.placeholderNames].sort());
        }
    });

    test('its package ships the translation and names it in its package.json', () => {
        const distPath: string = path.join(ROOT, 'dist', library);
        const manifest: BuiltManifest = JSON.parse(readFileSync(path.join(distPath, 'package.json'), 'utf8')) as BuiltManifest;

        expect(manifest.translations).toEqual({ de: './locale/messages.de.xlf' });
        expect(readFileSync(path.join(distPath, 'locale/messages.de.xlf'), 'utf8')).toBe(readFileSync(filePath, 'utf8'));
    });
});

describe('TranslationUtilities', () => {
    const unit: (id: string, source: string, target?: string) => TranslationUnit = (id, source, target) => {
        return target == undefined ? { id, source } : { id, source, target };
    };

    test('keeps the targets of known texts, adds new texts without one and removes texts that are gone', () => {
        const update: TranslationUpdate = TranslationUtilities.updateUnits(
            [unit('b.save', 'Save'), unit('a.new', 'New')],
            [unit('b.save', 'Save', 'Speichern'), unit('c.gone', 'Gone', 'Weg')]
        );

        expect(update).toEqual({
            units: [unit('a.new', 'New'), unit('b.save', 'Save', 'Speichern')],
            addedIds: ['a.new'],
            removedIds: ['c.gone'],
            changedIds: [],
            untranslatedIds: ['a.new']
        });
    });

    test('keeps the target of a text whose source changed and reports it for a review', () => {
        const page: string = '<x id="page" equiv-text="page"/>';
        const update: TranslationUpdate = TranslationUtilities.updateUnits(
            [unit('a.page', `Page ${page} of all`)],
            [unit('a.page', `Page ${page}`, `Seite ${page}`)]
        );

        expect(update.units).toEqual([unit('a.page', `Page ${page} of all`, `Seite ${page}`)]);
        expect(update.changedIds).toEqual(['a.page']);
        expect(update.untranslatedIds).toEqual([]);
    });

    test('reads back the units it writes', () => {
        const units: TranslationUnit[] = [
            unit('a.apostrophe', 'Can&apos;t', 'Geht nicht'),
            unit('b.placeholder', 'Filter <x id="column" equiv-text="column"/>', '<x id="column" equiv-text="column"/> filtern'),
            unit('c.untranslated', 'New')
        ];

        expect(TranslationUtilities.parseUnits(TranslationUtilities.serializeUnits(units))).toEqual(units);
    });
});