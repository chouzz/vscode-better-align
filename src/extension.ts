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

    const runAlign = async (editor: vscode.TextEditor): Promise<void> => {
        if (isAligning) {
            return;
        }
        isAligning = true;
        try {
            await formatter.process(editor);
        } finally {
            isAligning = false;
        }
    };

    context.subscriptions.push(
        vscode.commands.registerTextEditorCommand('vscode-better-align.align', (editor) => {
            void runAlign(editor);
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
                void runAlign(editor);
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
