# Contributing to MotoLog

Thank you for checking out **MotoLog**! Whether you are adding a new vehicle preset, sharpening fuel-economy math, improving GPX route exports, or refining the cockpit UI, contributions are welcome.

## Local Setup

```bash
git clone https://github.com/anksax/motolog.git
cd motolog
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. MotoLog runs 100% locally in your browser with realistic seed data so you can explore every screen immediately without configuring a database or API keys.

### Optional: Google Drive Sync

To test client-side Google Drive backup locally, either enter your OAuth 2.0 Web Client ID directly in **Garage -> Drive Sync**, or create `.env.local`:

```env
NEXT_PUBLIC_GOOGLE_CLIENT_ID=your-client-id.apps.googleusercontent.com
```

MotoLog requests only `openid email profile` and the least-privilege `https://www.googleapis.com/auth/drive.file` scope.

## Tech Stack

- **Framework:** Next.js 15 (App Router) + React 19
- **Language:** TypeScript 5
- **Styling:** Tailwind CSS v4 (matte obsidian tokens in `src/app/globals.css`)
- **Charts:** Recharts 2
- **Icons:** Lucide React
- **Storage:** Browser `localStorage` + JSON/CSV/GPX/ICS exports + optional Google Drive

## Design Principles

1. **Matte cockpit over flashy chrome** — Flat `#08090C` / `#11141B` surfaces, crisp hairlines, tabular monospace numbers, zero distracting gradients.
2. **Two-tone color grammar** — Purple (`#A855F7`, `--brand`) identifies global app actions; the vehicle livery (`--accent`) shifts dynamically per machine.
3. **Local-first always** — Every feature must work offline with zero mandatory cloud account.
4. **Honest telemetry** — Fuel economy handles partial fills and missed previous logs accurately rather than guessing.

## Before Opening a PR

```bash
npm run lint
npm run build
```

Include before/after screenshots for any UI or PDF Passport changes, and keep pull requests focused on one logical improvement.
