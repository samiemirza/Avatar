import type { Mesh, Object3D } from "three";

export interface OrganConfigEntry {
  id: string;
  label: string;
  nodeName: string;
  nodeAliases?: string[];
}

export interface ResolvedOrgan {
  config: OrganConfigEntry;
  root: Object3D;
  meshes: Mesh[];
}

export interface ViewerModelStatus {
  loaded: boolean;
  foundIds: string[];
  missingIds: string[];
}
