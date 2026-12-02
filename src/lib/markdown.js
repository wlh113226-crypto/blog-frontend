// Turns Markdown text into the HTML the editor understands. Used when Markdown is pasted into the editor.

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function inline(text) {
  let s = esc(text)
  const codes = []
  s = s.replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`)
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]*|mailto:[^\s)]+)\)/g, '<a href="$2">$1</a>')
  s = s.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/__([^_]+)__/g, '<b>$1</b>')
  s = s.replace(/~~([^~]+)~~/g, '<s>$1</s>')
  s = s.replace(/(^|[^*\w])\*([^*\s][^*]*)\*(?!\*)/g, '$1<i>$2</i>')
  s = s.replace(/(^|[^_\w])_([^_\s][^_]*)_(?!\w)/g, '$1<i>$2</i>')
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${codes[i]}</code>`)
}

const HEADING = { 1: 'h2', 2: 'h2', 3: 'h3', 4: 'h4', 5: 'h4', 6: 'h4' } // h1 is reserved for the post title
const isRule = (l) => /^\s*([-*_])(\s*\1){2,}\s*$/.test(l)
const isQuote = (l) => /^\s*>/.test(l)
const isItem = (l) => /^\s*(?:[-*+]|\d+\.)\s+/.test(l)
const isHeading = (l) => /^#{1,6}\s+/.test(l)
const isDivider = (l) => l.includes('|') && /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(l)
const cells = (l) => l.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())

export function markdownToHtml(markdown) {
  const lines = String(markdown).replace(/\r\n?/g, '\n').split('\n')
  const out = []
  let i = 0
  while (i < lines.length) {
    const line = lines[i]
    let m
    if (!line.trim()) {
      i++
    } else if ((m = line.match(/^(#{1,6})\s+(.*?)\s*#*\s*$/))) {
      const tag = HEADING[m[1].length]
      out.push(`<${tag}>${inline(m[2])}</${tag}>`)
      i++
    } else if (isRule(line)) {
      out.push('<hr>')
      i++
    } else if (isQuote(line)) {
      const buf = []
      while (i < lines.length && isQuote(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ''))
      out.push(`<blockquote>${buf.map(inline).join('<br>')}</blockquote>`)
    } else if (line.includes('|') && i + 1 < lines.length && isDivider(lines[i + 1])) {
      const head = cells(line)
      i += 2
      const rows = []
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) rows.push(cells(lines[i++]))
      const cell = (tag, c) => `<${tag}><p>${inline(c) || '<br>'}</p></${tag}>`
      out.push(
        `<table><tbody><tr>${head.map((c) => cell('th', c)).join('')}</tr>` +
          rows.map((r) => `<tr>${head.map((_, k) => cell('td', r[k] ?? '')).join('')}</tr>`).join('') +
          '</tbody></table>',
      )
    } else if (isItem(line)) {
      const ordered = /^\s*\d+\./.test(line)
      const items = []
      while (i < lines.length && isItem(lines[i])) items.push(lines[i++].replace(/^\s*(?:[-*+]|\d+\.)\s+/, ''))
      const check = !ordered && /^\[( |x)\]\s/i.test(items[0])
      const li = items.map((t) => {
        const box = check && t.match(/^\[( |x)\]\s(.*)$/i)
        return box ? `<li data-checked="${box[1].toLowerCase() === 'x'}">${inline(box[2])}</li>` : `<li>${inline(t)}</li>`
      })
      const tag = ordered ? 'ol' : 'ul'
      out.push(`<${tag}${check ? ' data-check="1"' : ''}>${li.join('')}</${tag}>`)
    } else {
      const buf = []
      while (
        i < lines.length &&
        lines[i].trim() &&
        !isHeading(lines[i]) &&
        !isRule(lines[i]) &&
        !isQuote(lines[i]) &&
        !isItem(lines[i])
      )
        buf.push(lines[i++])
      out.push(`<p>${buf.map(inline).join('<br>')}</p>`)
    }
  }
  return out.join('')
}

/** Does this pasted text look like Markdown? (so ordinary text is still pasted untouched) */
export function looksLikeMarkdown(text) {
  return (
    /^(#{1,6}\s|[-*+]\s|\d+\.\s|>\s?|\|.+\|)/m.test(text) ||
    /\*\*[^*]+\*\*|\[[^\]]+\]\((https?:\/\/|\/)[^)]+\)|`[^`]+`|~~[^~]+~~/.test(text)
  )
}
