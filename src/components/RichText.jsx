import { Fragment } from 'react'
import { mediaUrl } from '../api'

// Lexical text format bit flags
const BOLD = 1
const ITALIC = 2
const STRIKE = 4
const UNDERLINE = 8
const CODE = 16
const SUBSCRIPT = 32
const SUPERSCRIPT = 64

// Colours and highlights from the editor toolbar. The keys must match blog-backend/src/editor.ts.
const COLOURS = {
  red: { color: '#c62828' },
  orange: { color: '#d84315' },
  green: { color: '#2e7d32' },
  blue: { color: '#1565c0' },
  purple: { color: '#6a1b9a' },
  gray: { color: '#616161' },
  'bg-yellow': { backgroundColor: '#fff59d' },
  'bg-green': { backgroundColor: '#c8e6c9' },
  'bg-blue': { backgroundColor: '#bbdefb' },
  'bg-pink': { backgroundColor: '#f8bbd0' },
}

// Alignment and indent are stored on the block (paragraph, heading, quote)
function blockStyle(node) {
  const style = {}
  if (['center', 'right', 'justify'].includes(node.format)) style.textAlign = node.format
  if (node.indent > 0) style.paddingLeft = `${node.indent * 2}rem`
  return Object.keys(style).length ? style : undefined
}

function Text({ node }) {
  let el = node.text
  const f = node.format || 0
  if (f & CODE) el = <code>{el}</code>
  if (f & SUBSCRIPT) el = <sub>{el}</sub>
  if (f & SUPERSCRIPT) el = <sup>{el}</sup>
  if (f & BOLD) el = <strong>{el}</strong>
  if (f & ITALIC) el = <em>{el}</em>
  if (f & STRIKE) el = <s>{el}</s>
  if (f & UNDERLINE) el = <u>{el}</u>
  const style = COLOURS[node.$?.color]
  if (style) el = <span style={style}>{el}</span>
  return el
}

function Children({ nodes }) {
  return (nodes || []).map((n, i) => <Node key={i} node={n} />)
}

function Node({ node }) {
  switch (node.type) {
    case 'text':
      return <Text node={node} />
    case 'linebreak':
      return <br />
    case 'paragraph':
      return (
        <p style={blockStyle(node)}>
          <Children nodes={node.children} />
        </p>
      )
    case 'heading': {
      const Tag = node.tag || 'h2'
      return (
        <Tag style={blockStyle(node)}>
          <Children nodes={node.children} />
        </Tag>
      )
    }
    case 'quote':
      return (
        <blockquote style={blockStyle(node)}>
          <Children nodes={node.children} />
        </blockquote>
      )
    case 'list': {
      const Tag = node.listType === 'number' ? 'ol' : 'ul'
      return (
        <Tag className={node.listType === 'check' ? 'checklist' : undefined}>
          <Children nodes={node.children} />
        </Tag>
      )
    }
    case 'listitem': {
      const isCheck = typeof node.checked === 'boolean'
      return (
        <li className={isCheck ? 'check-item' : undefined} style={blockStyle(node)}>
          {isCheck && <input type="checkbox" checked={node.checked} disabled aria-label={node.checked ? 'Done' : 'Not done'} />}
          <Children nodes={node.children} />
        </li>
      )
    }
    // Tables: headerState 1 = header row, 2 = header column, 3 = both
    case 'table':
      return (
        <div className="table-wrap">
          <table>
            <tbody>
              <Children nodes={node.children} />
            </tbody>
          </table>
        </div>
      )
    case 'tablerow':
      return (
        <tr>
          <Children nodes={node.children} />
        </tr>
      )
    case 'tablecell': {
      const Cell = node.headerState > 0 ? 'th' : 'td'
      return (
        <Cell colSpan={node.colSpan > 1 ? node.colSpan : undefined} rowSpan={node.rowSpan > 1 ? node.rowSpan : undefined}>
          <Children nodes={node.children} />
        </Cell>
      )
    }
    case 'link': {
      const url = node.fields?.url || '#'
      const external = /^https?:\/\//.test(url)
      return (
        <a href={url} {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
          <Children nodes={node.children} />
        </a>
      )
    }
    case 'horizontalrule':
      return <hr />
    case 'upload': {
      const src = mediaUrl(node.value, 'hero')
      return src ? (
        <figure>
          <img src={src} alt={node.value.alt || ''} loading="lazy" />
          {node.value.caption && <figcaption>{node.value.caption}</figcaption>}
        </figure>
      ) : null
    }
    default:
      // Unknown block: still show any text inside it
      return node.children ? <Children nodes={node.children} /> : <Fragment />
  }
}

/** Renders the JSON that Payload's Lexical editor stores. */
export default function RichText({ data }) {
  if (!data?.root) return null
  return (
    <div className="prose">
      <Children nodes={data.root.children} />
    </div>
  )
}
