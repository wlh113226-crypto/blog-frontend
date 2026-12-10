// Text colours and highlights. The keys are saved with the text, so they must match
// the list in blog-backend/src/editor.ts. Used by the post page (RichText) and the write page (editor).
export const COLOURS = {
  red: { label: 'Red', css: { color: '#c62828' } },
  orange: { label: 'Orange', css: { color: '#d84315' } },
  green: { label: 'Green', css: { color: '#2e7d32' } },
  blue: { label: 'Blue', css: { color: '#1565c0' } },
  purple: { label: 'Purple', css: { color: '#6a1b9a' } },
  gray: { label: 'Gray', css: { color: '#616161' } },
  'bg-yellow': { label: 'Yellow highlight', css: { backgroundColor: '#fff59d' } },
  'bg-green': { label: 'Green highlight', css: { backgroundColor: '#c8e6c9' } },
  'bg-blue': { label: 'Blue highlight', css: { backgroundColor: '#bbdefb' } },
  'bg-pink': { label: 'Pink highlight', css: { backgroundColor: '#f8bbd0' } },
}
