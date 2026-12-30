# Sideline

A Kanban task board for small teams. Drag work from To do to Done, or click a card’s circle to finish it, assign people, label and discuss tasks, and pick a landscape theme for your workspace. Each theme comes with a small pet that lives in the header and celebrates when you finish a task.

Built with React 19, TypeScript, Vite, dnd-kit and Supabase (Postgres, anonymous auth, row-level security).

## Run it locally

You need Node 22 and a free [Supabase](https://supabase.com) project.

1. `npm install`
2. In the Supabase dashboard, open **Authentication > Sign In / Providers** and turn on **Allow anonymous sign-ins**.
3. Open the **SQL Editor** and run [`supabase/migrations/20261229000000_task_board.sql`](supabase/migrations/20261229000000_task_board.sql).
4. `cp .env.example .env`, then fill in your project URL and publishable (anon) key. Never use the secret or `service_role` key.
5. `npm run dev`

## How it fits together

| Path | What it does |
| --- | --- |
| `supabase/migrations` | Tables, constraints, activity triggers, RLS policies and grants |
| `src/lib/api.ts` | The only file that talks to Supabase |
| `src/lib/board.ts` | Pure board logic: ordering, filters, due dates, stats |
| `src/lib/useBoard.ts` | Board state, optimistic saves, rollback and retry |
| `src/lib/useFlip.ts` | The single animation mechanism that moves cards |
| `src/lib/themes.ts` | Theme colors, applied as CSS variables (pictures are in `src/assets/themes`) |
| `src/lib/pets.ts`, `src/components/Pet.tsx` | The pet for each theme (sprite sheets are in `src/assets/pets`) |
| `src/components` | The interface |

- **Guests.** The first visit signs in anonymously. The session lives in the browser, so clearing site data starts a new board.
- **Security.** The browser holds only the public key. Every table has row-level security tied to `auth.uid()`. Clients cannot write `user_id` or `created_at`, composite foreign keys stop links between two guests' data, and the activity log is written only by database triggers.
- **Ordering.** A drop writes one row: the card takes the midpoint between its neighbours' positions. A column is renumbered only when a gap runs out.
- **Saving.** Edits show immediately and save in order. If a save fails, the board rolls back and offers a retry.

## Tests

| Command | Covers |
| --- | --- |
| `npm test` | Ordering, due dates, filters, and WCAG AA text contrast in all six themes |
| `supabase/tests/run.sh` | Row-level security, against a local Postgres |
| `npm run test:e2e` | The whole app in Chromium: guests, drag and drop by mouse, touch and keyboard, failures, themes, pets |

The last two need a local Postgres superuser, set through `PGHOST`, `PGPORT` and `PGUSER`. End-to-end tests use a small stand-in for Supabase (`e2e/local-supabase.mjs`) that runs queries on that Postgres with the real migration. Run `npx playwright install chromium` first, or set `CHROMIUM_PATH`.
