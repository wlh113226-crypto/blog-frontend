// Editing commands for the post editor. Plain DOM code with no React, so it is easy to test.
// The editor is a contentEditable element; the browser does the typing, these functions do the formatting.

import { looksLikeMarkdown, markdownToHtml } from './markdown.js'

const exec = (cmd, value) => document.execCommand(cmd, false, value)
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const BLOCKS = 'p,h1,h2,h3,h4,h5,h6,blockquote,li'

/** Call once when the editor mounts: Enter should make <p>, and bold etc. should use tags, not inline styles. */
export function setup() {
  exec('defaultParagraphSeparator', 'p')
  exec('styleWithCSS', false)
}

function range(editor) {
  const sel = window.getSelection()
  if (!sel || sel.rangeCount === 0) return null
  const r = sel.getRangeAt(0)
  return editor.contains(r.commonAncestorContainer) ? r : null
}

const elementOf = (node) => (node?.nodeType === 3 ? node.parentElement : node)

/** The text blocks (paragraphs, headings, quotes, list items) the selection touches. */
export function selectedBlocks(editor) {
  const r = range(editor)
  if (!r) return []
  const found = [...editor.querySelectorAll(BLOCKS)].filter((b) => r.intersectsNode(b))
  if (found.length) return found
  const own = elementOf(r.startContainer)?.closest(BLOCKS)
  return own && editor.contains(own) ? [own] : []
}

const closestIn = (editor, selector) => {
  const r = range(editor)
  const el = r && elementOf(r.startContainer)?.closest(selector)
  return el && editor.contains(el) ? el : null
}

/** What is the cursor in right now? Used to highlight toolbar buttons. */
export function queryState(editor) {
  const r = range(editor)
  if (!r) return {}
  const q = (c) => {
    try {
      return document.queryCommandState(c)
    } catch {
      return false
    }
  }
  const block = closestIn(editor, 'h1,h2,h3,h4,h5,h6,blockquote,p,li')
  const list = closestIn(editor, 'ul,ol')
  return {
    bold: q('bold'),
    italic: q('italic'),
    underline: q('underline'),
    strike: q('strikeThrough'),
    sub: q('subscript'),
    sup: q('superscript'),
    code: Boolean(closestIn(editor, 'code')),
    link: Boolean(closestIn(editor, 'a')),
    block: block && !/^(li)$/i.test(block.tagName) ? block.tagName.toLowerCase() : block ? 'li' : 'p',
    list: list ? (list.tagName === 'OL' ? 'number' : list.hasAttribute('data-check') ? 'check' : 'bullet') : null,
    align: block?.style.textAlign || 'left',
    inTable: Boolean(closestIn(editor, 'td,th')),
  }
}

/* ---------- text formatting ---------- */

export const toggle = (cmd) => exec(cmd) // bold, italic, underline, strikeThrough, subscript, superscript

export function toggleCode(editor) {
  const code = closestIn(editor, 'code')
  const sel = window.getSelection()
  if (code) {
    const r = document.createRange()
    r.selectNodeContents(code)
    sel.removeAllRanges()
    sel.addRange(r)
    exec('insertText', code.textContent)
    return
  }
  const text = sel.toString()
  if (text) exec('insertHTML', `<code>${esc(text)}</code>`)
}

export function setLink(url) {
  // With nothing selected, insert the address itself as the link text
  if (window.getSelection().isCollapsed) exec('insertHTML', `<a href="${esc(url)}">${esc(url)}</a>`)
  else exec('createLink', url)
}
export const removeLink = () => exec('unlink')

/** Apply a colour or highlight by its key (see TEXT_COLOURS / HIGHLIGHTS), or clear both with null. */
export function setColour(editor, key, hex, isHighlight) {
  const ink = getComputedStyle(editor).color
  exec('styleWithCSS', true)
  exec('foreColor', ink)
  exec('hiliteColor', 'transparent')
  if (key) exec(isHighlight ? 'hiliteColor' : 'foreColor', hex)
  exec('styleWithCSS', false)
}

export function clearFormatting() {
  exec('removeFormat')
}

/* ---------- blocks ---------- */

export function setBlock(editor, tag) {
  const current = closestIn(editor, 'h1,h2,h3,h4,h5,h6,blockquote,p')
  // Pressing the active block type again turns it back into a plain paragraph
  const target = current && current.tagName.toLowerCase() === tag ? 'p' : tag
  exec('formatBlock', `<${target}>`)
}

export function setAlign(editor, value) {
  for (const b of selectedBlocks(editor)) {
    b.style.textAlign = value === 'left' ? '' : value
    if (!b.getAttribute('style')) b.removeAttribute('style')
  }
}

export function changeIndent(editor, delta) {
  for (const b of selectedBlocks(editor)) {
    if (b.tagName === 'LI') continue
    const n = Math.min(8, Math.max(0, (Number(b.dataset.indent) || 0) + delta))
    if (n) {
      b.dataset.indent = String(n)
      b.style.paddingLeft = `${n * 2}rem`
    } else {
      delete b.dataset.indent
      b.style.paddingLeft = ''
      if (!b.getAttribute('style')) b.removeAttribute('style')
    }
  }
}

/** kind: 'bullet' | 'number' | 'check' */
export function toggleList(editor, kind) {
  let list = closestIn(editor, 'ul,ol')
  if (kind === 'check') {
    if (!list || list.tagName !== 'UL') {
      exec('insertUnorderedList')
      list = closestIn(editor, 'ul,ol')
    }
    if (!list) return
    if (list.hasAttribute('data-check')) list.removeAttribute('data-check')
    else list.setAttribute('data-check', '1')
    return
  }
  const want = kind === 'number' ? 'OL' : 'UL'
  if (list && list.tagName === 'UL' && list.hasAttribute('data-check') && want === 'UL') {
    list.removeAttribute('data-check') // check list -> plain bullet list
    return
  }
  exec(want === 'OL' ? 'insertOrderedList' : 'insertUnorderedList')
}

/** Clicking the box at the left of a check-list item ticks it. Returns true if the click was handled. */
export function clickCheckbox(editor, event) {
  const li = event.target.closest?.('li')
  if (!li || !editor.contains(li) || !li.parentElement?.hasAttribute('data-check')) return false
  const box = li.getBoundingClientRect()
  if (event.clientX - box.left > 28) return false
  li.dataset.checked = li.dataset.checked === 'true' ? 'false' : 'true'
  return true
}

/* ---------- inserting things ---------- */

export const insertRule = () => exec('insertHorizontalRule')

const cellHtml = (tag) => `<${tag}><p><br></p></${tag}>`

export function insertTable(editor, rows = 3, cols = 3) {
  const row = (tag) => `<tr>${cellHtml(tag).repeat(cols)}</tr>`
  exec('insertHTML', `<table data-new><tbody>${row('th')}${row('td').repeat(rows - 1)}</tbody></table><p><br></p>`)
  // Put the cursor in the first header cell, ready to type
  const table = editor.querySelector('table[data-new]')
  if (table) {
    table.removeAttribute('data-new')
    placeCaret(table.querySelector('th'))
  }
}

export function insertImage({ id, src, alt }) {
  exec('insertHTML', `<figure data-upload="${esc(id)}" contenteditable="false"><img src="${esc(src)}" alt="${esc(alt)}"></figure><p><br></p>`)
}

/* ---------- table editing ---------- */

const cellInfo = (editor) => {
  const cell = closestIn(editor, 'td,th')
  if (!cell) return null
  const row = cell.parentElement
  return { cell, row, table: row.closest('table'), index: [...row.children].indexOf(cell) }
}

function placeCaret(cell) {
  if (!cell) return
  const target = cell.querySelector('p') || cell
  const r = document.createRange()
  r.selectNodeContents(target)
  r.collapse(true)
  const sel = window.getSelection()
  sel.removeAllRanges()
  sel.addRange(r)
}

export function tableAction(editor, action) {
  const info = cellInfo(editor)
  if (!info) return false
  const { row, table, index } = info
  const rows = [...table.querySelectorAll('tr')]
  const make = (tag) => {
    const el = document.createElement(tag)
    el.innerHTML = '<p><br></p>'
    return el
  }
  const rowAt = rows.indexOf(row)
  const cellOf = (tr) => tr?.children[Math.min(index, tr.children.length - 1)]
  let caret = null
  if (action === 'addRow') {
    const tr = document.createElement('tr')
    for (let i = 0; i < row.children.length; i++) tr.appendChild(make('td'))
    row.after(tr)
  } else if (action === 'addColumn') {
    rows.forEach((tr) => cellOf(tr)?.after(make(tr === rows[0] && tr.children[0]?.tagName === 'TH' ? 'th' : 'td')))
  } else if (action === 'deleteRow') {
    if (rows.length > 1) {
      caret = cellOf(rows[rowAt + 1] || rows[rowAt - 1])
      row.remove()
    } else table.remove()
  } else if (action === 'deleteColumn') {
    if (row.children.length > 1) {
      const neighbour = row.children[index + 1] || row.children[index - 1]
      rows.forEach((tr) => cellOf(tr)?.remove())
      caret = neighbour
    } else table.remove()
  } else if (action === 'deleteTable') table.remove()
  placeCaret(caret)
  return true
}

/* ---------- keeping the document tidy ---------- */

/** Never leave the editor empty, and always leave a paragraph after a table, image or rule so you can keep typing. */
export function normalise(editor) {
  if (!editor.firstElementChild || (editor.children.length === 1 && editor.firstElementChild.tagName === 'BR')) {
    editor.innerHTML = '<p><br></p>'
    return
  }
  // Text typed straight into the editor (no block around it) gets wrapped
  for (const node of [...editor.childNodes]) {
    if (node.nodeType === 3 && node.nodeValue.trim()) {
      const p = document.createElement('p')
      node.replaceWith(p)
      p.appendChild(node)
    }
  }
  const last = editor.lastElementChild
  if (last && ['TABLE', 'HR', 'FIGURE'].includes(last.tagName)) {
    const p = document.createElement('p')
    p.innerHTML = '<br>'
    editor.appendChild(p)
  }
}

/* ---------- Markdown ---------- */

const MARKS = { '#': 'h2', '##': 'h2', '###': 'h3', '####': 'h4', '>': 'blockquote' }

/**
 * Markdown shortcuts typed at the start of a line. Call on keydown for Space or Enter; returns true when it
 * handled the key (the caller should then preventDefault).
 *   "## " heading   "- " bullet list   "1. " numbered list   "[] " check list   "> " quote   "---" + Enter rule
 */
export function markdownShortcut(editor, key) {
  const r = range(editor)
  if (!r || !r.collapsed) return false
  const block = elementOf(r.startContainer)?.closest('p')
  if (!block || !editor.contains(block) || block.closest('td,th')) return false

  if (key === 'Enter') {
    if (!/^(-{3,}|\*{3,}|_{3,})$/.test(block.textContent.trim())) return false
    const hr = document.createElement('hr')
    const p = document.createElement('p')
    p.innerHTML = '<br>'
    block.replaceWith(hr, p)
    placeCaret(p)
    return true
  }

  const before = document.createRange()
  before.selectNodeContents(block)
  before.setEnd(r.startContainer, r.startOffset)
  const typed = before.toString().replace(/\u200B/g, '')

  const heading = MARKS[typed]
  const bullet = /^[-*+]$/.test(typed)
  const number = /^\d{1,3}\.$/.test(typed)
  const check = /^\[ ?\]$/.test(typed)
  if (!heading && !bullet && !number && !check) return false

  before.deleteContents() // remove the marker characters
  if (!block.firstChild) block.innerHTML = '<br>'
  placeCaret(block)
  if (heading) exec('formatBlock', `<${heading}>`)
  else toggleList(editor, bullet ? 'bullet' : number ? 'number' : 'check')
  return true
}

const INLINE_RULES = [
  [/(^|[\s(])\*\*([^*\s](?:[^*]*[^*\s])?)\*\*$/, 'b'],
  [/(^|[\s(])~~([^~\s](?:[^~]*[^~\s])?)~~$/, 's'],
  [/(^|[\s(])`([^`]+)`$/, 'code'],
  [/(^|[\s(])\*([^*\s](?:[^*]*[^*\s])?)\*$/, 'i'],
  [/(^|[\s(])_([^_\s](?:[^_]*[^_\s])?)_$/, 'i'],
]

/**
 * Inline Markdown as you type: **bold**, *italic*, _italic_, ~~strike~~ and `code`.
 * Call from the input event with the native event; returns true when it formatted something.
 */
export function markdownInline(editor, event) {
  if (event?.inputType !== 'insertText' || !['*', '_', '`', '~'].includes(event.data)) return false
  const sel = window.getSelection()
  const node = sel?.anchorNode
  if (!sel.isCollapsed || node?.nodeType !== 3 || !editor.contains(node) || elementOf(node).closest('code')) return false

  const end = sel.anchorOffset
  const text = node.nodeValue.slice(0, end)
  for (const [re, tag] of INLINE_RULES) {
    const m = text.match(re)
    if (!m) continue
    const r = document.createRange()
    r.setStart(node, m.index + m[1].length)
    r.setEnd(node, end)
    sel.removeAllRanges()
    sel.addRange(r)
    // The zero-width space after the tag lets you keep typing normal text
    exec('insertHTML', `<${tag}>${esc(m[2])}</${tag}>\u200B`)
    return true
  }
  return false
}

/** Paste text. Markdown is converted to formatted content; anything else is pasted as plain text. */
export function pasteText(text) {
  if (looksLikeMarkdown(text)) exec('insertHTML', markdownToHtml(text))
  else exec('insertText', text)
}

/** Insert Markdown text (from the Markdown box) as formatted content at the cursor. */
export function insertMarkdown(text) {
  exec('insertHTML', markdownToHtml(text))
}
