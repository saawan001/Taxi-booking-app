import React from "react";
import { StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { COLORS, RADIUS } from "./src/constants/theme";
import { RootNavigator } from "./src/navigation/RootNavigator";

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { hasError: false, message: "" };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || "Unexpected application error" };
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.errWrap}>
          <Text style={styles.errTitle}>Something went wrong</Text>
          <Text style={styles.errMsg}>{this.state.message}</Text>
          <TouchableOpacity
            style={styles.errBtn}
            onPress={() => this.setState({ hasError: false, message: "" })}
          >
            <Text style={styles.errBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <AppErrorBoundary>
        <RootNavigator />
      </AppErrorBoundary>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  errWrap: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
    gap: 12,
  },
  errTitle: { color: COLORS.text, fontSize: 18, fontWeight: "800" },
  errMsg: { color: COLORS.textMuted, fontSize: 13, textAlign: "center" },
  errBtn: {
    marginTop: 8,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
  },
  errBtnText: { color: COLORS.primaryText, fontWeight: "800" },
});
