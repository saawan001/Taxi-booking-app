import { useEffect, useMemo, useState } from "react";
import L from "leaflet";
import { Crosshair, Layers, LocateFixed, Navigation, Snowflake } from "lucide-react";
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from "react-leaflet";
import { cn } from "@/utils/cn";
import { formatDistance, formatDuration } from "@/utils/formatters";

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function truncateLabel(label: string, maxLength = 22): string {
  const trimmed = label.trim();
  if (trimmed.length <= maxLength) return trimmed;
  return `${trimmed.slice(0, maxLength - 1)}…`;
}

function createPickupIcon(etaMinutes?: number, label?: string): L.DivIcon {
  const badgeText = etaMinutes !== undefined ? `${Math.max(1, Math.round(etaMinutes))}` : "GO";
  const badgeSub = etaMinutes !== undefined ? "min" : "pickup";
  const callout = label ? truncateLabel(label, 24) : "Pickup point";

  return L.divIcon({
    className: "rydr-div-icon",
    html: `
      <div style="width:max-content;display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-72%);pointer-events:auto;">
        <div style="background:#facc15;color:#111827;border:2.5px solid #ffffff;border-radius:12px;padding:3px 9px;box-shadow:0 4px 12px rgba(0,0,0,0.16);display:flex;flex-direction:column;align-items:center;line-height:1.05;margin-bottom:4px;">
          <span style="font-size:13px;font-weight:800;letter-spacing:-0.02em;">${escapeHtml(badgeText)}</span>
          <span style="font-size:9px;font-weight:700;text-transform:uppercase;opacity:0.85;">${escapeHtml(badgeSub)}</span>
        </div>
        <div style="width:18px;height:18px;border-radius:9999px;background:#ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.28);display:flex;align-items:center;justify-content:center;">
          <span style="width:8px;height:8px;border-radius:9999px;background:#111827;"></span>
        </div>
        <div style="margin-top:5px;background:rgba(255,255,255,0.96);color:#1f2937;border:1px solid #e5e7eb;border-radius:10px;padding:3px 9px;font-size:11px;font-weight:600;white-space:nowrap;box-shadow:0 4px 14px rgba(15,23,42,0.12);">
          ${escapeHtml(callout)}
        </div>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function createDropoffIcon(label?: string, etaMinutes?: number): L.DivIcon {
  const pillText =
    etaMinutes !== undefined
      ? `ETA : ${Math.max(1, Math.round(etaMinutes))} MINS`
      : label
        ? truncateLabel(label, 20)
        : "Destination";

  return L.divIcon({
    className: "rydr-div-icon",
    html: `
      <div style="width:max-content;display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-66%);pointer-events:auto;">
        <div style="position:relative;width:36px;height:36px;border-radius:9999px;background:#1f2937;border:2.5px solid #ffffff;box-shadow:0 6px 16px rgba(15,23,42,0.28);display:flex;align-items:center;justify-content:center;">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#ffffff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M3 10.5 12 3l9 7.5"/>
            <path d="M5 9.5V20a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9.5"/>
            <path d="M9.5 21v-6h5v6"/>
          </svg>
          <span style="position:absolute;bottom:-5px;left:50%;transform:translateX(-50%) rotate(45deg);width:9px;height:9px;background:#1f2937;border-right:2px solid #ffffff;border-bottom:2px solid #ffffff;"></span>
        </div>
        <div style="margin-top:8px;background:#334155;color:#ffffff;border-radius:8px;padding:3px 9px;font-size:10px;font-weight:700;letter-spacing:0.03em;white-space:nowrap;box-shadow:0 4px 12px rgba(15,23,42,0.22);">
          ${escapeHtml(pillText)}
        </div>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function createTopDownCarIcon(variant: "driver" | "yellow" | "white", rotationDeg = 0): L.DivIcon {
  const palette =
    variant === "yellow"
      ? { body: "#facc15", roof: "#fef08a", stroke: "#ca8a04" }
      : variant === "white"
        ? { body: "#f8fafc", roof: "#e2e8f0", stroke: "#94a3b8" }
        : { body: "#111827", roof: "#334155", stroke: "#020617" };

  return L.divIcon({
    className: "rydr-div-icon",
    html: `
      <div style="width:32px;height:32px;display:flex;align-items:center;justify-content:center;transform:rotate(${rotationDeg}deg);filter:drop-shadow(0 4px 6px rgba(15,23,42,0.28));">
        <svg width="22" height="32" viewBox="0 0 24 38" fill="none" xmlns="http://www.w3.org/2000/svg">
          <rect x="3" y="2" width="18" height="34" rx="7" fill="${palette.body}" stroke="${palette.stroke}" stroke-width="1.5"/>
          <rect x="5.5" y="9" width="13" height="17" rx="4" fill="#1e293b"/>
          <rect x="6.5" y="12.5" width="11" height="10" rx="2.5" fill="${palette.roof}"/>
          <rect x="5" y="3.5" width="4" height="2" rx="1" fill="#fef08a"/>
          <rect x="15" y="3.5" width="4" height="2" rx="1" fill="#fef08a"/>
          <rect x="5" y="32.5" width="4" height="2" rx="1" fill="#ef4444"/>
          <rect x="15" y="32.5" width="4" height="2" rx="1" fill="#ef4444"/>
        </svg>
      </div>
    `,
    iconSize: [32, 32],
    iconAnchor: [16, 16],
  });
}

function createRouteEtaBubbleIcon(durationMinutes: number): L.DivIcon {
  const label = `${Math.max(1, Math.round(durationMinutes))} min`;
  return L.divIcon({
    className: "rydr-div-icon",
    html: `
      <div style="position:relative;display:inline-flex;align-items:center;width:max-content;transform:translate(10px,-50%);background:#2563eb;color:#ffffff;border-radius:12px;padding:4px 10px;font-size:11px;font-weight:700;line-height:1.2;white-space:nowrap;box-shadow:0 6px 16px rgba(37,99,235,0.35);border:2px solid #ffffff;">
        ${escapeHtml(label)}
        <span style="position:absolute;left:-5px;top:50%;transform:translateY(-50%) rotate(45deg);width:8px;height:8px;background:#2563eb;border-left:2px solid #ffffff;border-bottom:2px solid #ffffff;"></span>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

function createUserLocationIcon(): L.DivIcon {
  return L.divIcon({
    className: "rydr-div-icon",
    html: `
      <div style="position:relative;width:24px;height:24px;transform:translate(-50%,-50%);display:flex;align-items:center;justify-content:center;">
        <span style="position:absolute;inset:0;border-radius:9999px;background:rgba(250,204,21,0.35);"></span>
        <span style="width:12px;height:12px;border-radius:9999px;background:#FACC15;border:2.5px solid #09090b;box-shadow:0 2px 8px rgba(0,0,0,0.4);"></span>
      </div>
    `,
    iconSize: [0, 0],
    iconAnchor: [0, 0],
  });
}

interface MapControllerProps {
  points: [number, number][];
  recenterSignal: number;
  userCoords: [number, number] | null;
  leftPanelOffsetPx?: number;
}

function MapController({
  points,
  recenterSignal,
  userCoords,
  leftPanelOffsetPx = 0,
}: MapControllerProps) {
  const map = useMap();
  const pointsKey = points.map((p) => `${p[0].toFixed(5)},${p[1].toFixed(5)}`).join("|");

  useEffect(() => {
    const isDesktop = typeof window !== "undefined" && window.innerWidth >= 1024;
    const padLeft = isDesktop && leftPanelOffsetPx > 0 ? leftPanelOffsetPx : 48;

    if (points.length === 1) {
      map.setView(points[0], 14, { animate: true });
      if (isDesktop && leftPanelOffsetPx > 0) {
        setTimeout(() => {
          map.panBy([-leftPanelOffsetPx / 2, 0], { animate: true });
        }, 120);
      }
    } else if (points.length >= 2) {
      const bounds = L.latLngBounds(points);
      map.fitBounds(bounds, {
        paddingTopLeft: [padLeft, 56],
        paddingBottomRight: [48, 56],
        maxZoom: 15,
        animate: true,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, pointsKey, recenterSignal, leftPanelOffsetPx]);

  useEffect(() => {
    if (userCoords) {
      map.setView(userCoords, 15, { animate: true });
    }
  }, [map, userCoords]);

  return null;
}

export interface RideMapProps {
  pickup?: { lat: number; lng: number; label?: string } | null;
  dropoff?: { lat: number; lng: number; label?: string } | null;
  driver?: { lat: number; lng: number; label?: string } | null;
  nearbyDrivers?: Array<{ id: string; lat: number; lng: number; label?: string }>;
  routeCoords?: [number, number][];
  distanceKm?: number;
  durationMinutes?: number;
  pickupEtaMinutes?: number;
  driverHeading?: number;
  vignette?: boolean;
  leftPanelOffsetPx?: number;
  onLocateUser?: (coords: { lat: number; lng: number }) => void;
  className?: string;
}

const DEFAULT_CENTER: [number, number] = [28.6139, 77.209];

const TILE_STYLES = {
  clean: {
    label: "Minimal",
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    className: "rydr-map-minimal",
  },
  standard: {
    label: "Streets",
    url: "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    className: "rydr-map-streets",
  },
} as const;

export function RideMap({
  pickup,
  dropoff,
  driver,
  nearbyDrivers = [],
  routeCoords,
  distanceKm,
  durationMinutes,
  pickupEtaMinutes,
  driverHeading = 24,
  vignette = false,
  leftPanelOffsetPx = 0,
  onLocateUser,
  className,
}: RideMapProps) {
  const [tileMode, setTileMode] = useState<"clean" | "standard">("clean");
  const [recenterSignal, setRecenterSignal] = useState(0);
  const [userCoords, setUserCoords] = useState<[number, number] | null>(null);

  const points = useMemo<[number, number][]>(() => {
    const next: [number, number][] = [];
    if (pickup) next.push([pickup.lat, pickup.lng]);
    if (dropoff) next.push([dropoff.lat, dropoff.lng]);
    if (driver) next.push([driver.lat, driver.lng]);
    return next;
  }, [pickup, dropoff, driver]);

  const center = points[0] ?? DEFAULT_CENTER;
  const hasExplicitRoute = Boolean(routeCoords && routeCoords.length > 1);

  const lineCoords = useMemo<[number, number][]>(() => {
    if (hasExplicitRoute && routeCoords) return routeCoords;
    if (pickup && dropoff) {
      return [
        [pickup.lat, pickup.lng],
        [dropoff.lat, dropoff.lng],
      ];
    }
    return [];
  }, [hasExplicitRoute, routeCoords, pickup, dropoff]);

  const routeMidpoint = useMemo<[number, number] | null>(() => {
    if (lineCoords.length < 2) return null;
    if (lineCoords.length === 2) {
      return [
        (lineCoords[0][0] + lineCoords[1][0]) / 2,
        (lineCoords[0][1] + lineCoords[1][1]) / 2,
      ];
    }
    return lineCoords[Math.floor(lineCoords.length / 2)];
  }, [lineCoords]);

  const pickupMarkerIcon = useMemo(
    () => createPickupIcon(pickupEtaMinutes, pickup?.label),
    [pickupEtaMinutes, pickup?.label]
  );

  const dropoffMarkerIcon = useMemo(
    () => createDropoffIcon(dropoff?.label, durationMinutes),
    [dropoff?.label, durationMinutes]
  );

  const driverMarkerIcon = useMemo(
    () => createTopDownCarIcon("driver", driverHeading),
    [driverHeading]
  );

  const routeEtaIcon = useMemo(
    () => (durationMinutes !== undefined ? createRouteEtaBubbleIcon(durationMinutes) : null),
    [durationMinutes]
  );

  const userLocationIcon = useMemo(() => createUserLocationIcon(), []);

  const handleLocateMe = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        setUserCoords([lat, lng]);
        onLocateUser?.({ lat, lng });
      },
      () => {
        // Ignore geolocation permission denial
      }
    );
  };

  const activeTile = TILE_STYLES[tileMode];

  return (
    <div
      className={cn(
        "relative isolate h-full min-h-[340px] w-full overflow-hidden rounded-3xl border border-neutral-200/90 bg-[#f4f5f7] shadow-sm",
        className
      )}
    >
      <MapContainer
        center={center}
        zoom={13}
        scrollWheelZoom
        zoomControl={false}
        className="h-full w-full min-h-[340px]"
      >
        <TileLayer
          key={tileMode}
          attribution={activeTile.attribution}
          url={activeTile.url}
          className={activeTile.className}
        />
        <MapController
          points={points}
          recenterSignal={recenterSignal}
          userCoords={userCoords}
          leftPanelOffsetPx={leftPanelOffsetPx}
        />

        {userCoords && !pickup && (
          <Marker position={userCoords} icon={userLocationIcon}>
            <Popup>
              <span className="text-xs font-semibold">Your Current Location</span>
            </Popup>
          </Marker>
        )}

        {pickup && (
          <Marker position={[pickup.lat, pickup.lng]} icon={pickupMarkerIcon}>
            <Popup>
              <span className="text-xs font-semibold">Pickup:</span>{" "}
              <span className="text-xs">{pickup.label || "Pickup Location"}</span>
            </Popup>
          </Marker>
        )}

        {dropoff && (
          <Marker position={[dropoff.lat, dropoff.lng]} icon={dropoffMarkerIcon}>
            <Popup>
              <span className="text-xs font-semibold">Destination:</span>{" "}
              <span className="text-xs">{dropoff.label || "Destination"}</span>
            </Popup>
          </Marker>
        )}

        {driver && (
          <Marker position={[driver.lat, driver.lng]} icon={driverMarkerIcon}>
            <Popup>
              <span className="text-xs font-semibold">{driver.label || "Your Driver"}</span>
            </Popup>
          </Marker>
        )}

        {nearbyDrivers.map((d, idx) => (
          <Marker
            key={d.id}
            position={[d.lat, d.lng]}
            icon={createTopDownCarIcon(idx % 2 === 0 ? "yellow" : "white", (idx * 55 + 15) % 360)}
          >
            <Popup>{d.label || "Available Driver"}</Popup>
          </Marker>
        ))}

        {lineCoords.length >= 2 && (
          <>
            <Polyline
              positions={lineCoords}
              pathOptions={{ color: "#ffffff", weight: 9, opacity: 0.95, lineCap: "round", lineJoin: "round" }}
            />
            <Polyline
              positions={lineCoords}
              pathOptions={{
                color: "#2563eb",
                weight: 4.5,
                opacity: 0.95,
                lineCap: "round",
                lineJoin: "round",
                dashArray: hasExplicitRoute ? undefined : "8 8",
              }}
            />
          </>
        )}

        {routeMidpoint && routeEtaIcon && (
          <Marker position={routeMidpoint} icon={routeEtaIcon} interactive={false} />
        )}
        {userCoords && !pickup && (
          <Marker position={userCoords} icon={userLocationIcon}>
            <Popup>
              <span className="text-xs font-semibold">Your Current Location</span>
            </Popup>
          </Marker>
        )}
      </MapContainer>

      {vignette && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 z-[390] bg-[radial-gradient(circle_at_64%_50%,transparent_46%,rgba(9,9,11,0.36)_100%)] shadow-[inset_0_0_96px_rgba(9,9,11,0.28)]"
        />
      )}

      {/* Floating Route Summary Pill */}
      {(distanceKm !== undefined || durationMinutes !== undefined) && (
        <div
          className={cn(
            "pointer-events-none absolute z-[400] flex items-center gap-2 rounded-full border border-white/15 bg-[#09090B]/90 px-3.5 py-2 text-xs font-semibold text-white shadow-lg backdrop-blur-md",
            leftPanelOffsetPx > 0
              ? "bottom-16 left-4 lg:bottom-auto lg:top-4 lg:left-[445px]"
              : "left-4 top-4"
          )}
        >
          <Navigation className="h-3.5 w-3.5 text-[#FACC15]" />
          <span>{formatDistance(distanceKm)}</span>
          <span className="text-zinc-500">&bull;</span>
          <span>{formatDuration(durationMinutes)}</span>
        </div>
      )}

      {/* Map Action Controls */}
      <div className="absolute right-3.5 top-3.5 z-[400] flex flex-col gap-2">
        <button
          type="button"
          onClick={() => setTileMode((m) => (m === "clean" ? "standard" : "clean"))}
          title={`Switch to ${tileMode === "clean" ? "Streets" : "Minimal"} map`}
          className="flex h-10 w-10 items-center justify-center rounded-full border border-neutral-200/80 bg-white/95 text-neutral-700 shadow-md backdrop-blur-sm transition-all hover:bg-neutral-950 hover:text-white"
        >
          <Layers className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={handleLocateMe}
          title="Center on my location"
          className="flex h-10 w-10 items-center justify-center rounded-full border border-neutral-200/80 bg-white/95 text-neutral-700 shadow-md backdrop-blur-sm transition-all hover:bg-neutral-950 hover:text-white"
        >
          <LocateFixed className="h-4 w-4" />
        </button>
        {points.length > 0 && (
          <button
            type="button"
            onClick={() => setRecenterSignal((s) => s + 1)}
            title="Fit route in view"
            className="flex h-10 w-10 items-center justify-center rounded-full border border-neutral-200/80 bg-white/95 text-neutral-700 shadow-md backdrop-blur-sm transition-all hover:bg-neutral-950 hover:text-white"
          >
            <Crosshair className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Bottom Floating ETA Badge */}
      {durationMinutes !== undefined && (
        <div className="pointer-events-none absolute bottom-3.5 right-3.5 z-[400] flex flex-col items-center justify-center rounded-2xl bg-emerald-600 px-3.5 py-2 text-white shadow-lg">
          <span className="text-base font-extrabold leading-none">
            {Math.max(1, Math.round(durationMinutes))}
          </span>
          <span className="mt-0.5 text-[10px] font-semibold uppercase tracking-wide text-emerald-50">
            mins
          </span>
        </div>
      )}

      {/* Legend */}
      {(pickup || dropoff || driver) && (
        <div className="pointer-events-none absolute bottom-3.5 left-3.5 z-[400] flex items-center gap-3 rounded-full border border-neutral-200/80 bg-white/95 px-3.5 py-1.5 text-[11px] font-medium text-neutral-700 shadow-sm backdrop-blur-sm">
        {pickup && (
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-yellow-400 ring-2 ring-neutral-900/20" />
              Pickup
            </span>
          )}
          {dropoff && (
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-slate-800" />
              Dropoff
            </span>
          )}
          {driver && (
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-blue-600 ring-2 ring-blue-200" />
              Driver
            </span>
          )}
        </div>
      )}

      {/* Minimal Holiday Season Map Ribbon */}
      <div className="pointer-events-none absolute bottom-3.5 left-1/2 z-[400] hidden -translate-x-1/2 items-center gap-2 rounded-full border border-yellow-400/30 bg-[#09090b]/85 px-3.5 py-1.5 text-[11px] font-medium tracking-wide text-zinc-200 shadow-lg backdrop-blur-md md:flex">
        <Snowflake className="h-3 w-3 text-[#FACC15]" />
        <span className="font-semibold text-[#FACC15]">Holiday Season</span>
        <span className="text-zinc-500">&bull;</span>
        <span>Festive Dispatch Active</span>
        <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
      </div>
    </div>
  );
}
