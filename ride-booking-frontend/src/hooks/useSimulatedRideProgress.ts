import { useEffect, useMemo, useState } from "react";
import { locationService } from "@/services/location.service";

interface LatLng {
  lat: number;
  lng: number;
}

interface UseSimulatedRideProgressOptions {
  bookingId?: string | number;
  status?: string;
  pickup?: LatLng | null;
  dropoff?: LatLng | null;
  distanceKm?: number;
  durationMinutes?: number;
}

interface SimulatedRideProgressResult {
  routeCoords: [number, number][];
  simulatedDriverPos: LatLng | null;
  remainingDistanceKm: number | undefined;
  remainingMinutes: number | undefined;
  progressPercent: number;
  arrivedAtDestination: boolean;
}

function buildFallbackLine(pickup: LatLng, dropoff: LatLng, steps = 24): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    pts.push([
      pickup.lat + (dropoff.lat - pickup.lat) * t,
      pickup.lng + (dropoff.lng - pickup.lng) * t,
    ]);
  }
  return pts;
}

function interpolateAlongPolyline(coords: [number, number][], t: number): LatLng | null {
  if (coords.length === 0) return null;
  if (coords.length === 1 || t <= 0) return { lat: coords[0][0], lng: coords[0][1] };
  if (t >= 1) {
    const last = coords[coords.length - 1];
    return { lat: last[0], lng: last[1] };
  }

  const segLengths: number[] = [];
  let totalLength = 0;
  for (let i = 0; i < coords.length - 1; i++) {
    const dLat = coords[i + 1][0] - coords[i][0];
    const dLng = coords[i + 1][1] - coords[i][1];
    const len = Math.hypot(dLat, dLng);
    segLengths.push(len);
    totalLength += len;
  }

  if (totalLength === 0) return { lat: coords[0][0], lng: coords[0][1] };

  let target = t * totalLength;
  for (let i = 0; i < segLengths.length; i++) {
    const segLen = segLengths[i];
    if (target <= segLen || i === segLengths.length - 1) {
      const localT = segLen > 0 ? Math.min(1, Math.max(0, target / segLen)) : 0;
      const [lat1, lng1] = coords[i];
      const [lat2, lng2] = coords[i + 1];
      return {
        lat: lat1 + (lat2 - lat1) * localT,
        lng: lng1 + (lng2 - lng1) * localT,
      };
    }
    target -= segLen;
  }

  const last = coords[coords.length - 1];
  return { lat: last[0], lng: last[1] };
}

export function useSimulatedRideProgress({
  bookingId,
  status,
  pickup,
  dropoff,
  distanceKm,
  durationMinutes,
}: UseSimulatedRideProgressOptions): SimulatedRideProgressResult {
  const [routeCoords, setRouteCoords] = useState<[number, number][]>([]);
  const [routeDistanceKm, setRouteDistanceKm] = useState<number | undefined>(distanceKm);
  const [routeDurationMin, setRouteDurationMin] = useState<number | undefined>(durationMinutes);
  const [progress, setProgress] = useState(0);

  const pickupLat = pickup?.lat;
  const pickupLng = pickup?.lng;
  const dropoffLat = dropoff?.lat;
  const dropoffLng = dropoff?.lng;

  // Fetch actual road route polyline once pickup & dropoff are available
  useEffect(() => {
    if (
      pickupLat == null ||
      pickupLng == null ||
      dropoffLat == null ||
      dropoffLng == null
    ) {
      setRouteCoords([]);
      return;
    }

    let cancelled = false;
    const p: LatLng = { lat: pickupLat, lng: pickupLng };
    const d: LatLng = { lat: dropoffLat, lng: dropoffLng };

    const fetchOsrmRoadPolyline = async (): Promise<[number, number][] | null> => {
      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${p.lng},${p.lat};${d.lng},${d.lat}?overview=full&geometries=geojson`;
        const resp = await fetch(url);
        if (!resp.ok) return null;
        const json = (await resp.json()) as {
          routes?: Array<{
            geometry?: { coordinates?: [number, number][] };
          }>;
        };
        const coords = json.routes?.[0]?.geometry?.coordinates;
        if (coords && coords.length > 2) {
          // GeoJSON is [lng, lat]; Leaflet Polyline expects [lat, lng]
          return coords.map(([lng, lat]) => [lat, lng]);
        }
      } catch {
        // ignore network errors
      }
      return null;
    };

    locationService
      .calculateRoute({
        pickup_latitude: p.lat,
        pickup_longitude: p.lng,
        dropoff_latitude: d.lat,
        dropoff_longitude: d.lng,
      })
      .then(async (res) => {
        if (cancelled) return;
        const pts = res.data?.polyline ?? res.data?.geometry;
        if (pts && pts.length > 4) {
          setRouteCoords(pts);
        } else {
          const osrmPts = await fetchOsrmRoadPolyline();
          if (!cancelled) {
            setRouteCoords(osrmPts ?? (pts && pts.length > 1 ? pts : buildFallbackLine(p, d)));
          }
        }
        if (res.data?.distance_km && !distanceKm) {
          setRouteDistanceKm(res.data.distance_km);
        }
        if (res.data?.duration_minutes && !durationMinutes) {
          setRouteDurationMin(res.data.duration_minutes);
        }
      })
      .catch(async () => {
        const osrmPts = await fetchOsrmRoadPolyline();
        if (!cancelled) {
          setRouteCoords(osrmPts ?? buildFallbackLine(p, d));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [pickupLat, pickupLng, dropoffLat, dropoffLng, distanceKm, durationMinutes]);

  const totalDistance = distanceKm ?? routeDistanceKm;
  const totalDuration = durationMinutes ?? routeDurationMin;

  // Animate travel progress along route while status === "in_progress"
  useEffect(() => {
    const storageKey = bookingId ? `rydr_trip_sim_start_${bookingId}` : null;

    if (status === "completed" || status === "cancelled") {
      if (storageKey) {
        try {
          sessionStorage.removeItem(storageKey);
        } catch {
          // ignore
        }
      }
      setProgress(status === "completed" ? 1 : 0);
      return;
    }

    if (status !== "in_progress") {
      setProgress(0);
      return;
    }

    let startMs = Date.now();
    if (storageKey) {
      try {
        const stored = sessionStorage.getItem(storageKey);
        if (stored && !Number.isNaN(Number(stored))) {
          startMs = Number(stored);
        } else {
          sessionStorage.setItem(storageKey, String(startMs));
        }
      } catch {
        // ignore storage errors
      }
    }

    // Smooth demo-friendly travel duration (45s–90s) scaled by trip duration
    const simDurationMs = Math.min(
      Math.max((totalDuration ?? 4) * 10000, 45000),
      90000
    );

    const tick = () => {
      const elapsed = Date.now() - startMs;
      const next = Math.min(1, Math.max(0, elapsed / simDurationMs));
      setProgress(next);
    };

    tick();
    const timer = setInterval(tick, 500);
    return () => clearInterval(timer);
  }, [bookingId, status, totalDuration]);

  const simulatedDriverPos = useMemo(() => {
    if (status !== "in_progress") return null;
    return interpolateAlongPolyline(routeCoords, progress);
  }, [routeCoords, progress, status]);

  const remainingDistanceKm =
    status === "in_progress" && totalDistance !== undefined
      ? Math.max(0, Number((totalDistance * (1 - progress)).toFixed(1)))
      : totalDistance;

  const remainingMinutes =
    status === "in_progress" && totalDuration !== undefined
      ? Math.max(0, Math.ceil(totalDuration * (1 - progress)))
      : totalDuration;

  return {
    routeCoords,
    simulatedDriverPos,
    remainingDistanceKm,
    remainingMinutes,
    progressPercent: Math.round(progress * 100),
    arrivedAtDestination: status === "in_progress" && progress >= 1,
  };
}
