import type { Mesh, Object3D } from "three";
import type { OrganConfigEntry, ResolvedOrgan } from "../types/anatomy";

export interface OrganLookup {
  resolvedById: Map<string, ResolvedOrgan>;
  objectUuidToOrganId: Map<string, string>;
  allMeshes: Mesh[];
  foundIds: string[];
  missing: OrganConfigEntry[];
}

function isMeshLike(object: Object3D): object is Mesh {
  return (object as Mesh).isMesh === true;
}

interface NameIndex {
  exact: Map<string, Object3D[]>;
  normalized: Map<string, Object3D[]>;
}

function normalizeNodeName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[\s_-]+/g, "")
    .replace(/[^a-z0-9]/g, "");
}

function addToIndex(map: Map<string, Object3D[]>, key: string, object: Object3D): void {
  const existing = map.get(key);
  if (existing) {
    existing.push(object);
    return;
  }
  map.set(key, [object]);
}

function buildNameIndex(scene: Object3D): NameIndex {
  const exact = new Map<string, Object3D[]>();
  const normalized = new Map<string, Object3D[]>();

  scene.traverse((object) => {
    if (!object.name) {
      return;
    }
    const trimmed = object.name.trim();
    if (!trimmed) {
      return;
    }
    addToIndex(exact, trimmed, object);
    addToIndex(normalized, normalizeNodeName(trimmed), object);
  });

  return { exact, normalized };
}

function pickBestMatch(candidates: Object3D[] | undefined): Object3D | null {
  if (!candidates || candidates.length === 0) {
    return null;
  }
  if (candidates.length === 1) {
    return candidates[0];
  }

  const meshCandidate = candidates.find((candidate) => collectMeshes(candidate).length > 0);
  return meshCandidate ?? candidates[0];
}

function resolveOrganRoot(
  scene: Object3D,
  organ: OrganConfigEntry,
  nameIndex: NameIndex,
): Object3D | null {
  const searchNames = [organ.nodeName, ...(organ.nodeAliases ?? [])]
    .map((name) => name.trim())
    .filter((name) => name.length > 0);

  for (const searchName of searchNames) {
    const direct = scene.getObjectByName(searchName);
    if (direct) {
      return direct;
    }
  }

  for (const searchName of searchNames) {
    const exact = pickBestMatch(nameIndex.exact.get(searchName));
    if (exact) {
      return exact;
    }
  }

  for (const searchName of searchNames) {
    const normalized = normalizeNodeName(searchName);
    const normalizedMatch = pickBestMatch(nameIndex.normalized.get(normalized));
    if (normalizedMatch) {
      return normalizedMatch;
    }
  }

  for (const searchName of searchNames) {
    const normalizedSearch = normalizeNodeName(searchName);
    if (!normalizedSearch) {
      continue;
    }

    const looseCandidates: Object3D[] = [];
    nameIndex.normalized.forEach((objects, normalizedNodeName) => {
      if (
        normalizedNodeName.includes(normalizedSearch) ||
        normalizedSearch.includes(normalizedNodeName)
      ) {
        looseCandidates.push(...objects);
      }
    });

    const looseMatch = pickBestMatch(looseCandidates);
    if (looseMatch) {
      return looseMatch;
    }
  }

  return null;
}

export function collectMeshes(root: Object3D): Mesh[] {
  const meshes: Mesh[] = [];
  root.traverse((child) => {
    if (isMeshLike(child)) {
      meshes.push(child);
    }
  });
  return meshes;
}

export function buildOrganLookup(scene: Object3D, config: OrganConfigEntry[]): OrganLookup {
  const resolvedById = new Map<string, ResolvedOrgan>();
  const objectUuidToOrganId = new Map<string, string>();
  const allMeshes: Mesh[] = [];
  const missing: OrganConfigEntry[] = [];
  const foundIds: string[] = [];
  const nameIndex = buildNameIndex(scene);

  config.forEach((organ) => {
    const root = resolveOrganRoot(scene, organ, nameIndex);
    if (!root) {
      missing.push(organ);
      return;
    }

    const meshes = collectMeshes(root);
    resolvedById.set(organ.id, { config: organ, root, meshes });
    foundIds.push(organ.id);
    allMeshes.push(...meshes);

    root.traverse((child) => {
      objectUuidToOrganId.set(child.uuid, organ.id);
    });
  });

  return { resolvedById, objectUuidToOrganId, allMeshes, foundIds, missing };
}

export function resolveOrganFromObject(
  clickedObject: Object3D,
  objectUuidToOrganId: Map<string, string>,
): string | null {
  let current: Object3D | null = clickedObject;
  while (current) {
    const organId = objectUuidToOrganId.get(current.uuid);
    if (organId) {
      return organId;
    }
    current = current.parent;
  }
  return null;
}
