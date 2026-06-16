# Avatar

Avatar v1.0 is a local React prototype for exploring anatomy `.glb` models in a browser. It loads male and female 3D anatomy models, lets a signed-in user select organs from the scene or sidebar, and provides visibility controls for reviewing individual organ groups.

The project is intended as an interactive model-inspection workspace rather than a production medical application.

## Features

- Local login and sign-up flow with browser-stored sessions.
- Female and male anatomy model switcher.
- Three.js-powered 3D viewer with orbit controls, zoom buttons, automatic framing, and reset view.
- Sidebar organ list with search, selection, visibility toggles, show all, hide all, and isolate selected.
- Organ highlighting when selected from the sidebar or directly in the 3D model.
- GLB node resolution with aliases so different model node names can map to the same organ.
- Missing-node status warnings when configured organs are not found in the active model.
- Browser console helper that logs the loaded GLB hierarchy for easier node-name mapping.

## Tech Stack

- Vite
- React
- TypeScript
- Three.js
- `@react-three/fiber`
- `@react-three/drei`

## Project Structure

```text
public/models/
  man.glb
  woman.glb
src/
  App.tsx                         App shell, auth gate, model selection, shared state
  auth/localAuth.ts               Local browser auth/session helper
  components/AnatomyViewer.tsx    3D scene, camera framing, selection, highlighting
  components/ControlPanel.tsx     Sidebar controls and organ list
  config/organs.ts                Organ labels, node names, and aliases
  hooks/useOrganVisibility.ts     Visibility and isolate-state logic
  utils/organUtils.ts             GLB node lookup helpers
  utils/sceneDebug.ts             Console hierarchy logging
```

## Install

```bash
npm install
```

## Run Locally

```bash
npm run dev
```

Vite will print the local development URL in the terminal, usually `http://localhost:5173/`.

## Build

```bash
npm run build
npm run preview
```

`npm run build` runs TypeScript validation and creates a production build. `npm run preview` serves the built app locally for a final check.

## Model Files

The viewer currently expects these files:

- `public/models/woman.glb`
- `public/models/man.glb`

To replace a model, copy the new `.glb` file to the matching path. For example:

```bash
cp new_woman.glb public/models/woman.glb
```

If you add more model types, update `MODEL_PATH_BY_TYPE` in `src/App.tsx` and extend the model selector UI in `src/components/ControlPanel.tsx`.

## Organ Mapping

Organ configuration lives in `src/config/organs.ts`.

Each entry can include:

- `id`: stable internal identifier used by state and selection logic.
- `label`: human-friendly name shown in the sidebar.
- `nodeName`: primary GLB node name to resolve.
- `nodeAliases`: optional fallback node names for alternate models or naming conventions.

Keep `nodeName` and aliases exactly as they appear in the GLB hierarchy, including spaces, capitalization, and model-specific misspellings. If a configured organ cannot be resolved, the app continues running and marks that organ as missing in the sidebar.

## Viewer Behavior

- Selecting an organ row highlights that organ and focuses the camera on it.
- Clicking a visible organ mesh in the 3D scene selects the corresponding sidebar row.
- Clicking empty canvas clears the current selection.
- Visibility checkboxes show or hide configured organ roots.
- `Show All` and `Hide All` update every configured organ.
- `Isolate Selected` stores the previous visibility state, shows only the selected organ, and can restore the prior state.
- `Reset View` returns the camera to the default framed view for the active model.

## Local Authentication

Authentication is implemented in `src/auth/localAuth.ts` for prototype use only. User records, password hashes, and session tokens are stored in `localStorage`, and JWT signing uses a client-side secret. This is useful for demonstrating an authenticated flow locally, but it is not secure enough for production.

For a production deployment, replace this with a server-backed authentication system and move credentials, token signing, and user storage off the client.

## Debugging GLB Nodes

When a model loads, the app logs a truncated scene hierarchy in the browser console:

```text
[Anatomy] GLB hierarchy (truncated by depth/line limits)
```

Use that output to find exact node names, then update `src/config/organs.ts` as needed.
