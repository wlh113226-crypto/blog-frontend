import { useEffect, useMemo, useState } from 'react'
import { LexicalComposer } from '@lexical/react/LexicalComposer'
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext'
import { RichTextPlugin } from '@lexical/react/LexicalRichTextPlugin'
import { ContentEditable } from '@lexical/react/LexicalContentEditable'
import { LexicalErrorBoundary } from '@lexical/react/LexicalErrorBoundary'
import { HistoryPlugin } from '@lexical/react/LexicalHistoryPlugin'
import { ListPlugin } from '@lexical/react/LexicalListPlugin'
import { CheckListPlugin } from '@lexical/react/LexicalCheckListPlugin'
import { LinkPlugin } from '@lexical/react/LexicalLinkPlugin'
import { TablePlugin } from '@lexical/react/LexicalTablePlugin'
import { HorizontalRulePlugin } from '@lexical/react/LexicalHorizontalRulePlugin'
import { HorizontalRuleNode } from '@lexical/react/LexicalHorizontalRuleNode'
import { OnChangePlugin } from '@lexical/react/LexicalOnChangePlugin'
import { HeadingNode, QuoteNode } from '@lexical/rich-text'
import { ListItemNode, ListNode } from '@lexical/list'
import { LinkNode } from '@lexical/link'
import { TableCellNode, TableNode, TableRowNode } from '@lexical/table'
import { $getNodeByKey, $getRoot, $getState, TextNode } from 'lexical'
import { COLOURS } from '../colours.js'
import { loadable, toPayload } from './convert.js'
import { RelationshipPassthrough, UploadPassthrough, colourState } from './nodes.jsx'
import Toolbar from './Toolbar.jsx'

const theme = {
  paragraph: 'ed-p',
  quote: 'ed-quote',
  heading: { h1: 'ed-h1', h2: 'ed-h2', h3: 'ed-h3', h4: 'ed-h4' },
  list: {
    ul: 'ed-ul',
    ol: 'ed-ol',
    listitem: 'ed-li',
    listitemChecked: 'ed-li ed-checked',
    listitemUnchecked: 'ed-li ed-unchecked',
    nested: { listitem: 'ed-nested' },
  },
  link: 'ed-link',
  text: {
    bold: 'ed-bold',
    italic: 'ed-italic',
    underline: 'ed-underline',
    strikethrough: 'ed-strike',
    underlineStrikethrough: 'ed-underline-strike',
    subscript: 'ed-sub',
    superscript: 'ed-sup',
    code: 'ed-code',
  },
  table: 'ed-table',
  tableCell: 'ed-cell',
  tableCellHeader: 'ed-cell-header',
  hr: 'ed-hr',
}

const NODES = [
  HeadingNode,
  QuoteNode,
  ListNode,
  ListItemNode,
  LinkNode,
  TableNode,
  TableRowNode,
  TableCellNode,
  HorizontalRuleNode,
  UploadPassthrough,
  RelationshipPassthrough,
]

/** Shows colours and highlights inside the editor while writing. */
function ColourPlugin() {
  const [editor] = useLexicalComposerContext()
  useEffect(
    () =>
      editor.registerMutationListener(TextNode, (mutated) => {
        editor.getEditorState().read(() => {
          for (const [key, mutation] of mutated) {
            if (mutation === 'destroyed') continue
            const dom = editor.getElementByKey(key)
            const node = $getNodeByKey(key)
            if (!dom || !node) continue
            const value = $getState(node, colourState)
            const css = value ? COLOURS[value]?.css : null
            dom.style.color = css?.color || ''
            dom.style.backgroundColor = css?.backgroundColor || ''
          }
        })
      }),
    [editor],
  )
  return null
}

function WordCount() {
  const [editor] = useLexicalComposerContext()
  const [words, setWords] = useState(0)
  useEffect(() => {
    const count = () =>
      editor.getEditorState().read(() => setWords($getRoot().getTextContent().split(/\s+/).filter(Boolean).length))
    count()
    return editor.registerUpdateListener(count)
  }, [editor])
  return <div className="ed-footer">Word count: {words}</div>
}

/**
 * The same writing tools as the admin panel's editor.
 * `initialValue` is the post's saved content (or null for a new post).
 * `onChange` receives content in the format the backend stores.
 */
export default function PostEditor({ initialValue, onChange }) {
  const initialConfig = useMemo(() => {
    const doc = loadable(initialValue)
    return {
      namespace: 'post',
      theme,
      nodes: NODES,
      onError: (error) => {
        throw error
      },
      ...(doc ? { editorState: JSON.stringify(doc) } : {}),
    }
    // The editor is created once; later changes to initialValue are ignored on purpose
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return (
    <div className="editor">
      <LexicalComposer initialConfig={initialConfig}>
        <Toolbar />
        <div className="ed-body">
          <RichTextPlugin
            contentEditable={<ContentEditable className="ed-content" aria-label="Post content" />}
            placeholder={<div className="ed-placeholder">Start writing…</div>}
            ErrorBoundary={LexicalErrorBoundary}
          />
        </div>
        <WordCount />
        <HistoryPlugin />
        <ListPlugin />
        <CheckListPlugin />
        <LinkPlugin />
        <TablePlugin />
        <HorizontalRulePlugin />
        <ColourPlugin />
        <OnChangePlugin ignoreSelectionChange onChange={(state) => onChange(toPayload(state.toJSON()))} />
      </LexicalComposer>
    </div>
  )
}
