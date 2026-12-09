export interface GoogleMapsRuntimeConfig {
  apiKey: string;
  mapId: string;
  hasApiKey: boolean;
  hasMapId: boolean;
}

export type MapFailureReason = 'MISSING_KEY' | 'AUTH_FAILURE' | 'LOAD_ERROR' | 'OFFLINE';

declare global {
  interface Window {
    gm_authFailure?: () => void;
    __CIVIC_MOCK_MAPS__?: boolean;
    __CIVIC_MOCK_MAP_FAILURE__?: MapFailureReason;
  }
}

export function getGoogleMapsConfig(): GoogleMapsRuntimeConfig {
  const apiKey = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim();
  const mapId = (import.meta.env.VITE_GOOGLE_MAPS_MAP_ID ?? '').trim();
  return {
    apiKey,
    mapId,
    hasApiKey: apiKey.length > 0,
    hasMapId: mapId.length > 0,
  };
}

export function isMockMapsMode(): boolean {
  if (typeof window === 'undefined') return false;
  return window.__CIVIC_MOCK_MAPS__ === true;
}

export function getForcedMapFailure(): MapFailureReason | null {
  if (typeof window === 'undefined') return null;
  return window.__CIVIC_MOCK_MAP_FAILURE__ ?? null;
}

const authFailureListeners = new Set<() => void>();
let globalAuthFailureTripped = false;
let gmAuthHookInstalled = false;
let previousGmAuthFailure: (() => void) | undefined;

export function installGmAuthFailureHook(): void {
  if (typeof window === 'undefined' || gmAuthHookInstalled) return;
  gmAuthHookInstalled = true;
  previousGmAuthFailure = window.gm_authFailure;
  window.gm_authFailure = () => {
    globalAuthFailureTripped = true;
    for (const cb of authFailureListeners) cb();
    previousGmAuthFailure?.();
  };
}

export function subscribeGmAuthFailure(listener: () => void): () => void {
  installGmAuthFailureHook();
  authFailureListeners.add(listener);
  return () => {
    authFailureListeners.delete(listener);
  };
}

export function isAuthFailureActive(): boolean {
  return globalAuthFailureTripped;
}

export function resetMapFailureStateForTests(): void {
  globalAuthFailureTripped = false;
}
