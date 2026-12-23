# Mora Football — Frontend

Web app for the Mora Football team attendance system: QR check-in, admin and manager review, squad stats, tournaments, match reports and explainable rule-based squad recommendations. Built with Next.js 16 (App Router), TypeScript, Tailwind CSS v4 and shadcn/ui. The API lives in the separate `Mora Soccer-Backend` repository.

## Tech stack

- [Next.js](https://nextjs.org) 16 (App Router, Turbopack) and React 19
- [Tailwind CSS](https://tailwindcss.com) v4 + [shadcn/ui](https://ui.shadcn.com) (Base UI primitives, `lucide-react` icons)
- [TanStack Query](https://tanstack.com/query) for data fetching and caching
- [React Hook Form](https://react-hook-form.com) + [Zod](https://zod.dev) for forms
- [Recharts](https://recharts.org) for charts, [Sonner](https://sonner.emilkowal.ski) for toasts

## Getting started

Start the backend first (see its README), then:

```bash
npm install
cp .env.example .env.local   # point BACKEND_URL at the running backend
npm run dev
```

Open http://localhost:3000. With the backend's seed data you can log in as:

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@morasoccer.lk` | `admin12345` |
| Player | `kasun@morasoccer.lk` | `player12345` |

The backend's `CLIENT_URL` must be this app's URL: it is used for CORS, QR-code links and password-reset links.

### Environment variables

| Variable | Description |
| --- | --- |
| `BACKEND_URL` | Backend base URL that `/api/*` is proxied to. **Read at build time**, so rebuild after changing it. |
| `NEXT_PUBLIC_GOOGLE_CLIENT_ID` | OAuth 2.0 Web client ID for "Sign in with Google" (same value as the backend's `GOOGLE_CLIENT_ID`). Read at build time; the Google buttons are hidden when unset. |
| `NEXT_PUBLIC_TEAM_TIMEZONE` | Team timezone (default `Asia/Colombo`). Times are stored in UTC and shown in this zone. |
| `ALLOWED_DEV_ORIGINS` | Dev only. This computer's LAN IP, so phones can use the dev server (see below). |

## How it fits together

- **API proxy.** [next.config.ts](next.config.ts) rewrites `/api/*` to the backend, so the browser only ever talks to this origin. The backend's httpOnly `token` cookie is therefore first-party (`SameSite=Lax`), and [src/proxy.ts](src/proxy.ts) (Next 16's name for middleware) can see it to redirect logged-out users to `/login`. The check is optimistic; the backend verifies the JWT on every request.
- **Data fetching.** All API calls go through [src/lib/api.ts](src/lib/api.ts). [src/lib/queries.ts](src/lib/queries.ts) has one TanStack Query hook per resource; mutations invalidate the related queries (e.g. finalizing a session refreshes sessions, players and stats).
- **Roles.** Admins manage the roster and sessions. Managers review attendance for their batch. Players only submit attendance through the session's Google Form; they do not browse team or performance data and do not need a system login.
- **Staff who play.** Admins and managers are players too, so their dashboard shows their own attendance, points and matches. Managers are already linked to a roster entry; an admin picks theirs from the dashboard.
- **Google Form attendance.** An admin opens the session QR dialog to create a dedicated form. Each form has exactly three questions: index number, a Present/Absent dropdown, and an optional special note. The session is tied to the form ID, so no session question is needed. The QR and copied link pass through a public access gate that opens the form at 30 minutes before the session and closes access 15 minutes after it ends. Submissions appear as pending records in the existing review page; approval adds them to attendance totals.

## Routes

| Route | Who | What |
| --- | --- | --- |
| `/login`, `/register`, `/forgot-password`, `/reset-password` | Everyone | Auth. Sign-up requires an index number already on the roster. |
| `/dashboard` | Admins and managers; players see attendance instructions only | Staff dashboard; player landing page directs them to the session QR/form. |
| `/team`, `/team/[id]` | Admins and managers | Roster, player details, account approvals and role management. |
| `/profile` | Everyone | Your own details and photo, with an edit form. Only an admin can change an index number or batch. |
| `/sessions`, `/sessions/[id]/review` | Admins and managers | Session list, Google Form QR/link, review, approve, reject and finalize. Form submissions include the selected presence status and special note. |
| `/tournaments`, `/points`, `/squad`, `/performance/[id]`, `/set-pieces`, `/progress` | Admins and managers | Staff-only tournament, performance, recommendation and attendance analytics features. |
| Google Form link or session QR | Players | Three fields only: index number, Present/Absent dropdown, and optional special note. No system login is required. |

### Squad planning and performance entry

The Squad planner supports `4-3-3`, `4-4-2` and `4-2-3-1`. It ranks players using primary/secondary positions, role-specific performance scores, recent form, training attendance and match availability. Doubtful players are marked and score lower; injured, suspended and otherwise unavailable players are excluded. Each recommended position shows alternatives, strengths and concerns. Admins and managers can change the starting XI and up to 14 substitutes; a reason is required when the selection differs from the recommendation.

Admins and managers can also set match availability and reasons, maintain normalized player positions, record per-match minutes/goals/shots/cards/coach ratings, and enter free kicks or penalties. Free kicks are selected on a top-view pitch and saved as normalized coordinates. Penalty locations use a 3×3 goal-zone selector. Opponent set-piece records reference our goalkeeper, so opponent player accounts are never created. The existing participation points leaderboard remains separate from recommendation scores.

## Sign in with Google

The login and sign-up pages show Google's button when `NEXT_PUBLIC_GOOGLE_CLIENT_ID` is set. Sign-up with Google still asks for the roster index number first; Google supplies the email.

1. In [Google Cloud Console](https://console.cloud.google.com/apis/credentials), create an **OAuth client ID** of type **Web application**.
2. Under **Authorized JavaScript origins**, add every origin the app is served from, e.g. `http://localhost:3000` and the Vercel URL. (Redirect URIs aren't needed; the button uses a popup.)
3. Put the client ID in this app's `NEXT_PUBLIC_GOOGLE_CLIENT_ID` and the backend's `GOOGLE_CLIENT_ID`, then restart/rebuild both.

## Testing QR check-in on a phone

A phone can't open `localhost`, so point the QR links at this computer's Wi-Fi address:

1. Find the IP with `ipconfig` (the Wi-Fi adapter's IPv4 address, e.g. `10.29.162.47`).
2. Frontend `.env.local`: `ALLOWED_DEV_ORIGINS=10.29.162.47`
3. Backend `.env`: `CLIENT_URL=http://10.29.162.47:3000`
4. Restart both dev servers. Keep the phone on the same Wi-Fi; if Windows asks whether to allow Node.js through the firewall, allow it on private networks.

The IP can change when you reconnect to Wi-Fi; update both files if it does. In production the QR links use the real site URL, so none of this is needed.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run build` | Build for production |
| `npm run start` | Serve the production build |
| `npm run lint` | Run ESLint |

## Project structure

```
src/
  app/
    (auth)/              # Login, register, forgot/reset password (full-bleed background)
    (app)/               # Signed-in pages sharing the navbar shell
    attend/[sessionId]/  # QR scan landing page
    layout.tsx, providers.tsx, globals.css
  components/
    ui/                  # shadcn/ui components (+ native-select)
    charts/              # Recharts: attendance donut, trend line, percent bars
    ...                  # Dialogs, badges, app shell, shared bits
  lib/                   # api client, query hooks, types, date/number formatting
  proxy.ts               # Redirects logged-out users to /login
public/
  logo.jpg               # Team crest
```

## Deploying (Vercel)

Full free setup (frontend and backend on Vercel, database on Neon): see `DEPLOY.md` in the backend repo.

1. Import the repo into Vercel (framework preset: Next.js, default build settings).
2. Set `BACKEND_URL` (your backend URL, e.g. https://pitchlens-api.vercel.app, no trailing slash), `NEXT_PUBLIC_TEAM_TIMEZONE` and optionally `NEXT_PUBLIC_GOOGLE_CLIENT_ID`, then deploy. The rewrite is baked in at build time, so redeploy after changing `BACKEND_URL`. On Vercel the build fails on purpose if `BACKEND_URL` is missing.
3. Set the backend's `CLIENT_URL` to the Vercel URL and `TRUST_PROXY=2`.

## Customizing

- **Login photo:** the auth pages (login, sign-up, password reset) show `src/app/MoraTeam.jpeg`. Replace that file, or change the import in [src/app/(auth)/layout.tsx](<src/app/(auth)/layout.tsx>).
- **Light / dark mode:** the sun/moon button in the navbar (and on the login page) switches Light, Dark or System. The default is Light and the choice is saved per browser ([next-themes](https://github.com/pacocoursey/next-themes), set up in `src/app/providers.tsx`). Dark colors are the `.dark` tokens in `src/app/globals.css`.
- **Brand colors:** `--brand` and the chart/status tokens are in [src/app/globals.css](src/app/globals.css).
- **More UI components:** `npx shadcn@latest add <component>`.
