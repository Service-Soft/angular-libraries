import { Marked, Token, Tokens } from 'marked';

// the characters that end an attribute or start an element in html.
const HTML_ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' };

// the tokens that start a block, whose text a space keeps apart from the one before.
const BLOCK_TYPES: Set<string> = new Set(['blockquote', 'code', 'heading', 'list_item', 'paragraph', 'space']);

// the tokens whose text is text the reader sees, rather than markup like a tag of html.
const TEXT_TYPES: Set<string> = new Set(['code', 'codespan', 'escape', 'image', 'text']);

/**
 * Turns markdown into html with marked, as ui-markdown shows it.
 */
export abstract class MarkdownUtilities {
    private static marked: Marked | undefined;

    /**
     * Renders markdown as html. Html inside of the markdown shows as the text it is, and every link opens in a new tab
     * without access to the page that opened it. The html still needs sanitizing, like links to `javascript:`, which
     * ui-markdown leaves to the sanitizer of Angular.
     * @param markdown - The markdown, like a comment a user wrote.
     * @param breaks - Whether a single line break is one in the html as well, like in a comment, rather than only an
     * empty line starting a new paragraph.
     * @returns The html.
     */
    static render(markdown: string, breaks: boolean): string {
        return this.getMarked().parse(markdown, { async: false, breaks });
    }

    /**
     * Resolves the text of markdown without its formatting, like for a teaser that shows the start of a description in
     * a line or two: the text of every block, apart by a space, a link as its text and an image as its alternative
     * text. Html inside of the markdown is left out.
     * @param markdown - The markdown, like the description of a project.
     * @returns The text, on one line.
     */
    static resolvePlainText(markdown: string): string {
        const parts: string[] = [];
        const marked: Marked = this.getMarked();
        marked.walkTokens(marked.lexer(markdown), token => {
            parts.push(this.getText(token));
        });
        return parts.join('').replaceAll(/\s+/g, ' ').trim();
    }

    // created once the first markdown is needed, not when the entry point is imported.
    private static getMarked(): Marked {
        this.marked ??= new Marked({
            gfm: true,
            renderer: {
                // markdown allows html, which a user's text must never bring into the page
                html: ({ text }) => this.escape(text),
                link: function({ href, title, tokens }: Tokens.Link): string {
                    const text: string = this.parser.parseInline(tokens);
                    const url: string | undefined = MarkdownUtilities.findUrl(href);
                    if (url == undefined) {
                        return text;
                    }
                    const titleAttribute: string = title ? ` title="${MarkdownUtilities.escape(title)}"` : '';
                    const hrefAttribute: string = ` href="${MarkdownUtilities.escape(url)}"`;
                    return `<a${hrefAttribute}${titleAttribute} target="_blank" rel="noopener noreferrer">${text}</a>`;
                }
            }
        });
        return this.marked;
    }

    // walkTokens visits a token before the tokens inside of it, which hold its text where it has any: a link, a
    // paragraph, an image in newer versions of marked. A line break inside of a paragraph is a space as well.
    private static getText(token: Token): string {
        const separator: string = BLOCK_TYPES.has(token.type) || token.type === 'br' ? ' ' : '';
        const hasChildren: boolean = 'tokens' in token && Array.isArray(token.tokens) && token.tokens.length > 0;
        const text: unknown = 'text' in token ? token.text : undefined;
        return hasChildren || !TEXT_TYPES.has(token.type) || typeof text !== 'string' ? separator : separator + text;
    }

    private static escape(text: string): string {
        return text.replaceAll(/["&'<>]/g, character => HTML_ESCAPES[character] ?? character);
    }

    // like marked does it: a url that can't be encoded is no link, and shows as its text.
    private static findUrl(href: string): string | undefined {
        try {
            return encodeURI(href).replaceAll('%25', '%');
        }
        catch {
            return undefined;
        }
    }
}