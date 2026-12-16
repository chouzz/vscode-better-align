export interface ContentChangeLike {
    readonly text: string;
}

export interface DocumentChangeEventLike {
    readonly isUndoOrRedo: boolean;
    readonly isActiveDocument: boolean;
    readonly contentChanges: readonly ContentChangeLike[];
}

const ENTER_TYPING_RE = /^\r?\n[ \t]*$/;

/**
 * Determine whether a document change event should trigger automatic alignment
 * when `betterAlign.alignAfterTypeEnter` is enabled.
 *
 * Ignores undo/redo edits, non-active documents, re-entrant alignment edits,
 * and multi-line pastes or non-newline edits.
 */
export function shouldTriggerAlignAfterEnter(
    enabled: boolean,
    isAligning: boolean,
    event: DocumentChangeEventLike,
): boolean {
    if (!enabled || isAligning || event.isUndoOrRedo || !event.isActiveDocument) {
        return false;
    }

    if (event.contentChanges.length === 0) {
        return false;
    }

    return event.contentChanges.every((change) => ENTER_TYPING_RE.test(change.text));
}
