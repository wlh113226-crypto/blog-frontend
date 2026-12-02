# Small Hours: blog frontend (React + Vite)

An example public site for the Payload blog backend. It shows:

- Post list with newest first, pagination, category and tag filters, and title search
- Single post page with hero image, rich text, categories, tags and author bio
- Threaded comments and a comment form (new comments wait for approval in the admin)
- Reader accounts: create an account, sign in and out, edit your profile, change your password, and see your own comments and their approval status
- Signed-in readers comment under their account name without retyping name and email
- Writing: authors, editors and admins can write, edit, save drafts, publish and delete posts from the site, using a rich text editor with the same features as the backend editor (see below)
- Responsive layout (sidebar on desktop, top bar on phones)

## Run it

1. Start the backend first (`npm run dev` in `blog-backend`, running on http://localhost:3000).
2. In this folder:

```
npm install
npm run dev
```

3. Open http://localhost:5173

Publish a few posts in the backend admin (http://localhost:3000/admin) and they appear here.

## Accounts

- Anyone can create an account from the sidebar. New accounts are always **readers**: they can comment, but can't write posts or open the admin panel.
- To make someone an author, editor or admin, change their role in the backend admin panel (Users).
- Staff accounts (admin, editor, author) see an "Open the admin panel" link on their account page.
- The sign-in token is stored in the browser's localStorage so people stay signed in after a refresh.
- Password reset by email is not included, because it needs an email service set up in the backend.

This frontend needs the updated backend in `blog-backend` (readers, sign-up and comment ownership).

## Settings

The backend address defaults to `http://localhost:3000`. To change it, copy `.env.example` to `.env` and edit `VITE_API_URL`.
The backend must list this site's address in `FRONTEND_URLS` (its `.env` already includes http://localhost:5173).

## Where things are

| File | What it does |
|---|---|
| `src/api.js` | Talks to the backend (`get`, `post`, image URLs, dates) |
| `src/pages/Home.jsx` | Post list, filters, search, pagination |
| `src/pages/Post.jsx` | Single post |
| `src/components/RichText.jsx` | Turns Payload's rich text JSON into HTML |
| `src/components/Comments.jsx` | Comment list, replies and form |
| `src/styles.css` | All styling; colours and fonts are variables at the top |

Build for production with `npm run build` (output in `dist/`).

## Writing posts

Sign in with an admin, editor or author account. The sidebar then shows **Write a post** and **Your posts**.

The editor toolbar matches the backend editor:

- Text: bold, italic, underline, strikethrough, inline code, subscript, superscript, links, six text colours, four highlights, clear formatting
- Blocks: paragraph, headings 2 to 4, quote, bullet / numbered / check lists (click the box to tick it), left / centre / right / justify alignment, indent
- Insert: tables (with add / delete row and column buttons that appear when the cursor is in a table), images (uploaded to the backend media library; you are asked for a description), horizontal rule
- Save draft keeps the post private; Publish (or Update post) makes it public. A Preview tab shows exactly how it will look on the site.

Notes:

- A piece of text can have a colour or a highlight, not both. This matches the backend editor.
- Pasting always pastes plain text, so styles from other sites don't come along.
- The editor needs no extra packages. It is built on the browser's own editing features, so Undo / Redo covers typing and text formatting but not table or check-box changes.
- Colour keys in `src/lib/lexical.js` must match `blog-backend/src/editor.ts` and `RichText.jsx`.

| File | What it does |
|---|---|
| `src/pages/Write.jsx` | Create and edit a post (draft or publish) |
| `src/pages/MyPosts.jsx` | The signed-in author's posts, drafts included |
| `src/components/RichEditor.jsx` | The toolbar and editing area |
| `src/lib/editorCommands.js` | What each toolbar button does |
| `src/lib/lexical.js` | Converts between the editor and Payload's rich text JSON |
