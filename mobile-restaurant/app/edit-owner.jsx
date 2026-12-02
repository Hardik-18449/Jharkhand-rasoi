/**
 * Port of pages/restaurant/EditOwner.jsx ("Contact details"). On web every field is read-only (changes go through admin),
 * so this screen shows the same sections read-only: pending-update banner, owner photo, contact, location/zone, financial.
 */
import React, { useEffect, useState } from "react";
import { Image, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Clock, User, X } from "lucide-react-native";
import Screen from "../src/components/ui/Screen";
import PageHeader from "../src/components/ui/PageHeader";
import Txt from "../src/components/ui/Txt";
import Spinner from "../src/components/ui/Spinner";
import Field from "../src/components/ui/Field";
import { restaurantAPI, zoneAPI } from "../src/api";
import { palette, rt } from "../src/theme";

function Section({ title, sub, children }) {
  return (
    <View style={styles.card}>
      <Txt weight={700} style={{ fontSize: 15, color: palette.gray900 }}>{title}</Txt>
      {sub ? <Txt weight={600} style={{ fontSize: 10, color: palette.gray400, letterSpacing: 1, marginTop: 1 }}>{sub}</Txt> : null}
      <View style={{ gap: 12, marginTop: 12 }}>{children}</View>
    </View>
  );
}
const RO = (props) => <Field {...props} editable={false} inputStyle={{ color: palette.gray500 }} />;

export default function EditOwnerScreen() {
  const [loading, setLoading] = useState(true);
  const [d, setD] = useState(null);
  const [zones, setZones] = useState([]);
  const [viewPhoto, setViewPhoto] = useState(false);

  useEffect(() => {
    restaurantAPI
      .getCurrentRestaurant({ noCache: true })
      .then((res) => setD(res?.data?.data?.restaurant || res?.data?.restaurant || null))
      .catch(() => {})
      .finally(() => setLoading(false));
    zoneAPI
      .getPublicZones()
      .then((res) => {
        const list = res?.data?.data?.zones || res?.data?.zones || res?.data?.data || [];
        setZones(Array.isArray(list) ? list : []);
      })
      .catch(() => {});
  }, []);

  const loc = d?.location || {};
  const photo = d?.profileImage?.url || (typeof d?.profileImage === "string" ? d.profileImage : null);
  const zone = zones.find((z) => String(z?._id || z?.id) === String(d?.zoneId || ""));
  const zoneLabel = zone ? zone.name || zone.zoneName || zone.serviceLocation : d?.zoneId ? "Assigned zone" : "";
  const pending = d?.status === "pending" && (d?.approvedAt || (d?.pendingUpdateReason && d.pendingUpdateReason !== "New Registration"));

  return (
    <Screen bg={palette.gray50} edges={["top", "bottom"]}>
      <PageHeader title="Contact details" />
      {loading ? (
        <Spinner full color={rt.primary} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 48 }}>
          {pending ? (
            <View style={styles.pending}>
              <View style={styles.pendingIcon}>
                <Clock size={18} color="#b45309" />
              </View>
              <View style={{ flex: 1 }}>
                <Txt weight={700} style={{ fontSize: 14, color: "#92400e" }}>{d.pendingUpdateReason || "Update Pending"}</Txt>
                <Txt style={{ fontSize: 12, color: "#b45309", marginTop: 2 }}>
                  Your restaurant <Txt weight={700} style={{ fontSize: 12, color: "#b45309" }}>{d.pendingUpdateReason || "profile update"}</Txt> is pending approval. Please wait for admin response.
                </Txt>
              </View>
            </View>
          ) : null}

          <View style={[styles.card, { alignItems: "center" }]}>
            <View style={styles.avatar}>{photo ? <Image source={{ uri: photo }} style={{ width: "100%", height: "100%" }} /> : <User size={40} color={palette.gray400} />}</View>
            <Pressable disabled={!photo} onPress={() => setViewPhoto(true)} style={[styles.photoBtn, !photo && { opacity: 0.5 }]}>
              <Txt weight={600} style={{ fontSize: 13, color: rt.primary }}>Photo View</Txt>
            </Pressable>
          </View>

          <Section title="Contact Information">
            <RO label="Restaurant Name" value={d?.restaurantName || d?.name || ""} />
            <RO label="Owner Name" value={d?.ownerName || d?.name || ""} />
            <RO label="Login Phone Number" value={d?.ownerPhone || d?.phone || ""} />
            <RO label="Primary Contact Number" value={d?.primaryContactNumber || ""} />
            <RO label="Email Address" value={d?.ownerEmail || d?.email || ""} />
            <RO label="Restaurant Type" value={d?.pureVegRestaurant ? "Pure Veg" : "Veg & Non-Veg"} />
          </Section>

          <Section title="Restaurant Location" sub="ZONE & ADDRESS">
            <RO label="Service Zone*" value={zoneLabel} placeholder="Select a zone" />
            <RO value={loc.addressLine1 || ""} placeholder="Shop no. / building no." />
            <RO value={loc.area || d?.area || ""} placeholder="Area / Sector / Locality*" />
            <View style={{ flexDirection: "row", gap: 10 }}>
              <RO style={{ flex: 1 }} value={loc.city || d?.city || ""} placeholder="City*" />
              <RO style={{ flex: 1 }} value={String(loc.pincode || d?.pincode || "")} placeholder="Pincode" />
            </View>
            <RO value={loc.landmark || d?.landmark || ""} placeholder="Nearby landmark (optional)" />
          </Section>

          <Section title="Financial Details">
            <RO label="PAN Number" value={d?.panNumber || ""} />
            <RO label="Name on PAN Card" value={d?.nameOnPan || ""} />
            <RO label="Bank Account Number" value={d?.accountNumber || ""} />
            <RO label="Account Type" value={d?.accountType ? String(d.accountType).charAt(0).toUpperCase() + String(d.accountType).slice(1) : ""} />
            <RO label="IFSC Code" value={d?.ifscCode || ""} />
            <RO label="UPI ID (Optional)" value={d?.upiId || ""} placeholder="name@okaxis" />
          </Section>
          <Txt style={{ fontSize: 12, color: palette.gray500, textAlign: "center" }}>To change these details, contact support. Updates are approved by admin.</Txt>
        </ScrollView>
      )}
      <Modal visible={viewPhoto} transparent animationType="fade" onRequestClose={() => setViewPhoto(false)}>
        <View style={styles.viewer}>
          <Pressable onPress={() => setViewPhoto(false)} style={{ position: "absolute", top: 48, right: 20, padding: 6 }} hitSlop={10}>
            <X size={24} color={palette.white} />
          </Pressable>
          {photo ? <Image source={{ uri: photo }} style={{ width: "100%", height: "80%" }} resizeMode="contain" /> : null}
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: palette.white, borderRadius: 16, borderWidth: 1, borderColor: palette.gray200, padding: 16 },
  pending: { flexDirection: "row", gap: 12, padding: 14, borderRadius: 14, backgroundColor: "#fffbeb", borderWidth: 1, borderColor: "#fde68a" },
  pendingIcon: { width: 36, height: 36, borderRadius: 18, backgroundColor: "#fef3c7", alignItems: "center", justifyContent: "center" },
  avatar: { width: 96, height: 96, borderRadius: 48, overflow: "hidden", backgroundColor: palette.gray100, alignItems: "center", justifyContent: "center" },
  photoBtn: { marginTop: 12, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 999, borderWidth: 1, borderColor: rt.border, backgroundColor: rt.primarySoft },
  viewer: { flex: 1, backgroundColor: "rgba(0,0,0,0.92)", alignItems: "center", justifyContent: "center" },
});
