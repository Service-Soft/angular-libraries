import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

import { type AbsoluteFsPath, ConsoleLogger, LogLevel, NodeJSFileSystem } from '@angular/compiler-cli/private/localize';
import type { ɵParsedMessage } from '@angular/localize';
import { checkDuplicateMessages, type Diagnostics, MessageExtractor, Xliff1TranslationSerializer } from '@angular/localize/tools';
import ts from 'typescript';

import { BumpVersionUtilities } from './bump-version.ts';

/**
 * The file of a library with the German translation of its texts, relative to the library.
 */
const TRANSLATION_FILE: string = 'locale/messages.de.xlf';

/**
 * One text of a library in a translation file.
 */
export type TranslationUnit = {
    /**
     * The custom id of the text, like 'ui.input.errorMessages.valueMissing'.
     */
    id: string,
    /**
     * The content of its `<source>`, written like Angular's extraction writes it, placeholders included.
     */
    source: string,
    /**
     * The content of its `<target>`, when it is translated.
     */
    target?: string
};

/**
 * The units of a translation file brought up to date with the code, and what changed on the way.
 */
export type TranslationUpdate = {
    /**
     * The units of every text of the code, sorted by their id.
     */
    units: TranslationUnit[],
    /**
     * The ids of texts that are new in the code.
     */
    addedIds: string[],
    /**
     * The ids of units whose text is no longer in the code.
     */
    removedIds: string[],
    /**
     * The ids of texts whose source changed, so their kept target needs a review.
     */
    changedIds: string[],
    /**
     * The ids of units without a target.
     */
    untranslatedIds: string[]
};

/**
 * What the extraction of Angular is used for. The declarations of `@angular/localize/tools` import `ɵParsedMessage` from
 * an index the package doesn't ship, so its own type of the messages is unresolved.
 */
type MessageExtraction = {
    /**
     * Extracts the `$localize` texts of a file.
     */
    extractMessages: (filePath: string) => ɵParsedMessage[]
};

/**
 * The file system of node, which reads typescript files as the JavaScript they are transpiled to.
 */
// the extraction of Angular parses JavaScript, like the output of a build. The tagged templates of $localize stay as
// they are with an ES2022 target, which is all the extraction looks at.
class TranspilingFileSystem extends NodeJSFileSystem {
    override readFile(filePath: AbsoluteFsPath): string {
        const content: string = super.readFile(filePath);
        return filePath.endsWith('.ts')
            ? ts.transpileModule(content, { compilerOptions: { target: ts.ScriptTarget.ES2022 } }).outputText
            : content;
    }
}

/**
 * Keeps the German translation every library ships of its texts in sync with the `$localize` texts of its code.
 */
export abstract class TranslationUtilities {
    /**
     * Gets the path of the translation file of a library.
     * @param libraryPath - The directory of the library.
     * @returns The path of its `locale/messages.de.xlf`.
     */
    static getTranslationFilePath(libraryPath: string): string {
        return path.join(libraryPath, TRANSLATION_FILE);
    }

    /**
     * Finds the directories of the libraries that get published.
     * @param projectsPath - The directory of the projects.
     * @returns The directory of each published library.
     */
    static findLibraries(projectsPath: string): string[] {
        return BumpVersionUtilities.findPublishedManifests(projectsPath).map(manifestPath => path.dirname(manifestPath));
    }

    /**
     * Extracts the `$localize` texts of the code of a library with the extraction of Angular, the one an app's
     * `ng extract-i18n` uses. Tests, stories and the storybook are left out, since they are not published.
     * @param libraryPath - The directory of the library.
     * @returns Every text, once for each place it is used in.
     * @throws {Error} When one id is used for different texts.
     */
    static resolveMessages(libraryPath: string): ɵParsedMessage[] {
        const fileSystem: TranspilingFileSystem = new TranspilingFileSystem();
        const basePath: AbsoluteFsPath = fileSystem.resolve(libraryPath);
        const extractor: MessageExtraction = new MessageExtractor(
            fileSystem,
            new ConsoleLogger(LogLevel.warn),
            // the source maps would point from the transpiled code back to the same file
            { basePath, useSourceMaps: false }
        );
        const messages: ɵParsedMessage[] = TranslationUtilities.findSourceFiles(libraryPath)
            .flatMap(filePath => extractor.extractMessages(filePath));
        const diagnostics: Diagnostics = checkDuplicateMessages(fileSystem, messages, 'error', basePath);
        if (diagnostics.hasErrors) {
            throw new Error(diagnostics.formatDiagnostics(`The texts of ${libraryPath} use an id for different texts:`));
        }
        return messages;
    }

    /**
     * Resolves the units of texts, with their source written exactly like the XLIFF 1.2 of Angular's extraction.
     * @param messages - The texts, as extracted from the code.
     * @returns One unit without a target for each id.
     */
    static resolveSourceUnits(messages: ɵParsedMessage[]): TranslationUnit[] {
        // a location would only be in the way of rendering the source; the units in the file have none, since its
        // lines would change with every edit of the code
        const fileSystem: NodeJSFileSystem = new NodeJSFileSystem();
        const serializer: Xliff1TranslationSerializer = new Xliff1TranslationSerializer('en', fileSystem.pwd(), false, {}, fileSystem);
        return TranslationUtilities.parseUnits(serializer.serialize(messages.map(message => ({ ...message, location: undefined }))));
    }

    /**
     * Parses the units of an XLIFF 1.2 file, as Angular writes it and this utility keeps it.
     * @param xliff - The content of the file.
     * @returns Its units, in the order of the file.
     */
    static parseUnits(xliff: string): TranslationUnit[] {
        // a unit never contains another one, and neither does a source or a target
        return [...xliff.matchAll(/<trans-unit id="([^"]+)"[^>]*>([\s\S]*?)<\/trans-unit>/g)].map(([, id, content]) => {
            const unit: TranslationUnit = { id, source: /<source>([\s\S]*?)<\/source>/.exec(content)?.[1] ?? '' };
            const target: string | undefined = /<target[^>]*>([\s\S]*?)<\/target>/.exec(content)?.[1];
            return target == undefined ? unit : { ...unit, target };
        });
    }

    /**
     * Brings the units of a translation file up to date with the texts of the code: a new text gets a unit without a
     * target, a unit of a text that is gone is removed, and every other unit keeps its target, even when its source
     * changed.
     * @param sourceUnits - The units of the code, without targets.
     * @param fileUnits - The units of the translation file.
     * @returns The units to write and what changed.
     */
    static updateUnits(sourceUnits: TranslationUnit[], fileUnits: TranslationUnit[]): TranslationUpdate {
        const fileUnitsById: Map<string, TranslationUnit> = new Map(fileUnits.map(unit => [unit.id, unit]));
        const sourceIds: Set<string> = new Set(sourceUnits.map(unit => unit.id));
        const units: TranslationUnit[] = sourceUnits
            .map(({ id, source }) => {
                const target: string | undefined = fileUnitsById.get(id)?.target;
                return target == undefined ? { id, source } : { id, source, target };
            })
            // by code units, not localeCompare, which would sort differently on a machine with another locale
            .sort((a, b) => a.id < b.id ? -1 : 1);
        return {
            units,
            addedIds: units.filter(unit => !fileUnitsById.has(unit.id)).map(unit => unit.id),
            removedIds: fileUnits.filter(unit => !sourceIds.has(unit.id)).map(unit => unit.id),
            changedIds: units
                .filter(unit => fileUnitsById.has(unit.id) && fileUnitsById.get(unit.id)?.source !== unit.source)
                .map(unit => unit.id),
            untranslatedIds: units.filter(unit => unit.target == undefined).map(unit => unit.id)
        };
    }

    /**
     * Writes units as an XLIFF 1.2 file from English to German, in the format of Angular's extraction.
     * @param units - The units to write.
     * @returns The content of the file.
     */
    static serializeUnits(units: TranslationUnit[]): string {
        const lines: string[] = [
            '<?xml version="1.0" encoding="UTF-8" ?>',
            '<xliff version="1.2" xmlns="urn:oasis:names:tc:xliff:document:1.2">',
            '  <file source-language="en" target-language="de" datatype="plaintext" original="ng2.template">',
            '    <body>'
        ];
        for (const unit of units) {
            lines.push(
                `      <trans-unit id="${unit.id}" datatype="html">`,
                `        <source>${unit.source}</source>`
            );
            if (unit.target != undefined) {
                lines.push(`        <target state="translated">${unit.target}</target>`);
            }
            lines.push('      </trans-unit>');
        }
        lines.push('    </body>', '  </file>', '</xliff>');
        return `${lines.join('\n')}\n`;
    }

    /**
     * Finds the typescript files of a library that get published.
     * @param libraryPath - The directory of the library.
     * @returns Their paths, relative to the library.
     */
    private static findSourceFiles(libraryPath: string): string[] {
        return readdirSync(libraryPath, { recursive: true, encoding: 'utf8' })
            .filter(filePath => filePath.endsWith('.ts') && !/\.(spec|stories|d)\.ts$/.test(filePath))
            .filter(filePath => !filePath.split(path.sep).some(segment => segment === 'node_modules' || segment === '.storybook'))
            .sort();
    }
}

// only when run as a script, not when a test imports the utilities.
if (process.argv[1] != undefined && import.meta.url === pathToFileURL(process.argv[1]).href) {
    for (const libraryPath of TranslationUtilities.findLibraries(path.resolve(import.meta.dirname, '../projects'))) {
        const filePath: string = TranslationUtilities.getTranslationFilePath(libraryPath);
        const sourceUnits: TranslationUnit[] = TranslationUtilities.resolveSourceUnits(TranslationUtilities.resolveMessages(libraryPath));
        const fileUnits: TranslationUnit[] = existsSync(filePath) ? TranslationUtilities.parseUnits(readFileSync(filePath, 'utf8')) : [];
        if (!sourceUnits.length && !fileUnits.length) {
            continue;
        }
        const update: TranslationUpdate = TranslationUtilities.updateUnits(sourceUnits, fileUnits);
        mkdirSync(path.dirname(filePath), { recursive: true });
        writeFileSync(filePath, TranslationUtilities.serializeUnits(update.units));
        const library: string = path.basename(libraryPath);
        const { units, addedIds, removedIds } = update;
        process.stdout.write(`${library}: ${units.length} texts, ${addedIds.length} added, ${removedIds.length} removed\n`);
        for (const id of update.untranslatedIds) {
            process.stdout.write(`  translate ${id}\n`);
        }
        for (const id of update.changedIds) {
            process.stdout.write(`  review ${id}: its source changed\n`);
        }
    }
}