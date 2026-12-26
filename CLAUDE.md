# Year of Us (bond-scroll)

App where couples save moments (text, date, place, photos) and see a "Wrapped" of their year. The UI is in English.

## Commands

```bash
npm install
npm run dev
npm run build
npm test                                   # Vitest, once
npx tsc -p tsconfig.app.json --noEmit      # type-check
npm run lint                               # has older errors; don't add new ones
```

## Stack

React 18, TypeScript, Vite, Tailwind 3, shadcn/ui, Supabase (auth, Postgres, storage, edge functions).

## Structure

- `src/pages/`: `Index` (main app), `Auth`
- `src/components/`: app components; `ui/` holds shadcn/ui components
- `src/hooks/`: `useAuth` (session and profile), `useMoments` (all moment and photo reads and writes)
- `src/lib/`: dates, photo resizing, Wrapped share card
- `src/integrations/supabase/client.ts`: generated, don't edit
- `supabase/migrations/`, `drizzle/`: database changes
- `supabase/functions/delete-account/`: deletes an account with the service role

## Rules

- **Lovable sync:** pushes to `main` sync to Lovable, and Lovable commits to this repo. Work on a branch.
- **Dates:** `moment_date` is a calendar date with no time zone. Use `parseLocalDate` and `todayLocalISO`; `new Date("2026-03-05")` gives the day before in the Americas. Tests run in Monterrey time to catch this.
- **Photos:** they live in the private `moment-photos` bucket as `couple_id/moment_id/file`, each with a `thumb_` copy. Delete both, using `thumbPathOf`. Show them through signed URLs.
- **Privacy:** a couple's data must never be visible outside the couple. After changing migrations, policies or edge functions, run the `rls-reviewer` agent.
- **Migrations:** add a new file; don't edit one that already exists.

## Claude Code

A Stop hook (`.claude/hooks/check.sh`) runs the type-check and tests before Claude finishes. `.mcp.json` connects to Supabase read-only.
