# Islamic History Regional-Dynastic Matrix

## Purpose

This application is an interactive historical atlas for studying Islamic history and the surrounding regional powers from **570 CE to 1950 CE**. It is designed to help a learner compare political powers, personalities, and battles on one synchronized timeline instead of reading each subject in isolation.

The dashboard answers questions such as:

- Which empires were active in a selected year?
- Was an empire expanding, at its zenith, or fragmenting?
- Who was ruling at a given point in an empire's lifespan?
- Which personalities and battles were associated with a region and period?
- How did neighboring powers and military events shape geopolitical change?
- What additional context can an AI historian provide for a selected record?

The app is an educational visualization. Its historical records are curated static data in the repository; the optional AI features provide generated context and should not be treated as a replacement for primary sources or scholarly verification.

## Architecture overview

The original implementation was a single 1,848-line TSX file containing data, state management, business rules, API calls, and all JSX. It is now organized as a standard Vite + React + TypeScript application:

```text
history_app/
├── index.html
├── package.json
├── vite.config.ts
├── tailwind.config.js
├── postcss.config.js
├── tsconfig*.json
├── ARCHITECTURE.md
├── .env.example
├── islamic_history_dashboard_v1_0.tsx  # compatibility re-export
└── src/
    ├── main.tsx
    ├── styles.css
    ├── vite-env.d.ts
    ├── components/
    │   ├── IslamicHistoryDashboard.tsx  # compatibility re-export
    │   └── islamic-history/
    │       ├── IslamicHistoryDashboard.tsx
    │       ├── DashboardHeader.tsx
    │       ├── TimelineControls.tsx
    │       ├── LifespanChart.tsx
    │       ├── RegionGrid.tsx
    │       ├── RegionCard.tsx
    │       ├── ArchiveButtons.tsx
    │       ├── EntityDetailModal.tsx
    │       ├── AiChroniclePanel.tsx
    │       ├── ArchiveExplorerModal.tsx
    │       └── QaChatWidget.tsx
    ├── hooks/
    │   ├── useYearControl.ts
    │   ├── usePlayback.ts
    │   ├── useAiChronicle.ts
    │   └── useHistoricalQa.ts
    ├── constants/
    │   ├── eras.ts
    │   └── chart.ts
    ├── types/
    │   └── history.ts
    ├── data/
    │   └── historicalData.ts
    ├── lib/
    │   └── timeline.ts
    └── services/
        └── historicalAi.ts
```

### Runtime layers

1. **Application bootstrap** — `src/main.tsx` mounts the dashboard into the Vite `root` element and imports global Tailwind styles.
2. **Presentation and interaction** — `src/components/islamic-history/` contains focused visual components. The nested dashboard is a composition-only container; the root component remains a compatibility re-export.
3. **Stateful UI hooks** — `src/hooks/` owns year editing, playback, AI chronicle loading, and Q&A conversation state. Components receive typed values and callbacks rather than importing container state.
4. **Domain data and types** — `src/data/historicalData.ts` contains curated records, while `src/types/history.ts` defines the shared entity and response contracts.
5. **Domain calculations** — `src/lib/timeline.ts` and `src/lib/chart.ts` contain pure timeline and chart rules.
6. **External integration** — `src/services/historicalAi.ts` owns all Gemini request construction, response validation, and API error handling. Hooks manage loading state and fallback messages.
7. **Styling/build** — Tailwind is compiled by PostCSS and Vite bundles the React application for development or production.

## Main user flows

### Timeline exploration

The user can:

1. Enter a Gregorian year or drag the timeline slider.
2. Jump to a named historical era.
3. Play the timeline simulation at 1x, 2x, 5x, or 10x.
4. Inspect active powers and their lifecycle state.
5. Select a chart row, personality, battle, or regional card to open the detail modal.

The timeline state is coordinated by the dashboard container and its year/playback hooks. Playback advances the year until it reaches the selected range end, then stops automatically.

### Comparative regional view

The regional matrix groups information into:

- Al-Andalus & Maghreb
- Egypt & Africa
- Arab Heartland
- Anatolia & Balkans
- Persia & Central Asia
- South & SE Asia

For the selected year, each region displays active empires, active personalities, and battles within a small year window. This makes geographic overlap visible without requiring a separate route or page.

### Explorer

The explorer switches between:

- powers/dynasties,
- rulers and personalities,
- battles and campaigns.

It supports text search and regional filtering. Selecting a result reuses the same detail modal as the timeline and regional matrix, so there is one consistent inspection experience.

### AI chronicle and questions

The detail modal can request a structured chronicle with four sections:

1. Origin and rise
2. Territorial dynamics and geopolitics
3. Zenith and peak milestones
4. Decline, successors, and legacy

The chat drawer accepts free-form historical questions. Both features use the Gemini API through `src/services/historicalAi.ts`, with Google Search grounding enabled in the request payload.

AI features are optional. The app still builds and the static dashboard remains usable when no API key is configured. If an AI request fails, the UI shows a user-facing fallback message and clears its loading state.

## Data model

### Power

Represents an empire, dynasty, kingdom, or other political power. It includes:

- identity and region,
- active lifespan,
- optional peak/zenith range,
- historical description,
- predecessor and successor context,
- key battles,
- ruler intervals.

### Personality

Represents a prophet, ruler, scholar, jurist, hadith specialist, or Sufi personality. It includes an active lifetime, region, sub-area, and description.

### Battle

Represents a battle or campaign with its year, region, context, belligerents, leaders, outcome, and significance.

The three collections are intentionally kept separate because they have different display and filtering behavior. They share enough fields to be selected by the same detail-modal flow.

## State ownership

The dashboard container and focused hooks own transient UI state:

- selected year and editable year input,
- playback state and speed,
- active range,
- selected entity,
- explorer category, search, and region filter,
- chat messages and loading state (`useHistoricalQa`),
- selected-entity chronicle and loading state (`useAiChronicle`).

The data modules are immutable at runtime. Timeline calculations are pure functions and do not depend on React state, which keeps them reusable for future tests or additional views.

## Configuration and security

Copy `.env.example` to `.env.local` and set `VITE_GEMINI_API_KEY` to enable the AI features:

```text
VITE_GEMINI_API_KEY=your-key-here
```

Vite exposes `VITE_*` values to browser code. This means the key is not a server-side secret in this architecture. For production use, move the Gemini calls behind a server or serverless API route and keep the provider key there. Never commit `.env.local`.

## Development

```bash
npm install
npm run dev
```

To create a production bundle:

```bash
npm run build
npm run preview
```

The original `islamic_history_dashboard_v1_0.tsx` file now re-exports the modular dashboard so existing imports do not immediately break. New code should import from `src/components/IslamicHistoryDashboard.tsx` or the Vite entrypoint instead.

## Future module boundaries

The current refactor establishes the main boundaries without changing the user experience. If the dashboard continues to grow, the next safe extractions are:

- `TimelineControls` for playback, era presets, and year editing.
- `ComparativeLifespans` for the chart.
- `RegionalMatrix` for region cards.
- `EntityExplorer` for search/filter/archive behavior.
- `EntityDetailsModal` for selected-record presentation.
- `QuestionDrawer` for the AI conversation.

Those components should receive typed props and callbacks from the dashboard rather than reaching into shared global state. This keeps the current behavior stable while allowing individual visual areas to be tested and evolved independently.
