// The backend (Payload) and Lexical store links differently:
//   Payload: { type: 'link', fields: { linkType: 'custom', url, newTab } }
//   Lexical: { type: 'link', url, target, rel }
// These helpers translate when loading a post into the editor and when saving it back.

export function toLexical(node) {
  if (!node || typeof node !== 'object') return node
  let out = node
  if (node.type === 'link' || node.type === 'autolink') {
    const newTab = Boolean(node.fields?.newTab)
    out = {
      ...node,
      type: 'link',
      url: node.fields?.url || node.url || '',
      target: newTab ? '_blank' : null,
      rel: newTab ? 'noopener noreferrer' : null,
      title: null,
    }
  }
  if (Array.isArray(out.children)) out = { ...out, children: out.children.map(toLexical) }
  return out
}

function unwrapLinks(children) {
  return children.flatMap((child) => {
    if (child.type === 'link') {
      const kids = unwrapLinks(child.children || [])
      // Links without an address (for example internal links made in the admin) are dropped but their text stays
      if (!child.url) return kids
      return [
        {
          type: 'link',
          version: 3,
          direction: child.direction ?? 'ltr',
          format: child.format ?? '',
          indent: child.indent ?? 0,
          fields: { linkType: 'custom', newTab: child.target === '_blank', url: child.url },
          children: kids,
        },
      ]
    }
    return [Array.isArray(child.children) ? { ...child, children: unwrapLinks(child.children) } : child]
  })
}

export function toPayload(editorJSON) {
  const root = editorJSON.root
  return { ...editorJSON, root: { ...root, children: unwrapLinks(root.children || []) } }
}

export function loadable(payloadJSON) {
  return payloadJSON?.root ? { ...payloadJSON, root: toLexical(payloadJSON.root) } : null
}

/** True when the post has no text and no images, tables or rules. */
export function isEmpty(payloadJSON) {
  const children = payloadJSON?.root?.children || []
  const hasContent = (n) =>
    (typeof n.text === 'string' && n.text.trim() !== '') ||
    ['upload', 'table', 'horizontalrule', 'relationship'].includes(n.type) ||
    (n.children || []).some(hasContent)
  return !children.some(hasContent)
}
