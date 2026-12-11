import { cpp } from '@codemirror/lang-cpp';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { Compartment, EditorState, StateEffect, StateField } from '@codemirror/state';
import { Decoration, type DecorationSet, EditorView, lineNumbers } from '@codemirror/view';
import { defaultKeymap, history, historyKeymap, indentWithTab } from '@codemirror/commands';
import { keymap } from '@codemirror/view';
import { tags } from '@lezer/highlight';
import { AlertCircle } from 'lucide-react';
import { useEffect, useRef } from 'react';
import type { TraceError } from '../../shared/types.js';

interface CodeEditorProps {
  code: string;
  onChange: (code: string) => void;
  activeLine: number | null;
  errorLine?: number | null;
  error?: TraceError;
  isStale: boolean;
  onRunShortcut: () => void;
}

const setActiveLineEffect = StateEffect.define<number | null>();
const setErrorLineEffect = StateEffect.define<number | null>();

const activeLineDeco = Decoration.line({ class: 'cm-sc-active-line' });
const errorLineDeco = Decoration.line({ class: 'cm-sc-error-line' });

const highlightField = StateField.define<{
  active: number | null;
  error: number | null;
  decos: DecorationSet;
}>({
  create() {
    return { active: null, error: null, decos: Decoration.none };
  },
  update(value, tr) {
    let { active, error } = value;
    let changed = tr.docChanged;
    for (const e of tr.effects) {
      if (e.is(setActiveLineEffect)) {
        active = e.value;
        changed = true;
      } else if (e.is(setErrorLineEffect)) {
        error = e.value;
        changed = true;
      }
    }
    if (!changed) return value;

    const builder: Array<{ from: number; deco: Decoration }> = [];
    const lineCount = tr.state.doc.lines;
    if (active !== null && active >= 1 && active <= lineCount) {
      builder.push({ from: tr.state.doc.line(active).from, deco: activeLineDeco });
    }
    if (error !== null && error >= 1 && error <= lineCount && error !== active) {
      builder.push({ from: tr.state.doc.line(error).from, deco: errorLineDeco });
    }
    builder.sort((a, b) => a.from - b.from);
    return {
      active,
      error,
      decos: Decoration.set(builder.map((b) => b.deco.range(b.from))),
    };
  },
  provide: (f) => EditorView.decorations.from(f, (v) => v.decos),
});

const obsidianHighlightStyle = HighlightStyle.define([
  { tag: tags.controlKeyword, color: '#A5B4FC', fontWeight: '500' },
  {
    tag: [
      tags.keyword,
      tags.definitionKeyword,
      tags.modifier,
      tags.typeName,
      tags.standard(tags.typeName),
      tags.className,
    ],
    color: '#94A3B8',
    fontWeight: '500',
  },
  { tag: [tags.number, tags.bool], color: 'rgba(253, 230, 138, 0.85)' },
  { tag: [tags.string, tags.character], color: '#A3B8A8' },
  { tag: tags.comment, color: '#52525B', fontStyle: 'italic' },
  {
    tag: [tags.function(tags.variableName), tags.variableName, tags.propertyName],
    color: '#F4F4F5',
  },
  { tag: tags.operator, color: '#71717A' },
  {
    tag: [tags.brace, tags.paren, tags.squareBracket, tags.punctuation, tags.separator],
    color: '#52525B',
  },
  { tag: tags.meta, color: '#94A3B8' },
]);

const obsidianTheme = EditorView.theme(
  {
    '&': {
      height: '100%',
      backgroundColor: '#000000',
      color: '#E4E4E7',
      fontSize: '13px',
      fontFamily: "'JetBrains Mono', ui-monospace, SFMono-Regular, monospace",
    },
    '.cm-scroller': {
      overflow: 'auto',
      lineHeight: '1.68',
      paddingTop: '12px',
      paddingBottom: '88px',
    },
    '.cm-content': {
      caretColor: '#FFFFFF',
    },
    '.cm-cursor, .cm-dropCursor': {
      borderLeftColor: '#FFFFFF',
    },
    '.cm-gutters': {
      backgroundColor: '#000000',
      color: '#52525B',
      borderRight: '1px solid rgba(255, 255, 255, 0.05)',
      paddingRight: '10px',
      paddingLeft: '8px',
      userSelect: 'none',
      fontVariantNumeric: 'tabular-nums',
    },
    '.cm-lineNumbers .cm-gutterElement': {
      minWidth: '28px',
      fontSize: '11.5px',
    },
    '.cm-line': {
      paddingLeft: '14px',
      paddingRight: '16px',
      borderLeft: '2px solid transparent',
    },
    '.cm-sc-active-line': {
      backgroundColor: '#141416',
      borderLeft: '2px solid #FFFFFF',
    },
    '.cm-sc-error-line': {
      backgroundColor: 'rgba(239, 68, 68, 0.12)',
      borderLeft: '2px solid #EF4444',
    },
    '&.cm-focused': {
      outline: 'none',
    },
    '.cm-selectionBackground, ::selection': {
      backgroundColor: 'rgba(255, 255, 255, 0.14) !important',
    },
  },
  { dark: true }
);

export function CodeEditor({
  code,
  onChange,
  activeLine,
  errorLine,
  error,
  isStale,
  onRunShortcut,
}: CodeEditorProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const onRunRef = useRef(onRunShortcut);
  onChangeRef.current = onChange;
  onRunRef.current = onRunShortcut;

  const isExternalUpdate = useRef(false);
  const readOnlyComp = useRef(new Compartment());

  useEffect(() => {
    if (!hostRef.current) return;

    const state = EditorState.create({
      doc: code,
      extensions: [
        lineNumbers(),
        history(),
        cpp(),
        syntaxHighlighting(obsidianHighlightStyle),
        obsidianTheme,
        highlightField,
        readOnlyComp.current.of([]),
        keymap.of([
          {
            key: 'Mod-Enter',
            run: () => {
              onRunRef.current();
              return true;
            },
          },
          indentWithTab,
          ...defaultKeymap,
          ...historyKeymap,
        ]),
        EditorView.updateListener.of((update) => {
          if (update.docChanged && !isExternalUpdate.current) {
            onChangeRef.current(update.state.doc.toString());
          }
        }),
      ],
    });

    const view = new EditorView({ state, parent: hostRef.current });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, []);

  // Sync external code changes (e.g. switching presets)
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== code) {
      isExternalUpdate.current = true;
      view.dispatch({
        changes: { from: 0, to: current.length, insert: code },
      });
      isExternalUpdate.current = false;
    }
  }, [code]);

  // Sync active line & scroll smoothly into view if needed
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const effects: StateEffect<number | null>[] = [
      setActiveLineEffect.of(activeLine),
      setErrorLineEffect.of(errorLine ?? null),
    ];
    if (activeLine !== null && activeLine >= 1 && activeLine <= view.state.doc.lines) {
      const linePos = view.state.doc.line(activeLine).from;
      view.dispatch({
        effects,
        selection: undefined,
      });
      // Scroll gently if active line is outside viewport
      const coords = view.coordsAtPos(linePos);
      const rect = view.scrollDOM.getBoundingClientRect();
      if (coords && (coords.top < rect.top + 30 || coords.bottom > rect.bottom - 90)) {
        view.dispatch({
          effects: EditorView.scrollIntoView(linePos, { y: 'center' }),
        });
      }
    } else {
      view.dispatch({ effects });
    }
  }, [activeLine, errorLine]);

  return (
    <div className="h-full flex flex-col bg-black overflow-hidden">
      {/* Subtle panel header */}
      <div className="h-9 shrink-0 px-4 border-b border-white/[0.07] flex items-center justify-between bg-black">
        <div className="flex items-center gap-2">
          <span className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#71717A]">
            C++ Source
          </span>
          {activeLine !== null && (
            <span className="tabular-mono text-[11px] font-medium text-white bg-[#141416] border border-white/[0.1] px-1.5 py-0.5 rounded">
              Ln {activeLine}
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {isStale && (
            <span className="text-[11px] font-medium text-[#A1A1AA] bg-[#141416] border border-white/[0.08] px-2 py-0.5 rounded">
              Edited · Press Run
            </span>
          )}
        </div>
      </div>

      {/* Inline error banner if compile/input/runtime error */}
      {error && (
        <div className="shrink-0 bg-[#180D0E] border-b border-red-500/25 px-4 py-2.5 flex items-start gap-2.5 text-[12px] text-red-200">
          <AlertCircle className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
          <div className="min-w-0 flex-1">
            <div className="font-semibold uppercase text-[10.5px] tracking-wider text-red-400">
              {error.stage === 'input' ? 'Invalid Test Input' : `${error.stage} error`}
              {error.line ? ` · Line ${error.line}` : ''}
            </div>
            <pre className="tabular-mono text-[11.5px] whitespace-pre-wrap break-words mt-0.5 leading-snug max-h-24 overflow-y-auto text-red-100/90">
              {error.message}
            </pre>
          </div>
        </div>
      )}

      {/* CodeMirror surface */}
      <div ref={hostRef} className="flex-1 min-h-0 overflow-hidden" />
    </div>
  );
}
