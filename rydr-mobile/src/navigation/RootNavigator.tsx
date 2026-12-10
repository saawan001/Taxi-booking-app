import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { NavigationContainer, DarkTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { COLORS } from "../constants/theme";
import { playNotificationTone, playToneForBookingStatus } from "../services/notificationSound";
import { mobileSocket } from "../services/websocket";
import { useAuthStore } from "../store/authStore";
import { useBookingStore } from "../store/bookingStore";
import { useLanguageStore, useT } from "../store/languageStore";
import { AuthScreen } from "../screens/auth/AuthScreen";
import { RoleSelectScreen } from "../screens/auth/RoleSelectScreen";
import { DriverActiveRideScreen } from "../screens/driver/DriverActiveRideScreen";
import { DriverCockpitScreen } from "../screens/driver/DriverCockpitScreen";
import { DriverEarningsScreen } from "../screens/driver/DriverEarningsScreen";
import { DriverRequestsScreen } from "../screens/driver/DriverRequestsScreen";
import { FamilySafetyScreen } from "../screens/passenger/FamilySafetyScreen";
import { PassengerBookScreen } from "../screens/passenger/PassengerBookScreen";
import { PassengerProfileScreen } from "../screens/passenger/PassengerProfileScreen";
import { PassengerRidesScreen } from "../screens/passenger/PassengerRidesScreen";
import { PassengerWalletScreen } from "../screens/passenger/PassengerWalletScreen";
import { RideTrackingScreen } from "../screens/passenger/RideTrackingScreen";

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

const NAV_THEME = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: COLORS.bg,
    card: COLORS.surface,
    text: COLORS.text,
    border: COLORS.border,
    primary: COLORS.primary,
  },
};

function PassengerTabs({
  onOpenTracking,
  onOpenAuth,
  onSwitchToDriver,
}: {
  onOpenTracking: (bookingId: number) => void;
  onOpenAuth: () => void;
  onSwitchToDriver: () => void;
}) {
  const t = useT();
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.border,
        },
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textDim,
      }}
    >
      <Tab.Screen
        name="Book"
        options={{
          tabBarLabel: t.tabBook,
          tabBarIcon: ({ color, size }) => <Ionicons name="map" size={size} color={color} />,
        }}
      >
        {() => <PassengerBookScreen onBookingCreated={onOpenTracking} />}
      </Tab.Screen>
      <Tab.Screen
        name="Rides"
        options={{
          tabBarLabel: t.tabRides,
          tabBarIcon: ({ color, size }) => <Ionicons name="car" size={size} color={color} />,
        }}
      >
        {() => <PassengerRidesScreen onSelectRide={onOpenTracking} />}
      </Tab.Screen>
      <Tab.Screen
        name="Wallet"
        component={PassengerWalletScreen}
        options={{
          tabBarLabel: t.tabWallet,
          tabBarIcon: ({ color, size }) => <Ionicons name="wallet" size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="Safety"
        options={{
          tabBarLabel: "Family",
          tabBarIcon: ({ color, size }) => <Ionicons name="shield-checkmark" size={size} color={color} />,
        }}
      >
        {({ navigation }) => (
          <FamilySafetyScreen
            onBookForMember={(member) => {
              useBookingStore.getState().setSelectedFamilyMember(member);
              navigation.navigate("Book");
            }}
            onTrackRide={onOpenTracking}
            onSignInPress={onOpenAuth}
          />
        )}
      </Tab.Screen>
      <Tab.Screen
        name="Account"
        options={{
          tabBarLabel: t.tabAccount,
          tabBarIcon: ({ color, size }) => <Ionicons name="person" size={size} color={color} />,
        }}
      >
        {() => (
          <PassengerProfileScreen
            onSignInPress={onOpenAuth}
            onSwitchPortal={onSwitchToDriver}
          />
        )}
      </Tab.Screen>
    </Tab.Navigator>
  );
}

function DriverTabs() {
  const t = useT();
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarStyle: {
          backgroundColor: COLORS.surface,
          borderTopColor: COLORS.border,
        },
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: COLORS.textDim,
      }}
    >
      <Tab.Screen
        name="Cockpit"
        options={{
          tabBarLabel: t.tabCockpit,
          tabBarIcon: ({ color, size }) => <Ionicons name="speedometer" size={size} color={color} />,
        }}
      >
        {({ navigation }) => (
          <DriverCockpitScreen onOpenRequests={() => navigation.navigate("Requests")} />
        )}
      </Tab.Screen>
      <Tab.Screen
        name="Requests"
        options={{
          tabBarLabel: t.tabRequests,
          tabBarIcon: ({ color, size }) => <Ionicons name="radio" size={size} color={color} />,
        }}
      >
        {({ navigation }) => (
          <DriverRequestsScreen onAccepted={() => navigation.navigate("Active")} />
        )}
      </Tab.Screen>
      <Tab.Screen
        name="Active"
        component={DriverActiveRideScreen}
        options={{
          tabBarLabel: t.tabActive,
          tabBarIcon: ({ color, size }) => <Ionicons name="navigate" size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="Earnings"
        component={DriverEarningsScreen}
        options={{
          tabBarLabel: t.tabEarnings,
          tabBarIcon: ({ color, size }) => <Ionicons name="cash" size={size} color={color} />,
        }}
      />
    </Tab.Navigator>
  );
}

export function RootNavigator() {
  const { user, accessToken, hydrated, hydrate } = useAuthStore();
  const hydrateLanguage = useLanguageStore((s) => s.hydrateLanguage);
  const [entryMode, setEntryMode] = useState<"welcome" | "guest" | "customerAuth" | "driverAuth">(
    "welcome"
  );
  const [trackingBookingId, setTrackingBookingId] = useState<number | null>(null);

  useEffect(() => {
    void hydrate();
    void hydrateLanguage();
  }, [hydrate, hydrateLanguage]);

  useEffect(() => {
    if (accessToken && user) {
      mobileSocket.connect(accessToken);
      const unsubNewReq = mobileSocket.on("new_ride_request", () => {
        void playNotificationTone("new_ride_request");
      });
      const unsubStatus = mobileSocket.on<{ status?: string; booking?: { status?: string } }>(
        "booking_status_updated",
        (data) => {
          playToneForBookingStatus(data?.status ?? data?.booking?.status);
        }
      );
      const unsubCancelled = mobileSocket.on("booking_cancelled", () => {
        void playNotificationTone("status_update");
      });
      const unsubShared = mobileSocket.on("shared_ride_updated", () => {
        void playNotificationTone("status_update");
      });
      const unsubNotif = mobileSocket.on<{ notification?: { notification_type?: string } }>(
        "notification",
        (data) => {
          const nType = (data?.notification?.notification_type ?? "").toLowerCase();
          if (nType.includes("request")) {
            void playNotificationTone("new_ride_request");
          } else if (nType.includes("confirm") || nType.includes("accept")) {
            void playNotificationTone("booking_confirmed");
          } else {
            void playNotificationTone("status_update");
          }
        }
      );
      return () => {
        unsubNewReq();
        unsubStatus();
        unsubCancelled();
        unsubShared();
        unsubNotif();
      };
    } else {
      mobileSocket.disconnect();
    }
  }, [accessToken, user]);

  if (!hydrated) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.bg, alignItems: "center", justifyContent: "center" }}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <NavigationContainer theme={NAV_THEME}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {user?.role === "rider" ? (
          <Stack.Screen name="DriverPortal" component={DriverTabs} />
        ) : user?.role === "customer" || entryMode === "guest" ? (
          trackingBookingId !== null ? (
            <Stack.Screen name="RideTracking">
              {() => (
                <RideTrackingScreen
                  bookingId={trackingBookingId}
                  onBack={() => setTrackingBookingId(null)}
                />
              )}
            </Stack.Screen>
          ) : (
            <Stack.Screen name="PassengerPortal">
              {() => (
                <PassengerTabs
                  onOpenTracking={(id) => setTrackingBookingId(id)}
                  onOpenAuth={() => setEntryMode("customerAuth")}
                  onSwitchToDriver={() => setEntryMode("driverAuth")}
                />
              )}
            </Stack.Screen>
          )
        ) : entryMode === "customerAuth" ? (
          <Stack.Screen name="CustomerAuth">
            {() => (
              <AuthScreen
                role="customer"
                onBack={() => setEntryMode("welcome")}
                onSuccess={() => setEntryMode("guest")}
              />
            )}
          </Stack.Screen>
        ) : entryMode === "driverAuth" ? (
          <Stack.Screen name="DriverAuth">
            {() => <AuthScreen role="rider" onBack={() => setEntryMode("welcome")} />}
          </Stack.Screen>
        ) : (
          <Stack.Screen name="RoleSelect">
            {() => (
              <RoleSelectScreen
                onExploreAsGuest={() => setEntryMode("guest")}
                onSelectCustomerAuth={() => setEntryMode("customerAuth")}
                onSelectDriverAuth={() => setEntryMode("driverAuth")}
              />
            )}
          </Stack.Screen>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
