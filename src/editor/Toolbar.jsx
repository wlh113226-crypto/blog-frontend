import { useCallback, useEffect, useState } from 'react'
import { useLexicalComposerContext } from '@lexical/react/LexicalComposerContext'
import { INSERT_HORIZONTAL_RULE_COMMAND } from '@lexical/react/LexicalHorizontalRuleNode'
import { $createHeadingNode, $createQuoteNode, $isHeadingNode } from '@lexical/rich-text'
import {
  INSERT_CHECK_LIST_COMMAND,
  INSERT_ORDERED_LIST_COMMAND,
  INSERT_UNORDERED_LIST_COMMAND,
  ListNode,
  REMOVE_LIST_COMMAND,
} from '@lexical/list'
import { $isLinkNode, TOGGLE_LINK_COMMAND } from '@lexical/link'
import {
  $deleteTableColumnAtSelection,
  $deleteTableRowAtSelection,
  $getTableNodeFromLexicalNodeOrThrow,
  $insertTableColumnAtSelection,
  $insertTableRowAtSelection,
  $isTableCellNode,
  INSERT_TABLE_COMMAND,
} from '@lexical/table'
import { $forEachSelectedTextNode, $setBlocksType } from '@lexical/selection'
import { $findMatchingParent, $getNearestNodeOfType, mergeRegister } from '@lexical/utils'
import {
  $createParagraphNode,
  $getSelection,
  $isRangeSelection,
  $isRootOrShadowRoot,
  $setState,
  CAN_REDO_COMMAND,
  CAN_UNDO_COMMAND,
  COMMAND_PRIORITY_LOW,
  FORMAT_ELEMENT_COMMAND,
  FORMAT_TEXT_COMMAND,
  INDENT_CONTENT_COMMAND,
  OUTDENT_CONTENT_COMMAND,
  REDO_COMMAND,
  UNDO_COMMAND,
} from 'lexical'
import { COLOURS } from '../colours.js'
import { colourState } from './nodes.jsx'

const BLOCKS = [
  ['paragraph', 'Normal text'],
  ['h1', 'Heading 1'],
  ['h2', 'Heading 2'],
  ['h3', 'Heading 3'],
  ['h4', 'Heading 4'],
  ['number', 'Numbered list'],
  ['bullet', 'Bullet list'],
  ['check', 'Check list'],
  ['quote', 'Quote'],
]

const FORMATS = [
  ['bold', 'B', 'Bold', 'tb-bold'],
  ['italic', 'I', 'Italic', 'tb-italic'],
  ['underline', 'U', 'Underline', 'tb-underline'],
  ['strikethrough', 'S', 'Strikethrough', 'tb-strike'],
  ['subscript', 'x₂', 'Subscript', ''],
  ['superscript', 'x²', 'Superscript', ''],
  ['code', '</>', 'Inline code', 'tb-code'],
]

const INITIAL = { formats: {}, block: 'paragraph', align: 'left', inTable: false, linkUrl: null }

export default function Toolbar() {
  const [editor] = useLexicalComposerContext()
  const [state, setState] = useState(INITIAL)
  const [canUndo, setCanUndo] = useState(false)
  const [canRedo, setCanRedo] = useState(false)
  const [linkOpen, setLinkOpen] = useState(false)
  const [linkUrl, setLinkUrl] = useState('')

  const readSelection = useCallback(() => {
    const selection = $getSelection()
    if (!$isRangeSelection(selection)) return
    const anchor = selection.anchor.getNode()
    const element =
      anchor.getKey() === 'root'
        ? anchor
        : ($findMatchingParent(anchor, (e) => {
            const parent = e.getParent()
            return parent !== null && $isRootOrShadowRoot(parent)
          }) ?? anchor.getTopLevelElementOrThrow())

    const list = $getNearestNodeOfType(anchor, ListNode)
    let block = element.getType()
    if (list) block = list.getListType()
    else if ($isHeadingNode(element)) block = element.getTag()

    const linkNode = $isLinkNode(anchor.getParent()) ? anchor.getParent() : $isLinkNode(anchor) ? anchor : null
    const formats = {}
    for (const [name] of FORMATS) formats[name] = selection.hasFormat(name)

    setState({
      formats,
      block,
      align: element.getFormatType?.() || 'left',
      inTable: Boolean($findMatchingParent(anchor, $isTableCellNode)),
      linkUrl: linkNode ? linkNode.getURL() : null,
    })
  }, [])

  useEffect(
    () =>
      mergeRegister(
        editor.registerUpdateListener(({ editorState }) => editorState.read(readSelection)),
        editor.registerCommand(CAN_UNDO_COMMAND, (v) => (setCanUndo(v), false), COMMAND_PRIORITY_LOW),
        editor.registerCommand(CAN_REDO_COMMAND, (v) => (setCanRedo(v), false), COMMAND_PRIORITY_LOW),
      ),
    [editor, readSelection],
  )

  // Buttons must not steal focus from the writing area
  const keepFocus = (e) => e.preventDefault()
  const run = (command, payload) => editor.dispatchCommand(command, payload)

  const setBlock = (value) => {
    if (!value) return
    const inList = ['number', 'bullet', 'check'].includes(state.block)
    if (value === 'number' || value === 'bullet' || value === 'check') {
      if (state.block === value) return run(REMOVE_LIST_COMMAND)
      return run(
        value === 'number'
          ? INSERT_ORDERED_LIST_COMMAND
          : value === 'bullet'
            ? INSERT_UNORDERED_LIST_COMMAND
            : INSERT_CHECK_LIST_COMMAND,
      )
    }
    if (inList) run(REMOVE_LIST_COMMAND)
    editor.update(() => {
      const selection = $getSelection()
      if (!$isRangeSelection(selection)) return
      $setBlocksType(selection, () =>
        value === 'paragraph'
          ? $createParagraphNode()
          : value === 'quote'
            ? $createQuoteNode()
            : $createHeadingNode(value),
      )
    })
  }

  const setColour = (value) => {
    if (value === '') return
    editor.update(() => {
      $forEachSelectedTextNode((node) => $setState(node, colourState, value === 'none' ? undefined : value))
    })
  }

  const insert = (value) => {
    if (value === 'table') run(INSERT_TABLE_COMMAND, { rows: '3', columns: '3', includeHeaders: true })
    if (value === 'rule') run(INSERT_HORIZONTAL_RULE_COMMAND)
  }

  const table = (action) =>
    editor.update(() => {
      const selection = $getSelection()
      if (!$isRangeSelection(selection)) return
      if (action === 'row') $insertTableRowAtSelection(true)
      if (action === 'col') $insertTableColumnAtSelection(true)
      if (action === 'delrow') $deleteTableRowAtSelection()
      if (action === 'delcol') $deleteTableColumnAtSelection()
      if (action === 'deltable') $getTableNodeFromLexicalNodeOrThrow(selection.anchor.getNode()).remove()
    })

  const openLink = () => {
    setLinkUrl(state.linkUrl || 'https://')
    setLinkOpen((open) => !open)
  }
  const applyLink = (e) => {
    e.preventDefault()
    const url = linkUrl.trim()
    if (url && url !== 'https://') run(TOGGLE_LINK_COMMAND, { url, target: '_blank', rel: 'noopener noreferrer' })
    setLinkOpen(false)
    editor.focus()
  }
  const removeLink = () => {
    run(TOGGLE_LINK_COMMAND, null)
    setLinkOpen(false)
    editor.focus()
  }

  const menu = (label, onPick, children, value = '') => (
    <select
      className="tb-menu"
      aria-label={label}
      value={value}
      onChange={(e) => {
        onPick(e.target.value)
        editor.focus()
      }}
    >
      {children}
    </select>
  )

  return (
    <div className="toolbar" role="toolbar" aria-label="Text formatting">
      <div className="toolbar-row">
        <button type="button" className="tb-btn" onMouseDown={keepFocus} onClick={() => run(UNDO_COMMAND)} disabled={!canUndo} title="Undo" aria-label="Undo">
          ↶
        </button>
        <button type="button" className="tb-btn" onMouseDown={keepFocus} onClick={() => run(REDO_COMMAND)} disabled={!canRedo} title="Redo" aria-label="Redo">
          ↷
        </button>
        <span className="tb-sep" />

        {menu(
          'Text style',
          setBlock,
          BLOCKS.map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          )),
          BLOCKS.some(([v]) => v === state.block) ? state.block : 'paragraph',
        )}

        {menu(
          'Text colour',
          setColour,
          <>
            <option value="">Colour</option>
            <option value="none">No colour</option>
            {Object.entries(COLOURS).map(([key, { label }]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </>,
        )}
        <span className="tb-sep" />

        {FORMATS.map(([name, glyph, label, cls]) => (
          <button
            key={name}
            type="button"
            className={`tb-btn ${cls} ${state.formats[name] ? 'on' : ''}`}
            onMouseDown={keepFocus}
            onClick={() => run(FORMAT_TEXT_COMMAND, name)}
            aria-pressed={Boolean(state.formats[name])}
            title={label}
            aria-label={label}
          >
            {glyph}
          </button>
        ))}
        <button
          type="button"
          className={`tb-btn ${state.linkUrl ? 'on' : ''}`}
          onMouseDown={keepFocus}
          onClick={openLink}
          aria-pressed={Boolean(state.linkUrl)}
          title="Link"
          aria-label="Link"
        >
          Link
        </button>
        <span className="tb-sep" />

        {menu(
          'Alignment',
          (v) => v && run(FORMAT_ELEMENT_COMMAND, v),
          <>
            <option value="">Align</option>
            <option value="left">Align left</option>
            <option value="center">Align centre</option>
            <option value="right">Align right</option>
            <option value="justify">Justify</option>
          </>,
        )}
        <button type="button" className="tb-btn" onMouseDown={keepFocus} onClick={() => run(OUTDENT_CONTENT_COMMAND)} title="Outdent" aria-label="Outdent">
          ⇤
        </button>
        <button type="button" className="tb-btn" onMouseDown={keepFocus} onClick={() => run(INDENT_CONTENT_COMMAND)} title="Indent" aria-label="Indent">
          ⇥
        </button>
        <span className="tb-sep" />

        {menu(
          'Insert',
          insert,
          <>
            <option value="">Insert</option>
            <option value="table">Table</option>
            <option value="rule">Horizontal line</option>
          </>,
        )}
      </div>

      {state.inTable && (
        <div className="toolbar-row toolbar-sub" aria-label="Table tools">
          <span className="tb-label">Table</span>
          <button type="button" className="tb-btn tb-text" onMouseDown={keepFocus} onClick={() => table('row')}>
            Add row
          </button>
          <button type="button" className="tb-btn tb-text" onMouseDown={keepFocus} onClick={() => table('col')}>
            Add column
          </button>
          <button type="button" className="tb-btn tb-text" onMouseDown={keepFocus} onClick={() => table('delrow')}>
            Delete row
          </button>
          <button type="button" className="tb-btn tb-text" onMouseDown={keepFocus} onClick={() => table('delcol')}>
            Delete column
          </button>
          <button type="button" className="tb-btn tb-text" onMouseDown={keepFocus} onClick={() => table('deltable')}>
            Delete table
          </button>
        </div>
      )}

      {linkOpen && (
        <form className="toolbar-row toolbar-sub" onSubmit={applyLink}>
          <label className="tb-label" htmlFor="link-url">
            Link address
          </label>
          <input id="link-url" className="tb-input" value={linkUrl} onChange={(e) => setLinkUrl(e.target.value)} placeholder="https://example.com" autoFocus />
          <button type="submit" className="tb-btn tb-text">
            Apply
          </button>
          {state.linkUrl && (
            <button type="button" className="tb-btn tb-text" onClick={removeLink}>
              Remove link
            </button>
          )}
          <button type="button" className="tb-btn tb-text" onClick={() => setLinkOpen(false)}>
            Cancel
          </button>
          <span className="tb-hint">Select some text first.</span>
        </form>
      )}
    </div>
  )
}
