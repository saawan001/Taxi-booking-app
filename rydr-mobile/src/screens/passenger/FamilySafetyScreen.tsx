import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Linking,
  Modal,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  Share,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import * as Location from "expo-location";
import { Ionicons } from "@expo/vector-icons";
import { StatusBadge } from "../../components/StatusBadge";
import { API_BASE_URL } from "../../constants/config";
import { COLORS, RADIUS, SPACING } from "../../constants/theme";
import { getApiErrorMessage } from "../../services/api";
import { familyApi, locationApi, userApi } from "../../services/endpoints";
import { playNotificationTone } from "../../services/notificationSound";
import { useAuthStore } from "../../store/authStore";
import type { Booking, EmergencyContact, FamilyMember, SavedAddress } from "../../types";

interface FamilySafetyScreenProps {
  onBookForMember: (member: FamilyMember) => void;
  onTrackRide: (bookingId: number) => void;
  onSignInPress: () => void;
}

export function FamilySafetyScreen({
  onBookForMember,
  onTrackRide,
  onSignInPress,
}: FamilySafetyScreenProps) {
  const user = useAuthStore((s) => s.user);
  const accessToken = useAuthStore((s) => s.accessToken);
  const isGuest = !user || !accessToken;

  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [familyRides, setFamilyRides] = useState<Booking[]>([]);
  const [savedPlaces, setSavedPlaces] = useState<SavedAddress[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  // Add family member modal state
  const [memberModalOpen, setMemberModalOpen] = useState(false);
  const [mName, setMName] = useState("");
  const [mPhone, setMPhone] = useState("");
  const [mRel, setMRel] = useState<"parent" | "child" | "spouse" | "other">("parent");
  const [mType, setMType] = useState<"senior_citizen" | "child" | "women_safety" | "standard">("senior_citizen");
  const [mWomenPref, setMWomenPref] = useState(false);
  const [mAssist, setMAssist] = useState(true);
  const [mMaxFare, setMMaxFare] = useState("");

  // Add emergency contact modal
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [cName, setCName] = useState("");
  const [cPhone, setCPhone] = useState("");
  const [cRel, setCRel] = useState("Parent");

  // Add saved location modal
  const [placeModalOpen, setPlaceModalOpen] = useState(false);
  const [pLabel, setPLabel] = useState("Home");
  const [pAddress, setPAddress] = useState("");

  const loadAll = useCallback(async () => {
    if (isGuest) return;
    try {
      const [mRes, cRes, rRes, aRes] = await Promise.all([
        familyApi.getMembers(),
        familyApi.getEmergencyContacts(),
        familyApi.getFamilyRides(),
        userApi.getAddresses(),
      ]);
      setMembers(Array.isArray(mRes.data) ? mRes.data : []);
      setContacts(Array.isArray(cRes.data) ? cRes.data : []);
      setFamilyRides(rRes.data?.results ?? []);
      setSavedPlaces(Array.isArray(aRes.data) ? aRes.data : []);
    } catch {
      // ignore load errors
    } finally {
      setRefreshing(false);
    }
  }, [isGuest]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const handleTriggerSos = async () => {
    try {
      let lat: number | undefined;
      let lng: number | undefined;
      try {
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status === "granted") {
          const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
          lat = pos.coords.latitude;
          lng = pos.coords.longitude;
        }
      } catch {
        // ignore GPS error
      }
      const res = await familyApi.triggerSos({
        latitude: lat,
        longitude: lng,
        message: "Emergency SOS triggered from Rydr Mobile Family & Safety Center",
      });
      void playNotificationTone("new_ride_request");
      const primaryPhone = res.data.emergency_contacts[0]?.phone || "112";
      Alert.alert(
        "SOS Alert Sent",
        `Admin & ${res.data.contacts_notified} emergency contact(s) alerted with your live GPS.`,
        [
          { text: "Close", style: "cancel" },
          { text: `Call ${primaryPhone}`, onPress: () => void Linking.openURL(`tel:${primaryPhone}`) },
        ]
      );
    } catch (err) {
      Alert.alert("SOS Error", getApiErrorMessage(err));
    }
  };

  const handleSaveMember = async () => {
    if (!mName.trim() || !mPhone.trim()) {
      Alert.alert("Missing details", "Enter name and phone number.");
      return;
    }
    try {
      await familyApi.createMember({
        full_name: mName.trim(),
        phone: mPhone.trim(),
        relationship_type: mRel,
        profile_type: mType,
        require_otp: true,
        auto_share_trip: true,
        women_driver_preferred: mWomenPref || mType === "women_safety",
        assistance_needed: mAssist || mType === "senior_citizen",
        max_fare_limit: mMaxFare ? Number(mMaxFare) : null,
      });
      setMemberModalOpen(false);
      setMName("");
      setMPhone("");
      setMMaxFare("");
      void loadAll();
    } catch (err) {
      Alert.alert("Could not save profile", getApiErrorMessage(err));
    }
  };

  const handleSaveContact = async () => {
    if (!cName.trim() || !cPhone.trim()) {
      Alert.alert("Missing details", "Enter contact name and phone.");
      return;
    }
    try {
      await familyApi.createEmergencyContact({
        name: cName.trim(),
        phone: cPhone.trim(),
        relationship: cRel.trim() || "Family",
        is_primary: contacts.length === 0,
      });
      setContactModalOpen(false);
      setCName("");
      setCPhone("");
      void loadAll();
    } catch (err) {
      Alert.alert("Could not save contact", getApiErrorMessage(err));
    }
  };

  const handleSavePlace = async () => {
    if (!pLabel.trim() || !pAddress.trim()) {
      Alert.alert("Missing details", "Enter a label (e.g. Home, Hospital) and address.");
      return;
    }
    try {
      const results = await locationApi.autocomplete(pAddress.trim());
      const first = results[0];
      if (!first) {
        Alert.alert("Address not found", "Try entering a more specific Indian city/area address.");
        return;
      }
      await userApi.addAddress({
        label: pLabel.trim(),
        address: first.address,
        latitude: first.latitude,
        longitude: first.longitude,
      });
      setPlaceModalOpen(false);
      setPAddress("");
      void loadAll();
    } catch (err) {
      Alert.alert("Could not save place", getApiErrorMessage(err));
    }
  };

  if (isGuest) {
    return (
      <SafeAreaView style={styles.center}>
        <Ionicons name="shield-checkmark" size={48} color={COLORS.primary} />
        <Text style={styles.emptyTitle}>Family &amp; Women Safety</Text>
        <Text style={styles.emptySub}>
          Sign in to create family profiles for parents &amp; children, set emergency contacts, and track loved ones&apos; rides.
        </Text>
        <TouchableOpacity style={styles.primaryBtn} onPress={onSignInPress}>
          <Text style={styles.primaryBtnText}>Sign In to Continue</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView
        contentContainerStyle={styles.container}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              void loadAll();
            }}
            tintColor={COLORS.primary}
          />
        }
      >
        <Text style={styles.header}>Family &amp; Safety</Text>

        {/* One-Tap SOS Card */}
        <View style={styles.sosCard}>
          <View style={{ flex: 1 }}>
            <Text style={styles.sosTitle}>Women &amp; Family SOS</Text>
            <Text style={styles.sosSub}>
              Alerts Rydr Safety Ops &amp; your emergency contacts with live GPS.
            </Text>
          </View>
          <TouchableOpacity style={styles.sosBtn} onPress={() => void handleTriggerSos()}>
            <Ionicons name="warning" size={18} color="#fff" />
            <Text style={styles.sosBtnText}>SOS</Text>
          </TouchableOpacity>
        </View>

        {/* Family Profiles */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Family Profiles ({members.length})</Text>
          <TouchableOpacity style={styles.addChip} onPress={() => setMemberModalOpen(true)}>
            <Ionicons name="add" size={16} color={COLORS.primaryText} />
            <Text style={styles.addChipText}>Add Profile</Text>
          </TouchableOpacity>
        </View>

        {members.length === 0 ? (
          <Text style={styles.empty}>
            Add profiles for parents (senior assistance), children (guardian limits), or women safety.
          </Text>
        ) : (
          members.map((m) => (
            <View key={m.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.cardTitle}>
                    {m.full_name} · <Text style={styles.tag}>{m.profile_type.replace("_", " ")}</Text>
                  </Text>
                  <Text style={styles.meta}>
                    {m.relationship_type.toUpperCase()} · {m.phone}
                    {m.max_fare_limit ? ` · Max ₹${m.max_fare_limit}` : ""}
                  </Text>
                  <View style={styles.badgesRow}>
                    {m.women_driver_preferred && <Text style={styles.safetyPill}>Women Driver Pref</Text>}
                    {m.assistance_needed && <Text style={styles.safetyPill}>Senior Assistance</Text>}
                    {m.require_otp && <Text style={styles.safetyPill}>OTP Guard</Text>}
                  </View>
                </View>
                <TouchableOpacity
                  onPress={() => void familyApi.deleteMember(m.id).then(() => loadAll())}
                >
                  <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
                </TouchableOpacity>
              </View>
              <TouchableOpacity
                style={styles.bookForBtn}
                onPress={() => onBookForMember(m)}
              >
                <Ionicons name="car" size={15} color={COLORS.primaryText} />
                <Text style={styles.bookForText}>Book &amp; Pay Ride for {m.full_name}</Text>
              </TouchableOpacity>
            </View>
          ))
        )}

        {/* Track Family Rides */}
        <Text style={styles.sectionTitle}>Track Family Rides ({familyRides.length})</Text>
        {familyRides.length === 0 ? (
          <Text style={styles.empty}>No family rides booked yet.</Text>
        ) : (
          familyRides.slice(0, 6).map((b) => (
            <View key={b.id} style={styles.card}>
              <View style={styles.rowBetween}>
                <Text style={styles.cardTitle}>
                  {b.passenger_name || `Ride #${b.id}`} · ₹{b.final_fare.toFixed(0)}
                </Text>
                <StatusBadge status={b.status} />
              </View>
              <Text style={styles.meta} numberOfLines={1}>
                {b.pickup_address} → {b.dropoff_address}
              </Text>
              <View style={styles.rowBetween}>
                <TouchableOpacity style={styles.smallBtn} onPress={() => onTrackRide(b.id)}>
                  <Text style={styles.smallBtnText}>Track Live</Text>
                </TouchableOpacity>
                {b.share_token && (
                  <TouchableOpacity
                    style={styles.smallOutlineBtn}
                    onPress={() =>
                      void Share.share({
                        message: `Track ${b.passenger_name || "my family"}'s Rydr ride live: ${API_BASE_URL}/api/family/track-shared/${b.share_token}`,
                      })
                    }
                  >
                    <Text style={styles.smallOutlineText}>Share Link</Text>
                  </TouchableOpacity>
                )}
              </View>
            </View>
          ))
        )}

        {/* Emergency Contacts */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Emergency Contacts ({contacts.length})</Text>
          <TouchableOpacity style={styles.addChip} onPress={() => setContactModalOpen(true)}>
            <Ionicons name="add" size={16} color={COLORS.primaryText} />
            <Text style={styles.addChipText}>Add Contact</Text>
          </TouchableOpacity>
        </View>
        {contacts.map((c) => (
          <View key={c.id} style={styles.card}>
            <View style={styles.rowBetween}>
              <View>
                <Text style={styles.cardTitle}>
                  {c.name} {c.is_primary ? "★" : ""}
                </Text>
                <Text style={styles.meta}>
                  {c.relationship} · {c.phone}
                </Text>
              </View>
              <View style={{ flexDirection: "row", gap: 12 }}>
                <TouchableOpacity onPress={() => void Linking.openURL(`tel:${c.phone}`)}>
                  <Ionicons name="call" size={18} color={COLORS.success} />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => void familyApi.deleteEmergencyContact(c.id).then(() => loadAll())}
                >
                  <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
                </TouchableOpacity>
              </View>
            </View>
          </View>
        ))}

        {/* Frequently Visited Locations */}
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Saved Frequent Places ({savedPlaces.length})</Text>
          <TouchableOpacity style={styles.addChip} onPress={() => setPlaceModalOpen(true)}>
            <Ionicons name="add" size={16} color={COLORS.primaryText} />
            <Text style={styles.addChipText}>Add Place</Text>
          </TouchableOpacity>
        </View>
        {savedPlaces.map((p) => (
          <View key={p.id} style={styles.card}>
            <View style={styles.rowBetween}>
              <View style={{ flex: 1 }}>
                <Text style={styles.cardTitle}>{p.label}</Text>
                <Text style={styles.meta} numberOfLines={1}>
                  {p.address}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => void userApi.deleteAddress(p.id).then(() => loadAll())}
              >
                <Ionicons name="trash-outline" size={18} color={COLORS.danger} />
              </TouchableOpacity>
            </View>
          </View>
        ))}
      </ScrollView>

      {/* Add Family Member Modal */}
      <Modal visible={memberModalOpen} transparent animationType="slide" onRequestClose={() => setMemberModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Create Family Profile</Text>
            <TextInput
              style={styles.input}
              placeholder="Full Name (e.g. Mom / Aarav)"
              placeholderTextColor={COLORS.textDim}
              value={mName}
              onChangeText={setMName}
            />
            <TextInput
              style={styles.input}
              placeholder="Phone Number"
              placeholderTextColor={COLORS.textDim}
              keyboardType="phone-pad"
              value={mPhone}
              onChangeText={setMPhone}
            />
            <View style={styles.pillGroup}>
              {(["parent", "child", "spouse"] as const).map((r) => (
                <TouchableOpacity
                  key={r}
                  style={[styles.pill, mRel === r && styles.pillActive]}
                  onPress={() => {
                    setMRel(r);
                    if (r === "parent") setMType("senior_citizen");
                    else if (r === "child") setMType("child");
                    else setMType("women_safety");
                  }}
                >
                  <Text style={[styles.pillText, mRel === r && styles.pillTextActive]}>{r}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Prefer Women Driver</Text>
              <Switch value={mWomenPref} onValueChange={setMWomenPref} />
            </View>
            <View style={styles.switchRow}>
              <Text style={styles.switchLabel}>Senior / Mobility Assistance</Text>
              <Switch value={mAssist} onValueChange={setMAssist} />
            </View>
            <TextInput
              style={styles.input}
              placeholder="Guardian Max Fare Limit ₹ (optional)"
              placeholderTextColor={COLORS.textDim}
              keyboardType="numeric"
              value={mMaxFare}
              onChangeText={setMMaxFare}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setMemberModalOpen(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={() => void handleSaveMember()}>
                <Text style={styles.saveText}>Save Profile</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Add Emergency Contact Modal */}
      <Modal visible={contactModalOpen} transparent animationType="slide" onRequestClose={() => setContactModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Add Emergency Contact</Text>
            <TextInput
              style={styles.input}
              placeholder="Contact Name"
              placeholderTextColor={COLORS.textDim}
              value={cName}
              onChangeText={setCName}
            />
            <TextInput
              style={styles.input}
              placeholder="Phone Number"
              placeholderTextColor={COLORS.textDim}
              keyboardType="phone-pad"
              value={cPhone}
              onChangeText={setCPhone}
            />
            <TextInput
              style={styles.input}
              placeholder="Relationship (e.g. Father, Sister)"
              placeholderTextColor={COLORS.textDim}
              value={cRel}
              onChangeText={setCRel}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setContactModalOpen(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={() => void handleSaveContact()}>
                <Text style={styles.saveText}>Save Contact</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Add Saved Place Modal */}
      <Modal visible={placeModalOpen} transparent animationType="slide" onRequestClose={() => setPlaceModalOpen(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Text style={styles.modalTitle}>Save Frequently Visited Place</Text>
            <View style={styles.pillGroup}>
              {["Home", "Hospital", "School", "Office"].map((lbl) => (
                <TouchableOpacity
                  key={lbl}
                  style={[styles.pill, pLabel === lbl && styles.pillActive]}
                  onPress={() => setPLabel(lbl)}
                >
                  <Text style={[styles.pillText, pLabel === lbl && styles.pillTextActive]}>{lbl}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TextInput
              style={styles.input}
              placeholder="Search address (e.g. Model Town, Ludhiana)"
              placeholderTextColor={COLORS.textDim}
              value={pAddress}
              onChangeText={setPAddress}
            />
            <View style={styles.modalActions}>
              <TouchableOpacity style={styles.cancelBtn} onPress={() => setPlaceModalOpen(false)}>
                <Text style={styles.cancelText}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.saveBtn} onPress={() => void handleSavePlace()}>
                <Text style={styles.saveText}>Save Place</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, backgroundColor: COLORS.bg, alignItems: "center", justifyContent: "center", padding: 24, gap: 12 },
  container: { padding: SPACING.lg, gap: 12, paddingBottom: 32 },
  header: { color: COLORS.text, fontSize: 24, fontWeight: "800" },
  sosCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    padding: SPACING.md,
    borderRadius: RADIUS.lg,
    backgroundColor: "rgba(239, 68, 68, 0.14)",
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.45)",
  },
  sosTitle: { color: "#fca5a5", fontSize: 15, fontWeight: "800" },
  sosSub: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  sosBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#dc2626",
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: RADIUS.full,
  },
  sosBtnText: { color: "#fff", fontWeight: "900", fontSize: 14 },
  sectionHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 6 },
  sectionTitle: { color: COLORS.text, fontSize: 16, fontWeight: "800" },
  addChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
  },
  addChipText: { color: COLORS.primaryText, fontSize: 12, fontWeight: "800" },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.md,
    gap: 8,
  },
  rowBetween: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 8 },
  cardTitle: { color: COLORS.text, fontSize: 14, fontWeight: "700" },
  tag: { color: COLORS.primary, fontSize: 12, textTransform: "capitalize" },
  meta: { color: COLORS.textMuted, fontSize: 12 },
  badgesRow: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 },
  safetyPill: {
    fontSize: 10,
    fontWeight: "700",
    color: COLORS.success,
    backgroundColor: COLORS.successBg,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.full,
  },
  bookForBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    backgroundColor: COLORS.primary,
    borderRadius: RADIUS.sm,
    paddingVertical: 8,
  },
  bookForText: { color: COLORS.primaryText, fontSize: 12, fontWeight: "800" },
  smallBtn: { backgroundColor: COLORS.primary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADIUS.sm },
  smallBtnText: { color: COLORS.primaryText, fontSize: 12, fontWeight: "800" },
  smallOutlineBtn: { borderWidth: 1, borderColor: COLORS.borderStrong, paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADIUS.sm },
  smallOutlineText: { color: COLORS.text, fontSize: 12, fontWeight: "700" },
  empty: { color: COLORS.textDim, fontSize: 12 },
  emptyTitle: { color: COLORS.text, fontSize: 20, fontWeight: "800" },
  emptySub: { color: COLORS.textMuted, fontSize: 13, textAlign: "center" },
  primaryBtn: { backgroundColor: COLORS.primary, paddingHorizontal: 20, paddingVertical: 12, borderRadius: RADIUS.md },
  primaryBtnText: { color: COLORS.primaryText, fontWeight: "800" },
  modalBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.75)", justifyContent: "center", padding: 20 },
  modalCard: { backgroundColor: COLORS.surface, borderRadius: RADIUS.lg, padding: 18, gap: 12, borderWidth: 1, borderColor: COLORS.border },
  modalTitle: { color: COLORS.text, fontSize: 17, fontWeight: "800" },
  input: {
    height: 44,
    backgroundColor: COLORS.surfaceElevated,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: 12,
    color: COLORS.text,
  },
  pillGroup: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: RADIUS.full, backgroundColor: COLORS.surfaceElevated, borderWidth: 1, borderColor: COLORS.border },
  pillActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  pillText: { color: COLORS.textMuted, fontSize: 12, fontWeight: "700", textTransform: "capitalize" },
  pillTextActive: { color: COLORS.primaryText },
  switchRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  switchLabel: { color: COLORS.text, fontSize: 13 },
  modalActions: { flexDirection: "row", justifyContent: "flex-end", gap: 10, marginTop: 4 },
  cancelBtn: { paddingHorizontal: 14, paddingVertical: 10 },
  cancelText: { color: COLORS.textMuted, fontWeight: "700" },
  saveBtn: { backgroundColor: COLORS.primary, paddingHorizontal: 16, paddingVertical: 10, borderRadius: RADIUS.md },
  saveText: { color: COLORS.primaryText, fontWeight: "800" },
});
