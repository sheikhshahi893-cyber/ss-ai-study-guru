import { Capacitor } from "@capacitor/core";

export const PRODUCTION_API_ORIGIN = "https://ai-assistant-660206054433.asia-southeast1.run.app";

/**
 * Resolves backend `/api/*` paths so web uses relative URLs while
 * Capacitor Android/iOS native builds route seamlessly to the live server.
 */
export function getApiUrl(path: string): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  if (typeof window !== "undefined" && Capacitor.isNativePlatform()) {
    return `${PRODUCTION_API_ORIGIN}${normalizedPath}`;
  }
  return normalizedPath;
}
