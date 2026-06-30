/**
 * Mapbox utility helpers.
 */

import { NZ_BOUNDS } from '@/types';

/**
 * Get the NZ bounding box as a string for the Mapbox Geocoding API.
 */
export function getNZBoundsString(): string {
  return NZ_BOUNDS.join(',');
}

/**
 * Build a Mapbox Geocoding API URL for forward geocoding.
 */
export function geocodeUrl(query: string): string {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  const bounds = getNZBoundsString();
  const encoded = encodeURIComponent(query);
  return `https://api.mapbox.com/geocoding/v5/mapbox.places/${encoded}.json?country=NZ&bbox=${bounds}&access_token=${token}`;
}

/**
 * Build a Mapbox Geocoding API URL for reverse geocoding.
 */
export function reverseGeocodeUrl(lng: number, lat: number): string {
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  return `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json?types=place,locality,neighborhood&access_token=${token}`;
}

/**
 * Default map centre coordinates (Wellington, NZ).
 */
export const DEFAULT_MAP_CENTER: [number, number] = [174.7762, -41.2865];
export const DEFAULT_ZOOM = 5;
export const MAX_RADIUS_SEARCH_KM = 200;
export const DEFAULT_RADIUS_KM = 50;