/** Port of DeliveryV2/pages/help/ShowIdCardV2.jsx — partner ID card (photo, status, name, partner id, mobile, vehicle, validity). */
import React, { useEffect, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { X } from "lucide-react-native";
import Txt from "../../src/components/ui/Txt";
import Spinner from "../../src/components/ui/Spinner";
import { deliveryAPI } from "../../src/api";
import { toast } from "../../src/utils/toast";
import { palette } from "../../src/theme";

const avatarFallback = (name) => `https://ui-avatars.com/api/?name=${encodeURIComponent(name || "Delivery Partner")}&background=ff8100&color=fff&size=128`;

export default function IdCardScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [p, setP] = useState(null);
  const [imgFailed, setImgFailed] = useState(false);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/profile"));

  useEffect(() => {
    deliveryAPI
      .getProfile()
      .then((res) => {
        if (res?.data?.success && res.data.data?.profile) setP(res.data.data.profile);
        else toast.error("Failed to load profile data");
      })
      .catch(() => toast.error("Failed to load ID card data"))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <View style={[styles.root, { justifyContent: "center" }]}>
        <Spinner color="#ff8100" label="Loading ID card..." full />
      </View>
    );
  }
  if (!p) {
    return (
      <View style={[styles.root, { justifyContent: "center", alignItems: "center", gap: 12 }]}>
        <Txt weight={600} style={{ color: palette.gray600 }}>Failed to load ID card data</Txt>
        <Pressable onPress={goBack} style={{ paddingHorizontal: 20, paddingVertical: 10, borderRadius: 12, backgroundColor: palette.black }}>
          <Txt weight={700} style={{ color: palette.white }}>Go Back</Txt>
        </Pressable>
      </View>
    );
  }

  const statusRaw = (p.status || (p.isActive ? "active" : "inactive")).toLowerCase();
  const status = statusRaw.charAt(0).toUpperCase() + statusRaw.slice(1);
  const statusColor = statusRaw === "active" || statusRaw === "approved" ? palette.green500 : statusRaw === "pending" ? "#eab308" : statusRaw === "suspended" || statusRaw === "blocked" ? palette.red500 : palette.gray500;
  const valid = new Date(p.createdAt || Date.now());
  if (p.createdAt) valid.setFullYear(valid.getFullYear() + 1);
  const validTill = valid.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const photo = !imgFailed && (p.profileImage?.url || (typeof p.documents?.photo === "string" ? p.documents.photo : null));
  const vehicle = [p.vehicle?.type ? p.vehicle.type.charAt(0).toUpperCase() + p.vehicle.type.slice(1) : "", p.vehicle?.number || ""].filter(Boolean).join(" - ");
  const id = p.deliveryId || String(p._id || "").slice(-8).toUpperCase() || "N/A";

  return (
    <View style={[styles.root, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <ScrollView contentContainerStyle={{ padding: 20, flexGrow: 1, justifyContent: "center" }}>
        <View style={styles.card}>
          <Pressable onPress={goBack} style={styles.close} hitSlop={10}>
            <X size={20} color={palette.gray700} />
          </Pressable>
          <View style={styles.top}>
            <View style={styles.topBand} />
          </View>
          <View style={styles.photoWrap}>
            <Image source={{ uri: photo || avatarFallback(p.name) }} onError={() => setImgFailed(true)} style={{ width: "100%", height: "100%" }} />
          </View>
          <View style={{ alignItems: "center", paddingHorizontal: 22, paddingBottom: 26 }}>
            <Txt weight={700} style={{ fontSize: 13, color: "#ff8100", letterSpacing: 1 }}>Jharkhand Rasoi</Txt>
            <Txt weight={800} style={{ fontSize: 30, color: palette.gray900, letterSpacing: 3, marginTop: 4 }}>PARTNER</Txt>
            <Txt weight={700} style={{ fontSize: 16, color: palette.gray500, letterSpacing: 6 }}>ID CARD</Txt>
            <View style={[styles.status, { backgroundColor: statusColor }]}>
              <Txt weight={800} style={{ fontSize: 12, color: palette.white, letterSpacing: 1 }}>{status}</Txt>
            </View>
            <View style={styles.details}>
              <View style={{ alignItems: "center", paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: palette.gray100 }}>
                <Txt weight={800} style={{ fontSize: 20, color: palette.gray900, textAlign: "center" }}>{p.name || "Delivery Partner"}</Txt>
                <Txt weight={600} style={styles.cap}>Full Name</Txt>
              </View>
              <View style={{ flexDirection: "row", paddingVertical: 14, borderBottomWidth: vehicle ? 1 : 0, borderBottomColor: palette.gray100 }}>
                <View style={{ flex: 1, alignItems: "center" }}>
                  <Txt weight={800} style={styles.val}>{id}</Txt>
                  <Txt weight={600} style={styles.cap}>Partner ID</Txt>
                </View>
                <View style={{ width: 1, backgroundColor: palette.gray100 }} />
                <View style={{ flex: 1, alignItems: "center" }}>
                  <Txt weight={800} style={styles.val}>{p.phone || "N/A"}</Txt>
                  <Txt weight={600} style={styles.cap}>Mobile</Txt>
                </View>
              </View>
              {vehicle ? (
                <View style={{ alignItems: "center", paddingTop: 14 }}>
                  <Txt weight={800} style={styles.val}>{vehicle}</Txt>
                  <Txt weight={600} style={styles.cap}>Registered Vehicle</Txt>
                </View>
              ) : null}
            </View>
            <Txt style={{ fontSize: 11, color: palette.gray500, textAlign: "center", marginTop: 18, lineHeight: 17 }}>
              This ID card is issued for essential delivery services only.{"\n"}Valid On: {validTill}
            </Txt>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: "#e5e7eb" },
  card: { backgroundColor: palette.white, borderRadius: 28, overflow: "hidden", elevation: 8 },
  close: { position: "absolute", top: 14, right: 14, zIndex: 5, width: 36, height: 36, borderRadius: 18, backgroundColor: "rgba(255,255,255,0.85)", alignItems: "center", justifyContent: "center" },
  top: { height: 120, backgroundColor: palette.gray200, overflow: "hidden" },
  topBand: { position: "absolute", left: -40, right: -40, bottom: -50, height: 100, borderRadius: 100, backgroundColor: "#ff8100", opacity: 0.85 },
  photoWrap: { alignSelf: "center", marginTop: -56, width: 112, height: 112, borderRadius: 56, overflow: "hidden", borderWidth: 4, borderColor: palette.white, backgroundColor: palette.gray100, marginBottom: 14 },
  status: { marginTop: 12, paddingHorizontal: 16, paddingVertical: 5, borderRadius: 999 },
  details: { alignSelf: "stretch", marginTop: 20, padding: 16, borderRadius: 18, backgroundColor: palette.gray50, borderWidth: 1, borderColor: palette.gray100 },
  val: { fontSize: 14, color: palette.gray900, textAlign: "center" },
  cap: { fontSize: 10, color: palette.gray400, letterSpacing: 1, marginTop: 2, textTransform: "uppercase" },
});
