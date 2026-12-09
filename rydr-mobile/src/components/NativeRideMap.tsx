import { useEffect, useRef } from "react";
import { StyleSheet, View } from "react-native";
import MapView, { Marker, Polyline } from "react-native-maps";
import { COLORS } from "../constants/theme";

interface Coord {
  latitude: number;
  longitude: number;
}

interface NativeRideMapProps {
  pickup?: (Coord & { title?: string }) | null;
  dropoff?: (Coord & { title?: string }) | null;
  driver?: Coord | null;
  polyline?: [number, number][] | null;
  userLocation?: Coord | null;
}

const DEFAULT_REGION = {
  latitude: 30.901,
  longitude: 75.8573,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
};

export function NativeRideMap({
  pickup,
  dropoff,
  driver,
  polyline,
  userLocation,
}: NativeRideMapProps) {
  const mapRef = useRef<MapView>(null);

  const routeCoords: Coord[] =
    polyline && polyline.length > 1
      ? polyline.map(([lat, lng]) => ({ latitude: lat, longitude: lng }))
      : pickup && dropoff
        ? [
            { latitude: pickup.latitude, longitude: pickup.longitude },
            { latitude: dropoff.latitude, longitude: dropoff.longitude },
          ]
        : [];

  useEffect(() => {
    const points: Coord[] = [];
    if (pickup) points.push({ latitude: pickup.latitude, longitude: pickup.longitude });
    if (dropoff) points.push({ latitude: dropoff.latitude, longitude: dropoff.longitude });
    if (driver) points.push({ latitude: driver.latitude, longitude: driver.longitude });

    if (points.length >= 2 && mapRef.current) {
      mapRef.current.fitToCoordinates(points, {
        edgePadding: { top: 80, right: 50, bottom: 260, left: 50 },
        animated: true,
      });
    } else if (points.length === 1 && mapRef.current) {
      mapRef.current.animateToRegion(
        {
          latitude: points[0].latitude,
          longitude: points[0].longitude,
          latitudeDelta: 0.025,
          longitudeDelta: 0.025,
        },
        450
      );
    } else if (userLocation && mapRef.current) {
      mapRef.current.animateToRegion(
        {
          latitude: userLocation.latitude,
          longitude: userLocation.longitude,
          latitudeDelta: 0.03,
          longitudeDelta: 0.03,
        },
        450
      );
    }
  }, [pickup, dropoff, driver, userLocation]);

  return (
    <View style={styles.container}>
      <MapView
        ref={mapRef}
        style={StyleSheet.absoluteFill}
        initialRegion={DEFAULT_REGION}
        showsUserLocation
        showsMyLocationButton
        userInterfaceStyle="dark"
      >
        {pickup && (
          <Marker
            coordinate={{ latitude: pickup.latitude, longitude: pickup.longitude }}
            title={pickup.title || "Pickup"}
            pinColor={COLORS.primary}
          />
        )}
        {dropoff && (
          <Marker
            coordinate={{ latitude: dropoff.latitude, longitude: dropoff.longitude }}
            title={dropoff.title || "Destination"}
            pinColor={COLORS.success}
          />
        )}
        {driver && (
          <Marker
            coordinate={{ latitude: driver.latitude, longitude: driver.longitude }}
            title="Driver"
            pinColor="#60a5fa"
          />
        )}
        {routeCoords.length >= 2 && (
          <Polyline
            coordinates={routeCoords}
            strokeColor={COLORS.primary}
            strokeWidth={4}
          />
        )}
      </MapView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
});
