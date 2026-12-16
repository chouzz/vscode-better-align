import * as vscode from 'vscode';
import { computeCommentsOnlyReplacements, computeCustomAlignReplacements } from './core/customAlign';
import { CoreFormatter } from './core/formatter';
import {
    ConfigProvider,
    LanguageSyntaxConfig,
    LineInfo,
    LineRange,
    LineReplacement,
    SelectionLike,
    TextDocumentLike,
} from './core/types';

export type { LineInfo, LineRange };

function toDocumentLike(doc: vscode.TextDocument): TextDocumentLike {
    return {
        languageId: doc.languageId,
        lineCount: doc.lineCount,
        eol: doc.eol === vscode.EndOfLine.LF ? '\n' : '\r\n',
        lineAt(line: number) {
            return doc.lineAt(line);
        },
    };
}

function toSelectionsLike(selections: readonly vscode.Selection[]): SelectionLike[] {
    return selections.map((sel) => ({
        isSingleLine: sel.isSingleLine,
        activeLine: sel.active.line,
        startLine: sel.start.line,
        endLine: sel.end.line,
    }));
}

export class Formatter {
    private readonly _core = new CoreFormatter();
    protected editor: vscode.TextEditor;

    public process(editor: vscode.TextEditor): Thenable<boolean> {
        this.editor = editor;

        const ranges = this.getLineRanges(editor);

        const formatted: string[][] = [];
        for (const range of ranges) {
            formatted.push(this.format(range));
        }

        const edits: Array<{ location: vscode.Range; replaced: string }> = [];
        for (let i = 0; i < ranges.length; ++i) {
            const infos = ranges[i].infos;
            if (!infos.length || !formatted[i].length) {
                continue;
            }
            const lastline = infos[infos.length - 1].line;
            const location = new vscode.Range(
                infos[0].line.lineNumber,
                0,
                lastline.lineNumber,
                lastline.text.length,
            );
            const eol = editor.document.eol === vscode.EndOfLine.LF ? '\n' : '\r\n';
            const replaced = formatted[i].join(eol);
            if (editor.document.getText(location) === replaced) {
                continue;
            }
            edits.push({ location, replaced });
        }

        if (edits.length === 0) {
            return Promise.resolve(false);
        }

        return editor.edit((editBuilder) => {
            for (const edit of edits) {
                editBuilder.replace(edit.location, edit.replaced);
            }
        });
    }

    public processByPattern(editor: vscode.TextEditor, pattern: string): Thenable<boolean> {
        this.editor = editor;
        const replacements = computeCustomAlignReplacements(
            toDocumentLike(editor.document),
            toSelectionsLike(editor.selections),
            pattern,
        );
        return this._applyReplacements(editor, replacements);
    }

    public processCommentsOnly(editor: vscode.TextEditor): Thenable<boolean> {
        this.editor = editor;
        const replacements = computeCommentsOnlyReplacements(
            toDocumentLike(editor.document),
            toSelectionsLike(editor.selections),
            this.getConfig(),
        );
        return this._applyReplacements(editor, replacements);
    }

    private _applyReplacements(editor: vscode.TextEditor, replacements: LineReplacement[]): Thenable<boolean> {
        const edits: Array<{ location: vscode.Range; replaced: string }> = [];
        for (const rep of replacements) {
            const location = new vscode.Range(rep.startLine, 0, rep.endLine, rep.endChar);
            if (editor.document.getText(location) === rep.text) {
                continue;
            }
            edits.push({ location, replaced: rep.text });
        }
        if (edits.length === 0) {
            return Promise.resolve(false);
        }
        return editor.edit((editBuilder) => {
            for (const edit of edits) {
                editBuilder.replace(edit.location, edit.replaced);
            }
        });
    }

    protected getLineRanges(editor: vscode.TextEditor): LineRange[] {
        this.editor = editor;
        return this._core.getLineRanges(
            toDocumentLike(editor.document),
            toSelectionsLike(editor.selections),
            this.getConfig(),
        );
    }

    protected getConfig(): ConfigProvider {
        const defaultConfig = vscode.workspace.getConfiguration('betterAlign');
        let langConfig: Record<string, any> | null = null;
        const editorTabSize =
            typeof this.editor?.options?.tabSize === 'number' && this.editor.options.tabSize > 0
                ? this.editor.options.tabSize
                : 4;

        try {
            langConfig = vscode.workspace.getConfiguration().get(`[${this.editor.document.languageId}]`) as any;
        } catch {
            langConfig = null;
        }

        const resolveRulerColumn = (): number => {
            try {
                const rulers = vscode.workspace.getConfiguration('editor').get<Array<number | { column: number }>>('rulers', []);
                if (Array.isArray(rulers) && rulers.length > 0) {
                    const first = rulers[0];
                    if (typeof first === 'number' && first > 0) {
                        return first;
                    }
                    if (first && typeof first === 'object' && typeof first.column === 'number' && first.column > 0) {
                        return first.column;
                    }
                }
            } catch {
                // ignore
            }
            return 0;
        };

        return {
            get<T>(key: string, defaultValue?: T): T {
                if (key === 'tabSize') {
                    return editorTabSize as unknown as T;
                }
                let value: any;
                if (langConfig && Object.prototype.hasOwnProperty.call(langConfig, 'betterAlign.' + key)) {
                    value = langConfig['betterAlign.' + key];
                } else {
                    value = defaultConfig.get(key, defaultValue);
                }

                if (key === 'commentColumn' && (!value || value <= 0)) {
                    const useRuler =
                        langConfig && Object.prototype.hasOwnProperty.call(langConfig, 'betterAlign.alignCommentToRuler')
                            ? Boolean(langConfig['betterAlign.alignCommentToRuler'])
                            : Boolean(defaultConfig.get('alignCommentToRuler', false));
                    if (useRuler) {
                        return resolveRulerColumn() as unknown as T;
                    }
                }

                return value as T;
            },
        };
    }

    protected getLanguageConfig(): LanguageSyntaxConfig {
        return this._core.getLanguageConfig(this.editor.document.languageId, this.getConfig());
    }

    protected format(range: LineRange): string[] {
        return this._core.format(range, this.getConfig());
    }
}
