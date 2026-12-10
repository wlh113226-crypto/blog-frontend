import { DecoratorNode, createState } from 'lexical'

// Colour is saved as text "state" under the key "color", exactly like the backend editor does
export const colourState = createState('color', {
  parse: (value) => (typeof value === 'string' ? value : undefined),
})

/**
 * Images and links-to-posts are inserted from the admin panel. This editor can't create them,
 * but it keeps them intact (and shows a placeholder) so editing such a post here never loses them.
 */
function makePassthrough(type, label) {
  return class extends DecoratorNode {
    __data
    constructor(data, key) {
      super(key)
      this.__data = data
    }
    static getType() {
      return type
    }
    static clone(node) {
      return new this(node.__data, node.__key)
    }
    static importJSON(json) {
      return new this(json)
    }
    exportJSON() {
      return this.__data
    }
    createDOM() {
      const el = document.createElement('div')
      el.className = 'ed-passthrough'
      return el
    }
    updateDOM() {
      return false
    }
    isInline() {
      return false
    }
    decorate() {
      return <span>{label}</span>
    }
  }
}

export const UploadPassthrough = makePassthrough('upload', 'Image (edit it in the admin panel)')
export const RelationshipPassthrough = makePassthrough('relationship', 'Link to another post (edit it in the admin panel)')
