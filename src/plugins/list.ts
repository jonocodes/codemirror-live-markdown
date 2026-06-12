import { syntaxTree } from '@codemirror/language';
import { RangeSetBuilder } from '@codemirror/state';
import {
  Decoration,
  DecorationSet,
  EditorView,
  ViewPlugin,
  ViewUpdate,
} from '@codemirror/view';

/**
 * List Plugin
 *
 * Renders visible bullet or numeric markers for list items whose `ListMark`
 * is hidden by the live preview formatting. Adds:
 *   - `.cm-bullet-line` to lines inside a `BulletList`
 *   - `.cm-ordered-line` to lines inside an `OrderedList` (with a
 *     `data-list-number` attribute containing the marker text, e.g. `1`)
 *   - A `--list-depth` CSS variable on each list line, computed from the
 *     count of list ancestors, so the theme can offset the marker and
 *     indent the content per nesting level.
 *
 * Pair with the matching CSS in `editorTheme` (or your own theme).
 */
export const listPlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;

    constructor(view: EditorView) {
      this.decorations = this.build(view);
    }

    update(update: ViewUpdate) {
      if (update.docChanged || update.viewportChanged) {
        this.decorations = this.build(update.view);
      }
    }

    build(view: EditorView): DecorationSet {
      const builder = new RangeSetBuilder<Decoration>();
      const seen = new Set<number>();

      syntaxTree(view.state).iterate({
        enter: (node) => {
          if (node.name !== 'ListMark') return;
          const listType = node.node.parent?.parent?.name;
          if (listType !== 'BulletList' && listType !== 'OrderedList') return;

          const line = view.state.doc.lineAt(node.from);
          if (seen.has(line.from)) return;
          seen.add(line.from);

          let listAncestors = 0;
          let cur: { name: string; parent: unknown } | null =
            node.node.parent as { name: string; parent: unknown } | null;
          while (cur) {
            if (cur.name === 'BulletList' || cur.name === 'OrderedList') {
              listAncestors++;
            }
            cur = cur.parent as { name: string; parent: unknown } | null;
          }
          const depth = Math.max(0, listAncestors - 1);
          const style = `--list-depth: ${depth}`;

          if (listType === 'BulletList') {
            builder.add(
              line.from,
              line.from,
              Decoration.line({
                class: 'cm-bullet-line',
                attributes: { style },
              })
            );
          } else {
            const markText = view.state.doc
              .sliceString(node.from, node.to)
              .replace(/[.)]\s*$/, '');
            builder.add(
              line.from,
              line.from,
              Decoration.line({
                class: 'cm-ordered-line',
                attributes: { style, 'data-list-number': markText },
              })
            );
          }
        },
      });

      return builder.finish();
    }
  },
  {
    decorations: (v) => v.decorations,
  }
);
