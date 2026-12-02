import { get } from '../api'

export const POSTS_PER_PAGE = 8

/** One page of published posts, newest first. Leave out any filter you don't need. */
export function listPosts({ page = 1, category, tag, search } = {}) {
  return get('posts', {
    depth: 1,
    limit: POSTS_PER_PAGE,
    page,
    sort: '-publishedAt',
    'where[categories.slug][equals]': category,
    'where[tags.slug][equals]': tag,
    'where[title][like]': search,
  })
}

/** One post by its slug, or null when there isn't one. */
export async function getPostBySlug(slug) {
  const res = await get('posts', { 'where[slug][equals]': slug, depth: 2, limit: 1 })
  return res.docs[0] ?? null
}