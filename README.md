# NagrikSetu

**Citizen Reporting and Tracking of Civic Issues**
OMNIKON National Hackathon 2026 · Smart Cities & Governance · `Omni_SmartCity_2`
Team: Piyush Singh, Vimarsh Shukla

> A civic complaint, treated like a support ticket — not a suggestion-box entry.

## What this is

A working front-end prototype of the NagrikSetu workflow described in the Phase-1 progress deck:

**Report → Route → SLA → Escalate → Resolve → Show outcome**

- **Citizen reporting** — photo evidence, location capture, and an auto-generated tracking ID (`NGS-XXXXX`).
- **Category + ward routing** — reports are routed to the correct department (Public Works / Sanitation / Electrical) based on category and ward.
- **Duplicate detection** — new reports are checked against open reports in the same category and ward; citizens can confirm/upvote an existing ticket instead of creating a duplicate.
- **SLA timer & escalation** — each category carries an SLA window (e.g. 48h for garbage, 7 days for roads); tickets past deadline are flagged as escalated everywhere in the UI.
- **Public ward map** — ward-level view of open, acknowledged, resolved, and escalated issues, with ward-level stats.
- **Authority dashboard** — a department queue where staff can acknowledge and resolve tickets.
- **Privacy** — no phone numbers or personal contact details are ever collected or shown.

This is a demo/prototype: data persists in the browser's `localStorage`, so it's single-device and resets if storage is cleared. A production version would replace this with a real backend (see Roadmap in the deck: multilingual reporting, notifications, analytics, municipal-system integration).

## Tech stack

- React 18 + Vite
- [lucide-react](https://lucide.dev/) for icons
- No backend required to run the demo — everything runs client-side

## Running locally

```bash
npm install
npm run dev
```

Then open the printed local URL (usually `http://localhost:5173`).

To build a static production bundle:

```bash
npm run build
npm run preview
```

## Project structure

```
nagriksetu/
├── index.html
├── package.json
├── vite.config.js
├── src/
│   ├── main.jsx        # React entry point
│   ├── App.jsx          # All app logic & UI (report form, ward map, authority desk)
│   └── index.css        # Base styles + fonts
└── README.md
```

## Deploying

Since this is a static Vite app, it deploys directly to any static host:

- **Vercel / Netlify** — import the GitHub repo, build command `npm run build`, output directory `dist`.
- **GitHub Pages** — run `npm run build`, then publish the `dist/` folder (e.g. via the `gh-pages` package or a GitHub Actions workflow).

## Roadmap (from Phase-1 deck)

- Single-ward pilot across roads, garbage, and streetlights.
- Measure acknowledgment time, resolution time, % of tickets closed within SLA.
- Refine routing, duplicate detection, and escalation using pilot data.
- Expand to more wards and issue categories.
- Multilingual reporting, push notifications, richer analytics, and municipal-system integration.
