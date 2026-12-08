import type { Unsubscribe } from "./location";

export interface TileStore {
  getTile(pack: string, z: number, x: number, y: number): Promise<Uint8Array | null>;
}

export interface PackChunkRef {
  index: number;
  bytes: number;
  sha256: string;
}
export interface PackManifest {
  id: string;
  version: string;
  sources: Record<string, string>;
  chunks: PackChunkRef[];
}
export interface PackSource {
  manifest(id: string): Promise<PackManifest>;
  chunk(id: string, index: number): Promise<Uint8Array>;
}

export interface SyncStatus {
  state: "off" | "idle" | "syncing" | "error";
  detail?: string;
}
export interface BackendPort {
  syncStatus(): SyncStatus;
  onSyncStatus(cb: (s: SyncStatus) => void): Unsubscribe;
}
