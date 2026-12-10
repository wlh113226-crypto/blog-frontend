# Small Hours: blog frontend (React + Vite)

An example public site for the Payload blog backend. It shows:

- Post list with newest first, pagination, category and tag filters, and title search
- Single post page with hero image, rich text, categories, tags and author bio
- Threaded comments and a comment form (new comments wait for approval in the admin)
- Reader accounts: create an account, sign in and out, edit your profile, change your password, and see your own comments and their approval status
- Signed-in readers comment under their account name without retyping name and email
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
