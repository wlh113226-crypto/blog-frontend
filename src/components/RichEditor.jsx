import { useEffect, useRef, useState } from 'react'
import { mediaUrl, uploadImage } from '../api'
import * as cmd from '../lib/editorCommands.js'
import { HIGHLIGHTS, TEXT_COLOURS, htmlToLexical, lexicalToHtml } from '../lib/lexical.js'

const COLOUR_NAMES = { red: 'Red', orange: 'Orange', green: 'Green', blue: 'Blue', purple: 'Purple', gray: 'Gray' }
const HIGHLIGHT_NAMES = { 'bg-yellow': 'Yellow', 'bg-green': 'Green', 'bg-blue': 'Blue', 'bg-pink': 'Pink' }

function AlignIcon({ kind }) {
  // Four little lines whose lengths and positions show the alignment
  const rows = { left: [14, 10, 14, 8], center: [14, 10, 14, 8], right: [14, 10, 14, 8], justify: [14, 14, 14, 14] }[kind]
  return (
    <svg width="16" height="14" viewBox="0 0 16 14" aria-hidden="true">
      {rows.map((w, i) => {
        const x = kind === 'right' ? 16 - w : kind === 'center' ? (16 - w) / 2 : 0
        return <rect key={i} x={x} y={i * 4 + 1} width={w} height="2" rx="1" fill="currentColor" />
      })}
    </svg>
  )
}

// Toolbar buttons must not take focus away from the text
function Btn({ label, title, on, onClick, children, className = '', ...rest }) {
  return (
    <button
      type="button"
      className={[on ? 'on' : '', className].join(' ').trim()}
      aria-label={label}
      aria-pressed={on === undefined ? undefined : Boolean(on)}
      title={title || label}
      onMouseDown={(e) => e.preventDefault()}
      onClick={onClick}
      {...rest}
    >
      {children ?? label}
    </button>
  )
}

/**
 * A rich text editor with a toolbar that matches the backend editor.
 * `initial` is the saved Lexical JSON (or null for a new post). `onChange` receives new Lexical JSON as you type.
 */
export default function RichEditor({ initial, onChange }) {
  const ref = useRef(null)
  const saved = useRef(null) // last selection inside the editor, restored when a toolbar button is used
  const fileRef = useRef(null)
  const [active, setActive] = useState({})
  const [empty, setEmpty] = useState(true)
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState(null)
  const [mdOpen, setMdOpen] = useState(false)
  const [mdText, setMdText] = useState('')

  const refreshEmpty = () => {
    const el = ref.current
    setEmpty(el.textContent.trim() === '' && !el.querySelector('table,hr,figure,li'))
  }

  const emit = () => {
    cmd.normalise(ref.current)
    onChange?.(htmlToLexical(ref.current))
    refreshEmpty()
  }

  // Load the saved post once
  useEffect(() => {
    ref.current.innerHTML = lexicalToHtml(initial, { imageSrc: (m) => mediaUrl(m, 'hero') || mediaUrl(m) })
    refreshEmpty()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Remember where the cursor is, and which buttons should look pressed
  useEffect(() => {
    const onSelection = () => {
      const sel = window.getSelection()
      if (!sel || sel.rangeCount === 0 || !ref.current?.contains(sel.anchorNode)) return
      saved.current = sel.getRangeAt(0).cloneRange()
      setActive(cmd.queryState(ref.current))
    }
    document.addEventListener('selectionchange', onSelection)
    return () => document.removeEventListener('selectionchange', onSelection)
  }, [])

  /** Run a command on the saved selection, then update the post. */
  const run = (fn) => {
    const el = ref.current
    el.focus()
    cmd.setup()
    if (saved.current) {
      const sel = window.getSelection()
      sel.removeAllRanges()
      sel.addRange(saved.current)
    }
    fn(el)
    emit()
    saved.current = window.getSelection().rangeCount ? window.getSelection().getRangeAt(0).cloneRange() : saved.current
    setActive(cmd.queryState(el))
  }

  const addLink = () => {
    const current = ref.current.querySelector('a') && active.link
    const url = window.prompt('Link address', current ? '' : 'https://')
    if (!url || url === 'https://') return
    const clean = /^(https?:\/\/|mailto:|\/|#)/i.test(url.trim()) ? url.trim() : `https://${url.trim()}`
    run(() => cmd.setLink(clean))
  }

  const pickImage = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    const alt = window.prompt('Describe this image for people who cannot see it (alt text)')
    if (!alt?.trim()) {
      setNote('Image not added: please describe it so everyone can read your post.')
      return
    }
    setBusy(true)
    setNote(null)
    try {
      const media = await uploadImage(file, alt.trim())
      run(() => cmd.insertImage({ id: media.id, src: mediaUrl(media, 'hero') || mediaUrl(media) || '', alt: alt.trim() }))
    } catch (err) {
      setNote(`Image not added: ${err.message}`)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="rte-box">
      <div className="rte-toolbar" role="toolbar" aria-label="Formatting">
        <div className="rte-group">
          <Btn label="Undo" title="Undo (Ctrl+Z)" onClick={() => run(() => document.execCommand('undo'))}>↶</Btn>
          <Btn label="Redo" title="Redo (Ctrl+Y)" onClick={() => run(() => document.execCommand('redo'))}>↷</Btn>
        </div>

        <div className="rte-group">
          <Btn label="Paragraph" on={active.block === 'p'} onClick={() => run((el) => /^(h[1-6]|blockquote)$/.test(active.block) && cmd.setBlock(el, active.block))}>¶</Btn>
          {['h2', 'h3', 'h4'].map((h) => (
            <Btn key={h} label={`Heading ${h[1]}`} on={active.block === h} onClick={() => run((el) => cmd.setBlock(el, h))}>
              {h.toUpperCase()}
            </Btn>
          ))}
          <Btn label="Quote" on={active.block === 'blockquote'} onClick={() => run((el) => cmd.setBlock(el, 'blockquote'))}>❝</Btn>
        </div>

        <div className="rte-group">
          <Btn label="Bold" title="Bold (Ctrl+B)" on={active.bold} onClick={() => run(() => cmd.toggle('bold'))}><b>B</b></Btn>
          <Btn label="Italic" title="Italic (Ctrl+I)" on={active.italic} onClick={() => run(() => cmd.toggle('italic'))}><i>I</i></Btn>
          <Btn label="Underline" title="Underline (Ctrl+U)" on={active.underline} onClick={() => run(() => cmd.toggle('underline'))}><u>U</u></Btn>
          <Btn label="Strikethrough" on={active.strike} onClick={() => run(() => cmd.toggle('strikeThrough'))}><s>S</s></Btn>
          <Btn label="Code" on={active.code} onClick={() => run((el) => cmd.toggleCode(el))}>{'</>'}</Btn>
          <Btn label="Subscript" on={active.sub} onClick={() => run(() => cmd.toggle('subscript'))}>x<sub>2</sub></Btn>
          <Btn label="Superscript" on={active.sup} onClick={() => run(() => cmd.toggle('superscript'))}>x<sup>2</sup></Btn>
          <Btn label="Clear formatting" onClick={() => run(() => cmd.clearFormatting())}>Tx</Btn>
        </div>

        <div className="rte-group">
          <Btn label="Link" on={active.link} onClick={addLink}>Link</Btn>
          <Btn label="Remove link" onClick={() => run(() => cmd.removeLink())}>Unlink</Btn>
        </div>

        <div className="rte-group">
          <Btn label="Bullet list" on={active.list === 'bullet'} onClick={() => run((el) => cmd.toggleList(el, 'bullet'))}>• List</Btn>
          <Btn label="Numbered list" on={active.list === 'number'} onClick={() => run((el) => cmd.toggleList(el, 'number'))}>1. List</Btn>
          <Btn label="Check list" on={active.list === 'check'} onClick={() => run((el) => cmd.toggleList(el, 'check'))}>☑ List</Btn>
        </div>

        <div className="rte-group">
          {['left', 'center', 'right', 'justify'].map((a) => (
            <Btn key={a} label={`Align ${a}`} on={active.align === a} onClick={() => run((el) => cmd.setAlign(el, a))}>
              <AlignIcon kind={a} />
            </Btn>
          ))}
          <Btn label="Decrease indent" onClick={() => run((el) => cmd.changeIndent(el, -1))}>⇤</Btn>
          <Btn label="Increase indent" onClick={() => run((el) => cmd.changeIndent(el, 1))}>⇥</Btn>
        </div>

        <div className="rte-group">
          <Btn label="Insert table" onClick={() => run((el) => cmd.insertTable(el, 3, 3))}>Table</Btn>
          <Btn label="Insert image" disabled={busy} onClick={() => fileRef.current.click()}>{busy ? 'Uploading…' : 'Image'}</Btn>
          <Btn label="Horizontal rule" onClick={() => run(() => cmd.insertRule())}>―</Btn>
          <Btn label="Markdown" title="Write or paste Markdown" on={mdOpen} onClick={() => setMdOpen((o) => !o)}>MD</Btn>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={pickImage} />
        </div>

        <div className="rte-group" aria-label="Colours">
          {Object.entries(TEXT_COLOURS).map(([key, hex]) => (
            <Btn key={key} label={`Text colour: ${COLOUR_NAMES[key]}`} className="swatch" style={{ background: hex }} onClick={() => run((el) => cmd.setColour(el, key, hex, false))}>{''}</Btn>
          ))}
          {Object.entries(HIGHLIGHTS).map(([key, hex]) => (
            <Btn key={key} label={`Highlight: ${HIGHLIGHT_NAMES[key]}`} className="swatch square" style={{ background: hex }} onClick={() => run((el) => cmd.setColour(el, key, hex, true))}>{''}</Btn>
          ))}
          <Btn label="Remove colour and highlight" onClick={() => run((el) => cmd.setColour(el, null))}>✕</Btn>
        </div>

        {active.inTable && (
          <div className="rte-group rte-table-tools">
            {[
              ['addRow', 'Add row'],
              ['addColumn', 'Add column'],
              ['deleteRow', 'Delete row'],
              ['deleteColumn', 'Delete column'],
              ['deleteTable', 'Delete table'],
            ].map(([action, label]) => (
              <Btn key={action} label={label} onClick={() => run((el) => cmd.tableAction(el, action))}>{label}</Btn>
            ))}
          </div>
        )}
      </div>

      {mdOpen && (
        <div className="rte-md">
          <label>
            Write or paste Markdown
            <textarea
              rows={8}
              value={mdText}
              onChange={(e) => setMdText(e.target.value)}
              placeholder={'# Heading\n\nSome **bold** and *italic* text\n\n- a list\n- [ ] a check list'}
            />
          </label>
          <div className="actions">
            <button
              type="button"
              className="primary"
              disabled={!mdText.trim()}
              onClick={() => {
                run(() => cmd.insertMarkdown(mdText))
                setMdText('')
                setMdOpen(false)
              }}
            >
              Insert into post
            </button>
            <button type="button" className="secondary" onClick={() => setMdOpen(false)}>
              Cancel
            </button>
          </div>
          <p className="hint">
            Supports # headings, **bold**, *italic*, ~~strike~~, `code`, [links](https://…), - lists, 1. numbered lists, - [ ] check lists,
            &gt; quotes, | tables | and --- rules. It is inserted where your cursor was.
          </p>
        </div>
      )}

      <div
        ref={ref}
        className={`rte prose${empty ? ' is-empty' : ''}`}
        contentEditable
        suppressContentEditableWarning
        role="textbox"
        aria-multiline="true"
        aria-label="Post body"
        spellCheck
        onInput={(e) => {
          cmd.markdownInline(ref.current, e.nativeEvent)
          emit()
        }}
        onKeyDown={(e) => {
          const plain = !e.shiftKey && !e.ctrlKey && !e.metaKey && !e.altKey
          if (plain && (e.key === ' ' || e.key === 'Enter') && cmd.markdownShortcut(ref.current, e.key)) {
            e.preventDefault()
            emit()
          }
        }}
        onClick={(e) => cmd.clickCheckbox(ref.current, e) && emit()}
        onFocus={() => cmd.setup()}
        onPaste={(e) => {
          // Paste as plain text so styles from other sites don't sneak in; Markdown becomes formatted text
          const text = e.clipboardData.getData('text/plain')
          if (!text) return // nothing textual to paste, let the browser handle it
          e.preventDefault()
          cmd.pasteText(text)
        }}
      />
      <p className="hint rte-hint">
        Markdown shortcuts: <code>## </code> heading · <code>- </code> list · <code>1. </code> numbered · <code>[] </code> check list ·{' '}
        <code>&gt; </code> quote · <code>---</code> + Enter rule · <code>**bold**</code> · <code>*italic*</code> · <code>`code`</code>
      </p>
      {note && (
        <p className="err" role="alert">
          {note}
        </p>
      )}
    </div>
  )
}
