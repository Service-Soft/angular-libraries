import { Marked, Tokens } from 'marked';

// the characters that end an attribute or start an element in html.
const HTML_ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', '\'': '&#39;' };

/**
 * Turns markdown into html with marked, as ui-markdown shows it.
 */
export abstract class MarkdownUtilities {
    // created once the first markdown is rendered, not when the entry point is imported.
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
        return this.marked.parse(markdown, { async: false, breaks });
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