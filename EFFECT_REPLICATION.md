# BreathDearMedusae Effect Replication Guide

This file documents everything needed to recreate the current effect in this
repo: a fullscreen white React Three Fiber canvas containing a procedural,
breathing, mouse-reactive particle field. The visual is built entirely from
instanced planes and custom GLSL shaders. There are no required image, video,
model, or texture assets.

## Visual Summary

- Full viewport WebGL canvas on a white background.
- Camera at `[0, 0, 5]`.
- `5,500` instanced rectangular particles arranged in a wide jittered grid.
- Each particle is a tiny rounded rectangle made from a `PlaneGeometry(1, 1)`.
- A soft circular "halo" follows the pointer with weighted drag.
- The halo breathes in and out over time, pushing nearby particles outward.
- Particles rotate radially so they point away from the halo center.
- Idle particles are near black with low opacity.
- Active halo particles grow, become more opaque, and shift through blue, red,
  and yellow color zones.

## Exact Stack

Use the lockfile in this repo when possible. The current installed versions are:

```text
react 19.2.4
react-dom 19.2.4
three 0.182.0
@react-three/fiber 9.5.0
@react-three/drei 10.7.7
vite 7.3.3
@vitejs/plugin-react 5.1.2
```

The declared dependency ranges in `package.json` are:

```json
{
  "dependencies": {
    "@react-three/drei": "^10.7.7",
    "@react-three/fiber": "^9.5.0",
    "@types/three": "^0.182.0",
    "react": "^19.2.0",
    "react-dom": "^19.2.0",
    "three": "^0.182.0"
  },
  "devDependencies": {
    "@vitejs/plugin-react": "^5.1.1",
    "vite": "^7.2.4",
    "eslint": "^9.39.1"
  }
}
```

## Required Files

To replicate the effect, recreate these files and keep the relationships the
same:

```text
index.html
vite.config.js
package.json
src/main.jsx
src/index.css
src/App.jsx
src/assets/medusae.jsx
```

`src/assets/react.svg` and `public/vite.svg` are not part of the effect.

## Runtime Setup

Install and run:

```bash
npm install
npm run dev
```

Build:

```bash
npm run build
```

## HTML Entry

The page needs a root element and the Vite module script:

```html
<div id="root"></div>
<script type="module" src="/src/main.jsx"></script>
```

The viewport meta tag is also required for correct mobile sizing:

```html
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
```

## React Entry

`src/main.jsx` mounts the app into `#root`:

```jsx
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
```

## Fullscreen CSS

The fullscreen effect depends on removing all default page spacing and hiding
overflow:

```css
:root {
  font-family: 'Inter', system-ui, Avenir, Helvetica, Arial, sans-serif;
  line-height: 1.5;
  font-weight: 400;
  color-scheme: light;
  font-synthesis: none;
  text-rendering: optimizeLegibility;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

html,
body,
#root {
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 0;
  overflow: hidden;
  background-color: #ffffff;
}

body {
  display: block;
}
```

## Canvas Setup

`src/App.jsx` must render a full viewport `Canvas` with a white background and
the camera positioned at z `5`:

```jsx
import { Canvas } from '@react-three/fiber';
import Particles from './assets/medusae';
import './App.css';

function App() {
  return (
    <div style={{ width: "100vw", height: "100vh", background: "#ffffff" }}>
      <Canvas camera={{ position: [0, 0, 5] }}>
        <color attach="background" args={["#ffffff"]} />
        <Particles />
      </Canvas>
    </div>
  );
}

export default App;
```

## Particle System Architecture

The entire effect lives in `src/assets/medusae.jsx`.

Core imports:

```jsx
import { useRef, useMemo, useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
```

The component uses:

- `useThree()` to read the viewport size for pointer mapping.
- `useMemo()` to create one shared plane geometry.
- `THREE.ShaderMaterial` for custom GLSL movement and color.
- `THREE.InstancedBufferAttribute` for per-particle offsets and randomness.
- `useFrame()` to update `uTime` and smoothly move `uMouse`.

## Required Particle Constants

These values define the density, spread, and feel. Changing them changes the
effect.

```jsx
const countX = 100;
const countY = 55;
const count = countX * countY;

const geometry = new THREE.PlaneGeometry(1, 1);

const gridWidth = 40;
const gridHeight = 22;
const jitter = 0.25;
```

This produces:

```text
100 columns * 55 rows = 5,500 particles
```

The grid is much wider than the camera view, which keeps the screen full during
movement and resizing.

## Required Uniforms

The shader uses three uniforms:

```jsx
const uniforms = {
  uTime: { value: 0 },
  uMouse: { value: new THREE.Vector2(0, 0) },
  uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) }
};
```

Important:

- `uTime` drives all breathing, flow, z movement, and color shifting.
- `uMouse` is the world-space halo center, not raw screen pixels.
- `uResolution` exists in the material setup but is not currently used by the
  shaders.

## Instanced Attributes

The geometry needs these attributes:

```jsx
meshRef.current.geometry.setAttribute(
  'aOffset',
  new THREE.InstancedBufferAttribute(offsets, 3)
);

meshRef.current.geometry.setAttribute(
  'aRandom',
  new THREE.InstancedBufferAttribute(randoms, 1)
);

meshRef.current.geometry.setAttribute(
  'aAngleOffset',
  new THREE.InstancedBufferAttribute(angles, 1)
);
```

Only `aOffset` is visually essential in the current shader. `aRandom` is
declared but unused. `aAngleOffset` is populated but not declared in the active
shader. Keep them if you want the recreated code to match this repo exactly.

## Particle Placement

Use a centered grid with slight random jitter:

```jsx
for (let y = 0; y < countY; y++) {
  for (let x = 0; x < countX; x++) {
    const u = x / (countX - 1);
    const v = y / (countY - 1);

    let px = (u - 0.5) * gridWidth;
    let py = (v - 0.5) * gridHeight;

    px += (Math.random() - 0.5) * jitter;
    py += (Math.random() - 0.5) * jitter;

    offsets[i * 3] = px;
    offsets[i * 3 + 1] = py;
    offsets[i * 3 + 2] = 0;

    randoms[i] = Math.random();
    angles[i] = Math.random() * Math.PI * 2;
    i++;
  }
}
```

Note: because this uses `Math.random()`, each mount has slightly different
particle jitter. The behavior is the same, but the exact static particle layout
is not pixel-identical between reloads. Use a seeded random function only if
pixel-repeatable placement is required.

## Vertex Shader Behavior

The vertex shader is responsible for the "breathing medusa" motion.

Required stages:

1. Start from each particle instance offset.
2. Add slow sine/cosine drift so the grid never sits still.
3. Compute vector and distance from the smoothed mouse/halo center.
4. Use noise and a sine breath cycle to create an organic halo radius.
5. Use `smoothstep()` to create a soft ring influence around that radius.
6. Push ring particles outward.
7. Add slight z movement to active ring particles.
8. Scale active particles larger.
9. Rotate all particles radially toward the mouse field.

Key values:

```glsl
float driftSpeed = uTime * 0.15;

float breathCycle = sin(uTime * 0.8);
float currentRadius = 2.2 + breathCycle * 0.3 + (shapeFactor * 0.5);

float rimWidth = 1.8;
float rimInfluence = smoothstep(rimWidth, 0.0, abs(dist - currentRadius));

float pushAmt = (breathCycle * 0.5 + 0.5) * 0.5;

float baseSize = 0.012 + (sin(uTime + pos.x) * 0.003);
float activeSize = 0.055;
float currentScale = baseSize + (rimInfluence * activeSize);

float stretch = rimInfluence * 0.02;
```

The radial orientation comes from:

```glsl
float angleToMouse = atan(relToMouse.y, relToMouse.x);
float targetAngle = angleToMouse;
transformed.xy = rotate2d(targetAngle) * transformed.xy;
```

## Fragment Shader Behavior

The fragment shader controls the rounded rectangle shape, alpha, and color.

Required stages:

1. Convert square plane UVs into a superellipse mask.
2. Discard transparent fragments.
3. Define idle black and active Google-like blue, red, yellow colors.
4. Create animated color zones from particle position and `uTime`.
5. Mix idle black into active colors based on `vSize`.
6. Increase alpha on active ring particles.

Key values:

```glsl
float d = pow(pow(pos.x, 2.6) + pow(pos.y, 2.6), 1.0 / 2.6);
float alpha = 1.0 - smoothstep(0.8, 1.0, d);

vec3 black = vec3(0.08, 0.08, 0.1);
vec3 cBlue = vec3(0.26, 0.52, 0.96);
vec3 cRed = vec3(0.92, 0.26, 0.21);
vec3 cYellow = vec3(0.98, 0.73, 0.01);

float t = uTime * 1.2;
float p1 = sin(vPos.x * 0.8 + t);
float p2 = sin(vPos.y * 0.8 + t * 0.8 + p1);

vec3 finalColor = mix(black, activeColor, smoothstep(0.1, 0.8, vSize));
float finalAlpha = alpha * mix(0.4, 0.95, vSize);
```

## Material Settings

The shader material must be transparent and avoid depth writing:

```jsx
new THREE.ShaderMaterial({
  uniforms,
  vertexShader,
  fragmentShader,
  transparent: true,
  depthWrite: false,
})
```

`depthWrite: false` prevents overlapping transparent particles from cutting
into each other visually.

## Mouse Interaction

The pointer is mapped from normalized React Three Fiber pointer coordinates into
world-space viewport coordinates:

```jsx
targetX = (pointer.x * viewport.width) / 2;
targetY = (pointer.y * viewport.height) / 2;
```

The halo follows the pointer with weighted drag:

```jsx
const dragFactor = 0.055;

current.x += (targetX - current.x) * dragFactor;
current.y += (targetY - current.y) * dragFactor;
```

This low drag factor is important. It creates the heavy, delayed feel. Higher
values make the halo feel snappier and less fluid.

When the pointer leaves the document body, the target returns to the center:

```jsx
const hovering = useRef(true);

document.body.addEventListener("mouseleave", () => (hovering.current = false));
document.body.addEventListener("mouseenter", () => (hovering.current = true));
```

## Exact Feel Checklist

Keep these values if you want the same effect:

```text
Canvas background: #ffffff
Camera position: [0, 0, 5]
Particle count: 100 x 55
Grid spread: 40 x 22
Grid jitter: 0.25
Drift speed: uTime * 0.15
Breath speed: sin(uTime * 0.8)
Base radius: 2.2
Radius breath amount: 0.3
Noise radius amount: 0.5
Rim width: 1.8
Max push amount: 0.5
Z float amount: 0.3
Base particle size: 0.012
Base size shimmer: 0.003
Active size addition: 0.055
Stretch amount: 0.02
Pointer drag factor: 0.055
Color shift speed: uTime * 1.2
Color zone frequency: 0.8
Idle alpha: 0.4
Active alpha: 0.95
```

## Files To Copy For The Same Effect

If recreating this in another Vite React app, copy these files first:

- `src/assets/medusae.jsx`
- `src/App.jsx`
- `src/index.css`

Then install:

```bash
npm install react react-dom three @react-three/fiber @react-three/drei
npm install -D vite @vitejs/plugin-react
```

Finally, make sure the app root is full height and the `Canvas` is allowed to
fill `100vw` by `100vh`.

## Common Changes That Break The Match

- Changing the camera z position alters apparent particle scale and halo size.
- Changing `gridWidth` or `gridHeight` changes density and edge coverage.
- Removing `depthWrite: false` makes transparent particles layer incorrectly.
- Increasing `dragFactor` removes the weighted, floating pointer feel.
- Reducing `rimWidth` makes the halo sharper and less soft.
- Removing the superellipse mask makes particles square instead of pill-like.
- Using a dark canvas background changes the perceived opacity and color mix.
- Removing the slow drift makes the field look like a static grid.

