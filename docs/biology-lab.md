# Biology Virtual Laboratory

A browser-only 3D biology and medical lab for students at `/student/biology-lab`. It starts no container and uses no tokens.

## Two laboratories, one engine

| Lab | Address | Holds |
| --- | --- | --- |
| Human Biology | `/student/biology-lab` | body, organs, organ diseases, human cells, blood, tissue, physiology, operations |
| Microbiology | `/student/microbiology-lab` | microorganisms, infections, staining, culture, identification, molecular methods |

`backend/biology/data/labs.js` decides where each item belongs, by category, with a few exceptions by slug. A category it does not
know is shown in both labs. `vlab_admin/src/lib/virtual-labs.ts` sends a container-free lab row to one of them by its name.

## The student's path

Dashboard and menu follow the same order: Learn (lessons), Explore (3D models), Practise (experiments and tools).

- `flow.ts` works out lesson and experiment progress and the next lesson. Experiment progress comes from the API. A lesson is done when its
  experiments are done. A lesson without experiments is done once opened, and that is kept in this browser only (localStorage, per user).
- `lessons.tsx` holds the lesson list, the lesson page (Read, Explore, Practise) and the bar above an activity opened from a lesson.
- An unfinished experiment opens at the step the student had reached. Its simulation starts fresh unless a saved session is opened.

## Where things are

| Part | Location |
| --- | --- |
| Page and views | `vlab_admin/src/features/biology/` (`index.tsx` is the shell) |
| Route | `vlab_admin/src/routes/_authenticated/student/biology-lab/` |
| Simulation engines (plain JS, no DOM) | `backend/biology/engines/`, imported in the browser as `@biology/engines/*` |
| Experiments, operations, instruments data | `backend/biology/data/` |
| Saved sessions API | `backend/handlers/biology.js` → `biology/services` → `biology/repositories` |
| Catalogue card | `backend/biology/services/catalogue.js` |
| 3D models | `vlab_admin/public/glb_biology/`, licences in its `MODEL_SOURCES.md` |

URL: `?view=body|organs|diseases|experiments|operations|instruments|saved&id=<id>&disease=<id>`.

## Saved sessions: one-time setup

```
cd backend
node scripts/create_biology_tables.mjs
```

This adds one MySQL table, `biology_saved_sessions` (`database/schema/010_biology_lab.sql`). It changes no existing table and is not run at startup.
Until it exists the API answers 503 and the page keeps sessions in the student's browser, and says so.

## Adding a 3D model

1. Put the `.glb` in `public/glb_biology/`.
2. Run `node scripts/biology-manifest.mjs` in `vlab_admin`.
3. An organ marked `missing` in `organs/catalogue.ts` switches to the file named in `expects`
   (`rib-cage.glb`, `male-reproductive.glb`, `female-reproductive.glb`) with no code change.

## How it works

- Every organ is scaled so its largest side is 2 and centred. Landmark, lesion and tool positions use that space.
- The supplied GLBs have no animations or disease variants. `scene/tissue.ts` adds heartbeat, breathing and lesions to the
  organ's own material in the shader, so the original textures stay.
- Live simulation state is `runtime.sim` (outside React). `tick` refreshes the readouts about 7 times a second.
- Copy arrays before giving them to Recharts (`rows()`): Recharts freezes its input, which would stop the simulation.
- Labels use `scene/labels.tsx`, not drei's `<Html>`, which throws when a canvas with labels closes.

Tests: `node --experimental-test-module-mocks --test test/unit/biology-lab.test.mjs` in `backend`.
