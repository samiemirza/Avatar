import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, type ThreeEvent, useThree } from "@react-three/fiber";
import { OrbitControls, useGLTF } from "@react-three/drei";
import type { OrbitControls as OrbitControlsImpl } from "three-stdlib";
import {
  Box3,
  BufferGeometry,
  Color,
  MathUtils,
  Object3D,
  PerspectiveCamera,
  type Material,
  Line,
  LineBasicMaterial,
  Vector3,
} from "three";
import type { OrganConfigEntry, ViewerModelStatus } from "../types/anatomy";
import { buildOrganLookup, resolveOrganFromObject } from "../utils/organUtils";
import { logSceneHierarchy } from "../utils/sceneDebug";

interface AnatomyViewerProps {
  modelPath: string;
  organs: OrganConfigEntry[];
  selectedOrganId: string | null;
  visibilityById: Record<string, boolean>;
  resetViewToken: number;
  onModelStatusChange: (status: ViewerModelStatus) => void;
  onSelectOrgan: (organId: string | null) => void;
}

interface CameraState {
  position: Vector3;
  target: Vector3;
  near: number;
  far: number;
}

interface ViewerGridMetrics {
  centerX: number;
  centerZ: number;
  y: number;
  size: number;
  divisions: number;
}

interface ZoomRequest {
  direction: -1 | 1;
  sequence: number;
}

interface SceneContentsProps extends AnatomyViewerProps {
  zoomRequest: ZoomRequest;
}

function ViewerFloorGrid({ metrics }: { metrics: ViewerGridMetrics }) {
  const axisLines = useMemo(() => {
    const halfSize = metrics.size / 2;
    const xGeometry = new BufferGeometry().setFromPoints([
        new Vector3(-halfSize, 0, 0),
        new Vector3(halfSize, 0, 0),
      ]);
    const zGeometry = new BufferGeometry().setFromPoints([
        new Vector3(0, 0, -halfSize),
        new Vector3(0, 0, halfSize),
      ]);
    const xMaterial = new LineBasicMaterial({ color: "#8b4a4a", transparent: true, opacity: 0.62 });
    const zMaterial = new LineBasicMaterial({ color: "#4f6890", transparent: true, opacity: 0.62 });

    return {
      x: new Line(xGeometry, xMaterial),
      z: new Line(zGeometry, zMaterial),
    };
  }, [metrics.size]);

  useEffect(() => {
    return () => {
      axisLines.x.geometry.dispose();
      axisLines.z.geometry.dispose();
      (axisLines.x.material as LineBasicMaterial).dispose();
      (axisLines.z.material as LineBasicMaterial).dispose();
    };
  }, [axisLines]);

  return (
    <group position={[metrics.centerX, metrics.y, metrics.centerZ]}>
      <gridHelper args={[metrics.size, metrics.divisions, "#555555", "#3c3c3c"]} />
      <primitive object={axisLines.x} />
      <primitive object={axisLines.z} />
    </group>
  );
}

function SceneContents({
  modelPath,
  organs,
  selectedOrganId,
  visibilityById,
  resetViewToken,
  zoomRequest,
  onModelStatusChange,
  onSelectOrgan,
}: SceneContentsProps) {
  const gltf = useGLTF(modelPath);
  const { camera, invalidate } = useThree();
  const controlsRef = useRef<OrbitControlsImpl | null>(null);
  const loggedHierarchyRef = useRef(false);
  const framedRef = useRef(false);
  const defaultCameraStateRef = useRef<CameraState | null>(null);
  const originalMaterialsRef = useRef(new Map<string, Material | Material[]>());
  const highlightedMaterialCacheRef = useRef(new WeakMap<Material, Material>());
  const accentColor = useMemo(() => new Color("#6C8EBF"), []);

  const sceneRoot = useMemo(() => gltf.scene, [gltf.scene]);
  const organLookup = useMemo(() => buildOrganLookup(sceneRoot, organs), [sceneRoot, organs]);
  const gridMetrics = useMemo<ViewerGridMetrics>(() => {
    const bounds = new Box3().setFromObject(sceneRoot);
    const size = bounds.getSize(new Vector3());
    const center = bounds.getCenter(new Vector3());
    const horizontalSize = Math.max(size.x, size.z, 2);
    const gridSize = Math.max(4, horizontalSize * 2.4);
    const cellSize = Math.max(0.25, gridSize / 24);

    return {
      centerX: center.x,
      centerZ: center.z,
      y: bounds.min.y - Math.max(size.y * 0.012, 0.02),
      size: gridSize,
      divisions: Math.max(16, Math.round(gridSize / cellSize)),
    };
  }, [sceneRoot]);

  const focusObject = useCallback(
    (object: Object3D, saveAsDefault: boolean) => {
      if (!(camera instanceof PerspectiveCamera)) {
        return;
      }

      const controls = controlsRef.current;
      if (!controls) {
        return;
      }

      const bounds = new Box3().setFromObject(object);
      if (bounds.isEmpty()) {
        return;
      }

      const size = bounds.getSize(new Vector3());
      const center = bounds.getCenter(new Vector3());
      const maxDim = Math.max(size.x, size.y, size.z);
      const fov = MathUtils.degToRad(camera.fov);
      const distance = (maxDim / (2 * Math.tan(fov / 2))) * 1.7;

      const currentDirection = camera.position.clone().sub(controls.target);
      const direction = currentDirection.lengthSq() > 0.0001 ? currentDirection.normalize() : new Vector3(1, 0.7, 1).normalize();
      const nextPosition = center.clone().add(direction.multiplyScalar(distance));
      const near = Math.max(0.01, maxDim / 100);
      const far = Math.max(1000, maxDim * 100);

      camera.position.copy(nextPosition);
      camera.near = near;
      camera.far = far;
      camera.updateProjectionMatrix();

      controls.target.copy(center);
      controls.update();

      if (saveAsDefault) {
        defaultCameraStateRef.current = {
          position: nextPosition.clone(),
          target: center.clone(),
          near,
          far,
        };
      }

      invalidate();
    },
    [camera, invalidate],
  );

  const getHighlightedMaterial = useCallback(
    (material: Material): Material => {
      const cached = highlightedMaterialCacheRef.current.get(material);
      if (cached) {
        return cached;
      }

      const cloned = material.clone();
      const tinted = cloned as Material & {
        color?: Color;
        emissive?: Color;
        emissiveIntensity?: number;
      };

      if (tinted.color instanceof Color) {
        tinted.color.lerp(accentColor, 0.35);
      }
      if (tinted.emissive instanceof Color) {
        tinted.emissive.lerp(accentColor, 0.2);
        tinted.emissiveIntensity = Math.max(tinted.emissiveIntensity ?? 0, 0.2);
      }
      cloned.needsUpdate = true;

      highlightedMaterialCacheRef.current.set(material, cloned);
      return cloned;
    },
    [accentColor],
  );

  const restoreAllMaterials = useCallback(() => {
    organLookup.allMeshes.forEach((mesh) => {
      const original = originalMaterialsRef.current.get(mesh.uuid);
      if (original) {
        mesh.material = original;
      }
    });
  }, [organLookup.allMeshes]);

  useEffect(() => {
    if (loggedHierarchyRef.current) {
      return;
    }
    logSceneHierarchy(sceneRoot);
    loggedHierarchyRef.current = true;
  }, [sceneRoot]);

  useEffect(() => {
    onModelStatusChange({
      loaded: true,
      foundIds: organLookup.foundIds,
      missingIds: organLookup.missing.map((entry) => entry.id),
    });
  }, [onModelStatusChange, organLookup.foundIds, organLookup.missing]);

  useEffect(() => {
    organLookup.allMeshes.forEach((mesh) => {
      if (!originalMaterialsRef.current.has(mesh.uuid)) {
        originalMaterialsRef.current.set(mesh.uuid, mesh.material);
      }
    });
  }, [organLookup.allMeshes]);

  useEffect(() => {
    organLookup.resolvedById.forEach((organ, id) => {
      organ.root.visible = visibilityById[id] ?? true;
    });
    invalidate();
  }, [organLookup.resolvedById, visibilityById, invalidate]);

  useEffect(() => {
    restoreAllMaterials();

    if (!selectedOrganId) {
      invalidate();
      return;
    }

    const selected = organLookup.resolvedById.get(selectedOrganId);
    if (!selected) {
      invalidate();
      return;
    }

    selected.meshes.forEach((mesh) => {
      const original = originalMaterialsRef.current.get(mesh.uuid);
      if (!original) {
        return;
      }
      if (Array.isArray(original)) {
        mesh.material = original.map((material) => getHighlightedMaterial(material));
      } else {
        mesh.material = getHighlightedMaterial(original);
      }
    });
    invalidate();
  }, [selectedOrganId, organLookup.resolvedById, restoreAllMaterials, getHighlightedMaterial, invalidate]);

  useEffect(() => {
    if (framedRef.current) {
      return;
    }
    focusObject(sceneRoot, true);
    framedRef.current = true;
  }, [focusObject, sceneRoot]);

  useEffect(() => {
    if (!selectedOrganId) {
      return;
    }
    const selected = organLookup.resolvedById.get(selectedOrganId);
    if (!selected || (visibilityById[selectedOrganId] ?? true) === false) {
      return;
    }
    focusObject(selected.root, false);
  }, [selectedOrganId, organLookup.resolvedById, visibilityById, focusObject]);

  useEffect(() => {
    if (resetViewToken < 1) {
      return;
    }
    const controls = controlsRef.current;
    const defaultState = defaultCameraStateRef.current;
    if (!(camera instanceof PerspectiveCamera) || !controls || !defaultState) {
      return;
    }

    camera.position.copy(defaultState.position);
    camera.near = defaultState.near;
    camera.far = defaultState.far;
    camera.updateProjectionMatrix();
    controls.target.copy(defaultState.target);
    controls.update();
    invalidate();
  }, [camera, invalidate, resetViewToken]);

  useEffect(() => {
    if (zoomRequest.sequence < 1) {
      return;
    }

    const controls = controlsRef.current;
    if (!(camera instanceof PerspectiveCamera) || !controls) {
      return;
    }

    const offset = camera.position.clone().sub(controls.target);
    const currentDistance = offset.length();
    if (currentDistance <= 0.0001) {
      return;
    }

    const nextDistance = MathUtils.clamp(
      currentDistance * (zoomRequest.direction === 1 ? 0.82 : 1.22),
      0.2,
      200,
    );

    camera.position.copy(controls.target).add(offset.normalize().multiplyScalar(nextDistance));
    controls.update();
    invalidate();
  }, [camera, invalidate, zoomRequest]);

  useEffect(() => {
    return () => {
      restoreAllMaterials();
    };
  }, [restoreAllMaterials]);

  const handlePointerDown = useCallback(
    (event: ThreeEvent<PointerEvent>) => {
      event.stopPropagation();
      const clickedOrganId = resolveOrganFromObject(event.object, organLookup.objectUuidToOrganId);
      if (!clickedOrganId) {
        onSelectOrgan(null);
        return;
      }
      if ((visibilityById[clickedOrganId] ?? true) === false) {
        return;
      }
      onSelectOrgan(clickedOrganId);
    },
    [onSelectOrgan, organLookup.objectUuidToOrganId, visibilityById],
  );

  return (
    <>
      <ambientLight intensity={0.45} />
      <hemisphereLight intensity={0.4} color="#ffffff" groundColor="#1f1f1f" />
      <directionalLight intensity={0.95} position={[6, 11, 8]} />
      <directionalLight intensity={0.45} position={[-6, 5, -4]} />
      <ViewerFloorGrid metrics={gridMetrics} />
      <group onPointerDown={handlePointerDown}>
        <primitive object={sceneRoot} />
      </group>
      <OrbitControls
        ref={controlsRef}
        makeDefault
        enableDamping
        dampingFactor={0.08}
        minDistance={0.2}
        maxDistance={200}
      />
    </>
  );
}

export default function AnatomyViewer(props: AnatomyViewerProps) {
  const [zoomRequest, setZoomRequest] = useState<ZoomRequest>({ direction: 1, sequence: 0 });

  const requestZoom = useCallback((direction: -1 | 1) => {
    setZoomRequest((current) => ({
      direction,
      sequence: current.sequence + 1,
    }));
  }, []);

  return (
    <div className="viewer-shell">
      <Canvas
        className="viewer-canvas"
        camera={{ position: [3, 2.5, 6], fov: 45, near: 0.01, far: 2000 }}
        onPointerMissed={() => props.onSelectOrgan(null)}
        gl={{ antialias: true }}
      >
        <color attach="background" args={["#424242"]} />
        <Suspense fallback={null}>
          <SceneContents key={props.modelPath} {...props} zoomRequest={zoomRequest} />
        </Suspense>
      </Canvas>

      <div className="avatar-zoom-controls" aria-label="Avatar zoom controls">
        <button type="button" className="avatar-zoom-button" onClick={() => requestZoom(1)} aria-label="Zoom in">
          +
        </button>
        <button type="button" className="avatar-zoom-button" onClick={() => requestZoom(-1)} aria-label="Zoom out">
          -
        </button>
      </div>
    </div>
  );
}

useGLTF.preload("/models/woman.glb");
useGLTF.preload("/models/man.glb");
