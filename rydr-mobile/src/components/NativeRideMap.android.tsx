import React, { useEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";
import { WebView } from "react-native-webview";
import { COLORS } from "../constants/theme";

const SafeWebView = WebView as unknown as React.ComponentType<Record<string, unknown> & { ref?: React.Ref<WebView> }>;

interface Coord {
  latitude: number;
  longitude: number;
}

export interface NativeRideMapProps {
  pickup?: (Coord & { title?: string }) | null;
  dropoff?: (Coord & { title?: string }) | null;
  driver?: Coord | null;
  polyline?: [number, number][] | null;
  userLocation?: Coord | null;
}

const LEAFLET_HTML = `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no" />
  <link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
  <script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
  <style>
    html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; background: #09090b; }
    .leaflet-tile-pane { filter: invert(100%) hue-rotate(180deg) brightness(95%) contrast(90%); }
    .leaflet-control-attribution { display: none; }
  </style>
</head>
<body>
  <div id="map"></div>
  <script>
    const map = L.map('map', { zoomControl: false }).setView([30.901, 75.8573], 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);
    const layerGroup = L.layerGroup().addTo(map);

    window.updateMapState = function(state) {
      layerGroup.clearLayers();
      const bounds = [];
      if (state.userLocation) {
        L.circleMarker([state.userLocation.latitude, state.userLocation.longitude], {
          radius: 7, color: '#ffffff', weight: 2, fillColor: '#3b82f6', fillOpacity: 1
        }).addTo(layerGroup);
        bounds.push([state.userLocation.latitude, state.userLocation.longitude]);
      }
      if (state.pickup) {
        L.circleMarker([state.pickup.latitude, state.pickup.longitude], {
          radius: 9, color: '#09090b', weight: 2, fillColor: '#FACC15', fillOpacity: 1
        }).addTo(layerGroup);
        bounds.push([state.pickup.latitude, state.pickup.longitude]);
      }
      if (state.dropoff) {
        L.circleMarker([state.dropoff.latitude, state.dropoff.longitude], {
          radius: 9, color: '#09090b', weight: 2, fillColor: '#34d399', fillOpacity: 1
        }).addTo(layerGroup);
        bounds.push([state.dropoff.latitude, state.dropoff.longitude]);
      }
      if (state.driver) {
        L.circleMarker([state.driver.latitude, state.driver.longitude], {
          radius: 9, color: '#ffffff', weight: 2, fillColor: '#60a5fa', fillOpacity: 1
        }).addTo(layerGroup);
        bounds.push([state.driver.latitude, state.driver.longitude]);
      }
      if (state.polyline && state.polyline.length > 1) {
        L.polyline(state.polyline, { color: '#FACC15', weight: 4 }).addTo(layerGroup);
      } else if (state.pickup && state.dropoff) {
        L.polyline([
          [state.pickup.latitude, state.pickup.longitude],
          [state.dropoff.latitude, state.dropoff.longitude]
        ], { color: '#FACC15', weight: 4, dashArray: '6,6' }).addTo(layerGroup);
      }
      if (bounds.length >= 2) {
        map.fitBounds(bounds, { padding: [50, 50] });
      } else if (bounds.length === 1) {
        map.setView(bounds[0], 14);
      }
    };
  </script>
</body>
</html>`;

export function NativeRideMap({
  pickup,
  dropoff,
  driver,
  polyline,
  userLocation,
}: NativeRideMapProps) {
  const webViewRef = useRef<WebView>(null);

  const pushState = () => {
    const payload = JSON.stringify({ pickup, dropoff, driver, polyline, userLocation });
    webViewRef.current?.injectJavaScript(`window.updateMapState(${payload}); true;`);
  };

  useEffect(() => {
    pushState();
  }, [pickup, dropoff, driver, polyline, userLocation]);

  return (
    <View style={styles.container}>
      <SafeWebView
        ref={webViewRef}
        source={{ html: LEAFLET_HTML }}
        style={styles.webview}
        originWhitelist={["*"]}
        javaScriptEnabled
        domStorageEnabled
        onLoadEnd={pushState}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.bg },
  webview: { flex: 1, backgroundColor: COLORS.bg },
});
