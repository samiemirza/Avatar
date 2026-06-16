import { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";

const countX = 100;
const countY = 55;
const count = countX * countY;
const gridWidth = 40;
const gridHeight = 22;
const jitter = 0.25;
const dragFactor = 0.055;

const vertexShader = `
  attribute vec3 aOffset;
  attribute float aRandom;
  attribute float aAngleOffset;

  uniform float uTime;
  uniform vec2 uMouse;

  varying vec2 vUv;
  varying vec3 vPos;
  varying float vSize;

  mat2 rotate2d(float angle) {
    float s = sin(angle);
    float c = cos(angle);
    return mat2(c, -s, s, c);
  }

  void main() {
    vec3 pos = aOffset;
    float driftSpeed = uTime * 0.15;

    pos.x += sin(driftSpeed + aOffset.y * 0.48 + aRandom * 6.28318) * 0.09;
    pos.y += cos(driftSpeed * 1.2 + aOffset.x * 0.38 + aAngleOffset) * 0.08;

    vec2 relToMouse = pos.xy - uMouse;
    float dist = length(relToMouse);
    float angleToMouse = atan(relToMouse.y, relToMouse.x);
    float noise = sin(angleToMouse * 3.0 + uTime * 0.42 + aRandom * 6.28318);
    float shapeFactor = noise * 0.5 + 0.5;

    float breathCycle = sin(uTime * 0.8);
    float currentRadius = 2.2 + breathCycle * 0.3 + shapeFactor * 0.5;
    float rimWidth = 1.8;
    float rimInfluence = smoothstep(rimWidth, 0.0, abs(dist - currentRadius));
    float pushAmt = (breathCycle * 0.5 + 0.5) * 0.5;

    vec2 direction = dist > 0.001 ? relToMouse / dist : vec2(0.0);
    pos.xy += direction * rimInfluence * pushAmt;
    pos.z += rimInfluence * 0.3;

    float baseSize = 0.012 + sin(uTime + pos.x) * 0.003;
    float activeSize = 0.055;
    float currentScale = baseSize + rimInfluence * activeSize;
    float stretch = rimInfluence * 0.02;

    vec2 transformed = position.xy;
    transformed.x *= currentScale * 1.9 + stretch;
    transformed.y *= currentScale * 0.64;
    transformed = rotate2d(angleToMouse) * transformed;

    vUv = uv;
    vPos = pos;
    vSize = rimInfluence;

    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos + vec3(transformed, 0.0), 1.0);
  }
`;

const fragmentShader = `
  precision highp float;

  uniform float uTime;

  varying vec2 vUv;
  varying vec3 vPos;
  varying float vSize;

  void main() {
    vec2 pos = vUv * 2.0 - 1.0;
    float d = pow(pow(abs(pos.x), 2.6) + pow(abs(pos.y), 2.6), 1.0 / 2.6);
    float alpha = 1.0 - smoothstep(0.8, 1.0, d);

    if (alpha < 0.01) {
      discard;
    }

    vec3 finalColor = vec3(1.0);
    float finalAlpha = alpha * mix(0.28, 0.95, vSize);

    gl_FragColor = vec4(finalColor, finalAlpha);
  }
`;

function MedusaeParticles() {
  const meshRef = useRef<THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial> | null>(
    null,
  );
  const targetMouse = useRef(new THREE.Vector2(0, 0));
  const currentMouse = useRef(new THREE.Vector2(0, 0));
  const centerMouse = useRef(new THREE.Vector2(0, 0));
  const hovering = useRef(true);
  const { viewport, size } = useThree();

  const geometry = useMemo(() => {
    const baseGeometry = new THREE.PlaneGeometry(1, 1);
    const instancedGeometry = new THREE.InstancedBufferGeometry();
    const offsets = new Float32Array(count * 3);
    const randoms = new Float32Array(count);
    const angles = new Float32Array(count);
    let index = 0;

    instancedGeometry.index = baseGeometry.index;
    instancedGeometry.attributes.position = baseGeometry.attributes.position;
    instancedGeometry.attributes.uv = baseGeometry.attributes.uv;

    for (let y = 0; y < countY; y += 1) {
      for (let x = 0; x < countX; x += 1) {
        const u = x / (countX - 1);
        const v = y / (countY - 1);
        const px = (u - 0.5) * gridWidth + (Math.random() - 0.5) * jitter;
        const py = (v - 0.5) * gridHeight + (Math.random() - 0.5) * jitter;

        offsets[index * 3] = px;
        offsets[index * 3 + 1] = py;
        offsets[index * 3 + 2] = 0;
        randoms[index] = Math.random();
        angles[index] = Math.random() * Math.PI * 2;
        index += 1;
      }
    }

    instancedGeometry.setAttribute("aOffset", new THREE.InstancedBufferAttribute(offsets, 3));
    instancedGeometry.setAttribute("aRandom", new THREE.InstancedBufferAttribute(randoms, 1));
    instancedGeometry.setAttribute("aAngleOffset", new THREE.InstancedBufferAttribute(angles, 1));
    instancedGeometry.instanceCount = count;

    return instancedGeometry;
  }, []);

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          uTime: { value: 0 },
          uMouse: { value: new THREE.Vector2(0, 0) },
          uResolution: { value: new THREE.Vector2(0, 0) },
        },
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
      }),
    [],
  );

  useEffect(() => {
    const handlePointerMove = (event: PointerEvent) => {
      hovering.current = true;
      targetMouse.current.set(
        (event.clientX / window.innerWidth - 0.5) * viewport.width,
        -(event.clientY / window.innerHeight - 0.5) * viewport.height,
      );
    };

    const handlePointerLeave = () => {
      hovering.current = false;
    };

    const handlePointerEnter = () => {
      hovering.current = true;
    };

    document.body.addEventListener("pointermove", handlePointerMove, { passive: true });
    document.body.addEventListener("mouseleave", handlePointerLeave);
    document.body.addEventListener("mouseenter", handlePointerEnter);

    return () => {
      document.body.removeEventListener("pointermove", handlePointerMove);
      document.body.removeEventListener("mouseleave", handlePointerLeave);
      document.body.removeEventListener("mouseenter", handlePointerEnter);
    };
  }, [viewport.height, viewport.width]);

  useEffect(() => {
    return () => {
      geometry.dispose();
      material.dispose();
    };
  }, [geometry, material]);

  useFrame((state) => {
    const mesh = meshRef.current;
    if (!mesh) {
      return;
    }

    const nextTarget = hovering.current ? targetMouse.current : centerMouse.current;
    currentMouse.current.x += (nextTarget.x - currentMouse.current.x) * dragFactor;
    currentMouse.current.y += (nextTarget.y - currentMouse.current.y) * dragFactor;

    mesh.material.uniforms.uTime.value = state.clock.elapsedTime;
    mesh.material.uniforms.uMouse.value.copy(currentMouse.current);
    mesh.material.uniforms.uResolution.value.set(size.width, size.height);
  });

  return <mesh ref={meshRef} geometry={geometry} material={material} />;
}

export default function AuthParticleField() {
  return (
    <Canvas
      className="auth-particle-canvas"
      camera={{ position: [0, 0, 5] }}
      gl={{ antialias: true, alpha: false, powerPreference: "high-performance" }}
      dpr={[1, 1.5]}
    >
      <color attach="background" args={["#000000"]} />
      <MedusaeParticles />
    </Canvas>
  );
}
