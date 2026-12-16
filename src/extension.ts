'use strict';
import * as vscode from 'vscode';
import { shouldTriggerAlignAfterEnter } from './core/enterTrigger';
import { Formatter } from './formatter';

// vscode.TextDocumentChangeReason was introduced in VS Code 1.56 (Undo = 1, Redo = 2).
// Keep runtime-safe check while engines.vscode supports ^1.47.0.
const REASON_UNDO = 1;
const REASON_REDO = 2;

export function activate(context: vscode.ExtensionContext) {
    const formatter = new Formatter();
    let alignAfterEnter = Boolean(
        vscode.workspace.getConfiguration('betterAlign').get<boolean>('alignAfterTypeEnter'),
    );
    let isAligning = false;
    let lastPattern = '';

    const runWithGuard = async (task: () => Thenable<boolean>): Promise<void> => {
        if (isAligning) {
            return;
        }
        isAligning = true;
        try {
            await task();
        } finally {
            isAligning = false;
        }
    };

    context.subscriptions.push(
        vscode.commands.registerTextEditorCommand('vscode-better-align.align', (editor) => {
            void runWithGuard(() => formatter.process(editor));
        }),
        vscode.commands.registerTextEditorCommand('vscode-better-align.alignBy', async (editor) => {
            const pattern = await vscode.window.showInputBox({
                prompt: 'Enter a character, word, or /regex/ to align by (e.g. ",", "->", "#", "/\\s+(?=\\w+=)/")',
                value: lastPattern,
                placeHolder: ', or -> or /regex/',
            });
            if (!pattern) {
                return;
            }
            lastPattern = pattern;
            await runWithGuard(() => formatter.processByPattern(editor, pattern));
        }),
        vscode.commands.registerTextEditorCommand('vscode-better-align.alignComments', (editor) => {
            void runWithGuard(() => formatter.processCommentsOnly(editor));
        }),
        vscode.workspace.onDidChangeTextDocument((e) => {
            const editor = vscode.window.activeTextEditor;
            const reason = (e as { reason?: number }).reason;
            const shouldAlign = shouldTriggerAlignAfterEnter(alignAfterEnter, isAligning, {
                isUndoOrRedo: reason === REASON_UNDO || reason === REASON_REDO,
                isActiveDocument: Boolean(editor && editor.document === e.document),
                contentChanges: e.contentChanges,
            });
            if (shouldAlign && editor) {
                void runWithGuard(() => formatter.process(editor));
            }
        }),
        vscode.workspace.onDidChangeConfiguration((e) => {
            if (e.affectsConfiguration('betterAlign')) {
                alignAfterEnter = Boolean(
                    vscode.workspace.getConfiguration('betterAlign').get<boolean>('alignAfterTypeEnter'),
                );
            }
        }),
    );
}

// this method is called when your extension is deactivated
export function deactivate() {}
