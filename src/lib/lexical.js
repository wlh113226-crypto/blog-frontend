// Converts between the editor's HTML and the Lexical JSON that Payload stores.
// It covers what the backend editor (blog-backend/src/editor.ts) and RichText.jsx support:
// bold, italic, underline, strikethrough, code, sub/superscript, text colours and highlights, links,
// headings, quotes, bullet / numbered / check lists, alignment, indent, tables, images and rules.

// Lexical text format bit flags
const BOLD = 1
const ITALIC = 2
const STRIKE = 4
const UNDERLINE = 8
const CODE = 16
const SUB = 32
const SUP = 64

// Colour keys and values. The keys must match blog-backend/src/editor.ts and RichText.jsx.
export const TEXT_COLOURS = {
  red: '#c62828',
  orange: '#d84315',
  green: '#2e7d32',
  blue: '#1565c0',
  purple: '#6a1b9a',
  gray: '#616161',
}
export const HIGHLIGHTS = {
  'bg-yellow': '#fff59d',
  'bg-green': '#c8e6c9',
  'bg-blue': '#bbdefb',
  'bg-pink': '#f8bbd0',
}

const base = { direction: 'ltr', format: '', indent: 0, version: 1 }
const uid = () => Math.random().toString(16).slice(2, 10) + Date.now().toString(16).slice(-6)
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/* ------------------------------------------------------------------ */
/* HTML (what the editor holds) -> Lexical JSON (what Payload stores)  */
/* ------------------------------------------------------------------ */

// Browsers write colours as rgb(...). Normalise both sides so they compare equal.
let colourLookup = null
function normalise(prop, value) {
  const probe = document.createElement('span')
  probe.style[prop] = value
  return probe.style[prop]
}
function colourKeyFromStyle(el) {
  if (!colourLookup) {
    colourLookup = { color: {}, backgroundColor: {} }
    for (const [k, v] of Object.entries(TEXT_COLOURS)) colourLookup.color[normalise('color', v)] = k
    for (const [k, v] of Object.entries(HIGHLIGHTS)) colourLookup.backgroundColor[normalise('backgroundColor', v)] = k
  }
  const fg = el.style?.color || el.getAttribute?.('color')
  const bg = el.style?.backgroundColor
  // If both are present the last one applied is the innermost; an unknown colour (the "clear" colour) is ignored
  return (bg && colourLookup.backgroundColor[normalise('backgroundColor', bg)]) || (fg && colourLookup.color[normalise('color', fg)]) || null
}

const textNode = (text, ctx) => ({
  type: 'text',
  text,
  format: ctx.format,
  detail: 0,
  mode: 'normal',
  style: '',
  version: 1,
  ...(ctx.color ? { $: { color: ctx.color } } : {}),
})

function inlineInto(node, ctx, out) {
  if (node.nodeType === 3) {
    const text = node.nodeValue.replace(/[\u200B\uFEFF]/g, '').replace(/\u00A0/g, ' ')
    if (text) out.push(textNode(text, ctx))
    return
  }
  if (node.nodeType !== 1) return
  const tag = node.tagName
  if (tag === 'BR') {
    out.push({ type: 'linebreak', version: 1 })
    return
  }
  let next = ctx
  const add = (flag) => (next = { ...next, format: next.format | flag })
  if (tag === 'STRONG' || tag === 'B') add(BOLD)
  if (tag === 'EM' || tag === 'I') add(ITALIC)
  if (tag === 'U') add(UNDERLINE)
  if (tag === 'S' || tag === 'STRIKE' || tag === 'DEL') add(STRIKE)
  if (tag === 'CODE') add(CODE)
  if (tag === 'SUB') add(SUB)
  if (tag === 'SUP') add(SUP)
  if (tag === 'SPAN' || tag === 'FONT') {
    const s = node.style
    if (s) {
      if (s.fontWeight === 'bold' || Number(s.fontWeight) >= 600) add(BOLD)
      if (s.fontStyle === 'italic') add(ITALIC)
      if (/underline/.test(s.textDecorationLine || s.textDecoration || '')) add(UNDERLINE)
      if (/line-through/.test(s.textDecorationLine || s.textDecoration || '')) add(STRIKE)
    }
  }
  // Browsers put colour on whichever element they like (<span>, <font> or even <b>), so check them all
  const key = node.dataset?.c && (TEXT_COLOURS[node.dataset.c] || HIGHLIGHTS[node.dataset.c]) ? node.dataset.c : colourKeyFromStyle(node)
  if (key) next = { ...next, color: key }
  if (tag === 'A') {
    const kids = []
    node.childNodes.forEach((c) => inlineInto(c, next, kids))
    const url = node.getAttribute('href') || ''
    out.push({
      type: 'link',
      fields: { linkType: 'custom', newTab: /^https?:/.test(url), url },
      children: tidy(kids),
      ...base,
      version: 3,
    })
    return
  }
  node.childNodes.forEach((c) => inlineInto(c, next, out))
}

/** Drop the placeholder <br> a browser leaves at the end of a line, and merge identical neighbours. */
function tidy(nodes) {
  if (nodes.length && nodes[nodes.length - 1].type === 'linebreak') nodes = nodes.slice(0, -1)
  const out = []
  for (const n of nodes) {
    const prev = out[out.length - 1]
    if (prev && prev.type === 'text' && n.type === 'text' && prev.format === n.format && prev.$?.color === n.$?.color) {
      prev.text += n.text
    } else out.push(n)
  }
  return out
}

const align = (el) => {
  const a = (el.style?.textAlign || el.getAttribute?.('align') || '').toLowerCase()
  return ['center', 'right', 'justify'].includes(a) ? a : ''
}
const extras = (el) => ({ format: align(el), indent: Math.max(0, Number(el.dataset?.indent) || 0) })
const blockNode = (type, children, extra = {}) => ({ type, children, ...base, ...extra })
const paragraph = (children, extra = {}) => blockNode('paragraph', children, { textFormat: 0, textStyle: '', ...extra })

function inlineOf(el) {
  const out = []
  el.childNodes.forEach((c) => inlineInto(c, { format: 0, color: null }, out))
  return tidy(out)
}

const BLOCK_TAGS = new Set(['P', 'DIV', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'UL', 'OL', 'HR', 'TABLE', 'FIGURE', 'PRE'])

function list(el) {
  const ordered = el.tagName === 'OL'
  const check = !ordered && el.hasAttribute('data-check')
  const items = []
  let n = 0
  for (const li of el.children) {
    if (li.tagName === 'UL' || li.tagName === 'OL') {
      // A list placed directly inside a list is a nested list
      items.push(blockNode('listitem', [list(li)], { value: ++n }))
      continue
    }
    if (li.tagName !== 'LI') continue
    const text = []
    const nested = []
    const collect = (parent) =>
      parent.childNodes.forEach((c) => {
        if (c.nodeType === 1 && (c.tagName === 'UL' || c.tagName === 'OL')) nested.push(c)
        else if (c.nodeType === 1 && (c.tagName === 'P' || c.tagName === 'DIV')) {
          if (text.length) text.push({ type: 'linebreak', version: 1 })
          collect(c)
        } else inlineInto(c, { format: 0, color: null }, text)
      })
    collect(li)
    items.push(
      blockNode('listitem', tidy(text), {
        value: ++n,
        ...(check ? { checked: li.dataset.checked === 'true' } : {}),
        format: align(li),
      }),
    )
    for (const nl of nested) items.push(blockNode('listitem', [list(nl)], { value: ++n }))
  }
  return blockNode('list', items, { listType: ordered ? 'number' : check ? 'check' : 'bullet', start: 1, tag: ordered ? 'ol' : 'ul' })
}

function table(el) {
  const rows = [...el.querySelectorAll('tr')].filter((tr) => tr.closest('table') === el)
  return blockNode(
    'table',
    rows.map((tr, r) =>
      blockNode(
        'tablerow',
        [...tr.children]
          .filter((c) => c.tagName === 'TD' || c.tagName === 'TH')
          .map((cell) => {
            const kids = blocks(cell)
            return blockNode('tablecell', kids.length ? kids : [paragraph([])], {
              headerState: cell.tagName === 'TH' ? (r === 0 ? 1 : 2) : 0,
              colSpan: Number(cell.getAttribute('colspan')) || 1,
              rowSpan: Number(cell.getAttribute('rowspan')) || 1,
              backgroundColor: null,
            })
          }),
      ),
    ),
  )
}

const toId = (v) => (/^\d+$/.test(String(v)) ? Number(v) : v)

function blocks(parent) {
  const out = []
  let run = []
  const flush = () => {
    if (!run.length) return
    const meaningful = run.some((n) => (n.nodeType === 3 ? n.nodeValue.trim() !== '' : n.nodeType === 1))
    if (meaningful) {
      const nodes = []
      run.forEach((c) => inlineInto(c, { format: 0, color: null }, nodes))
      out.push(paragraph(tidy(nodes)))
    }
    run = []
  }
  parent.childNodes.forEach((child) => {
    if (child.nodeType !== 1 || !BLOCK_TAGS.has(child.tagName)) {
      run.push(child)
      return
    }
    flush()
    const tag = child.tagName
    if (tag === 'P' || tag === 'DIV' || tag === 'PRE') {
      // A div or p that holds other blocks (Chrome sometimes nests them) is unwrapped
      if ([...child.children].some((c) => BLOCK_TAGS.has(c.tagName))) out.push(...blocks(child))
      else out.push(paragraph(inlineOf(child), extras(child)))
    } else if (/^H[1-6]$/.test(tag)) out.push(blockNode('heading', inlineOf(child), { tag: tag.toLowerCase(), ...extras(child) }))
    else if (tag === 'BLOCKQUOTE') {
      if ([...child.children].some((c) => BLOCK_TAGS.has(c.tagName))) {
        for (const b of blocks(child)) out.push(b.type === 'paragraph' ? { ...b, type: 'quote' } : b)
      } else out.push(blockNode('quote', inlineOf(child), extras(child)))
    } else if (tag === 'UL' || tag === 'OL') out.push(list(child))
    else if (tag === 'HR') out.push({ type: 'horizontalrule', version: 1 })
    else if (tag === 'TABLE') out.push(table(child))
    else if (tag === 'FIGURE' && child.dataset.upload) {
      out.push({
        type: 'upload',
        version: 3,
        format: '',
        id: child.dataset.nodeId || uid(),
        relationTo: 'media',
        value: toId(child.dataset.upload),
        fields: null,
      })
    }
  })
  flush()
  return out
}

const isEmptyParagraph = (n) => n.type === 'paragraph' && n.children.length === 0

/** Turn the editor's DOM into the JSON that goes in the post's `content` field. */
export function htmlToLexical(root) {
  const children = blocks(root)
  while (children.length > 1 && isEmptyParagraph(children[children.length - 1])) children.pop()
  if (!children.length) children.push(paragraph([]))
  return { root: { type: 'root', children, ...base } }
}

/** True when the document holds any text, image, table or rule (an empty editor doesn't count). */
export function hasContent(data) {
  const walk = (n) => {
    if (!n) return false
    if (n.type === 'text' && n.text?.trim()) return true
    if (['upload', 'horizontalrule', 'table'].includes(n.type)) return true
    return (n.children || []).some(walk)
  }
  return walk(data?.root)
}

/* ------------------------------------------------------------------ */
/* Lexical JSON -> HTML (to load a saved post into the editor)         */
/* ------------------------------------------------------------------ */

function textHtml(n) {
  let h = esc(n.text ?? '')
  const f = n.format || 0
  if (f & CODE) h = `<code>${h}</code>`
  if (f & SUB) h = `<sub>${h}</sub>`
  if (f & SUP) h = `<sup>${h}</sup>`
  if (f & BOLD) h = `<strong>${h}</strong>`
  if (f & ITALIC) h = `<em>${h}</em>`
  if (f & STRIKE) h = `<s>${h}</s>`
  if (f & UNDERLINE) h = `<u>${h}</u>`
  const key = n.$?.color
  if (TEXT_COLOURS[key]) h = `<span data-c="${key}" style="color:${TEXT_COLOURS[key]}">${h}</span>`
  else if (HIGHLIGHTS[key]) h = `<span data-c="${key}" style="background-color:${HIGHLIGHTS[key]}">${h}</span>`
  return h
}

function blockAttrs(n) {
  const style = []
  const attrs = []
  if (['center', 'right', 'justify'].includes(n.format)) style.push(`text-align:${n.format}`)
  if (n.indent > 0) {
    attrs.push(`data-indent="${n.indent}"`)
    style.push(`padding-left:${n.indent * 2}rem`)
  }
  if (style.length) attrs.push(`style="${style.join(';')}"`)
  return attrs.length ? ' ' + attrs.join(' ') : ''
}

function nodeHtml(n, opts) {
  const kids = (list = n.children) => (list || []).map((c) => nodeHtml(c, opts)).join('')
  const inner = () => kids() || '<br>'
  switch (n.type) {
    case 'text':
    case 'tab':
      return n.type === 'tab' ? '\t' : textHtml(n)
    case 'linebreak':
      return '<br>'
    case 'link':
      return `<a href="${esc(n.fields?.url || '#')}">${kids()}</a>`
    case 'paragraph':
      return `<p${blockAttrs(n)}>${inner()}</p>`
    case 'heading': {
      const tag = /^h[1-6]$/.test(n.tag) ? n.tag : 'h2'
      return `<${tag}${blockAttrs(n)}>${inner()}</${tag}>`
    }
    case 'quote':
      return `<blockquote${blockAttrs(n)}>${inner()}</blockquote>`
    case 'list': {
      const tag = n.listType === 'number' ? 'ol' : 'ul'
      return `<${tag}${n.listType === 'check' ? ' data-check="1"' : ''}>${kids()}</${tag}>`
    }
    case 'listitem': {
      const check = typeof n.checked === 'boolean' ? ` data-checked="${n.checked}"` : ''
      return `<li${check}${blockAttrs({ format: n.format })}>${inner()}</li>`
    }
    case 'horizontalrule':
      return '<hr>'
    case 'table':
      return `<table><tbody>${kids()}</tbody></table>`
    case 'tablerow':
      return `<tr>${kids()}</tr>`
    case 'tablecell': {
      const tag = n.headerState > 0 ? 'th' : 'td'
      const span = `${n.colSpan > 1 ? ` colspan="${n.colSpan}"` : ''}${n.rowSpan > 1 ? ` rowspan="${n.rowSpan}"` : ''}`
      return `<${tag}${span}>${kids() || '<p><br></p>'}</${tag}>`
    }
    case 'upload': {
      const v = n.value
      const id = v && typeof v === 'object' ? v.id : v
      const src = v && typeof v === 'object' && opts.imageSrc ? opts.imageSrc(v) : null
      const node = n.id ? ` data-node-id="${esc(n.id)}"` : ''
      return `<figure data-upload="${esc(id)}"${node} contenteditable="false">${
        src ? `<img src="${esc(src)}" alt="${esc(v.alt || '')}">` : `<span class="rte-missing">Image #${esc(id)}</span>`
      }</figure>`
    }
    default:
      return n.children ? kids() : ''
  }
}

/** Turn saved JSON into HTML for the editor. `imageSrc(media)` should return an image URL. */
export function lexicalToHtml(data, opts = {}) {
  const html = (data?.root?.children || []).map((n) => nodeHtml(n, opts)).join('')
  return html || '<p><br></p>'
}

/** An empty document, for saving a draft before anything has been written. */
export const emptyDocument = () => ({
  root: {
    type: 'root',
    children: [{ type: 'paragraph', children: [], ...base, textFormat: 0, textStyle: '' }],
    ...base,
  },
})

/**
 * The API returns uploaded images with the whole media document inside the node. When saving, Payload wants just
 * the id, so swap them back. Returns a copy; the original is left alone.
 */
export function depopulate(data) {
  if (!data) return data
  const walk = (n) => {
    if (Array.isArray(n)) return n.map(walk)
    if (n && typeof n === 'object') {
      const out = {}
      for (const [k, v] of Object.entries(n)) out[k] = walk(v)
      if (out.type === 'upload' && out.value && typeof out.value === 'object') out.value = out.value.id
      return out
    }
    return n
  }
  return walk(data)
}
