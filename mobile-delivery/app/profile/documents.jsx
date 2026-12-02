/** Port of DeliveryV2/pages/profile/ProfileDocsV2.jsx — vehicle card, Aadhar / PAN / DL status with view, camera and gallery re-upload. */
import React, { useEffect, useState } from "react";
import { Image, Modal, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Eye, Camera, Image as ImageIcon, FileText, X } from "lucide-react-native";
import Screen from "../../src/components/ui/Screen";
import PageHeader from "../../src/components/ui/PageHeader";
import Txt from "../../src/components/ui/Txt";
import Spinner from "../../src/components/ui/Spinner";
import { deliveryAPI } from "../../src/api";
import { launchPicker } from "../../src/utils/pickImage";
import { toast } from "../../src/utils/toast";
import { palette } from "../../src/theme";

const docUrl = (d) => (typeof d?.document === "string" ? d.document : d?.document?.url) || "";
const docStatus = (d) => (!docUrl(d) ? "Not Uploaded" : d.verified ? "Verified" : "Pending Verification");

export default function ProfileDocsScreen() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [updating, setUpdating] = useState(null);
  const [viewer, setViewer] = useState(null);

  const load = () =>
    deliveryAPI
      .getProfile()
      .then((res) => res?.data?.success && setProfile(res.data.data.profile))
      .catch(() => toast.error("Failed to load documents"));
  useEffect(() => {
    load().finally(() => setLoading(false));
  }, []);

  const upload = async (field, source) => {
    const file = await launchPicker(source, { allowsEditing: false, quality: 0.75 });
    if (!file) return;
    setUpdating(field);
    try {
      const fd = new FormData();
      fd.append(field, file);
      const res = await deliveryAPI.updateProfileMultipart(fd);
      if (res?.data?.success) {
        toast.success("Document updated successfully");
        await load();
      }
    } catch (e) {
      toast.error(e?.response?.data?.message || "Upload failed.");
    } finally {
      setUpdating(null);
    }
  };

  const docs = [
    { label: "Aadhar Card", field: "aadharPhoto", data: profile?.documents?.aadhar },
    { label: "PAN Card", field: "panPhoto", data: profile?.documents?.pan },
    { label: "Driving License", field: "drivingLicensePhoto", data: profile?.documents?.drivingLicense },
  ];

  return (
    <Screen bg={palette.gray50} edges={["top", "bottom"]}>
      <PageHeader title="Registration Docs" titleStyle={{ fontSize: 20 }} />
      {loading ? (
        <Spinner full color="#f97316" />
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 20, paddingBottom: 40 }}>
          <View style={styles.vehicle}>
            <View style={styles.vehicleGlow} />
            <Txt weight={800} style={{ fontSize: 10, color: "rgba(255,255,255,0.6)", letterSpacing: 2 }}>VEHICLE REGISTERED</Txt>
            <Txt weight={800} style={{ fontSize: 24, color: palette.white, marginTop: 6, letterSpacing: 1 }}>{profile?.vehicle?.number || profile?.vehicleNumber || "NO # REGISTERED"}</Txt>
            <Txt weight={600} style={{ fontSize: 13, color: "rgba(255,255,255,0.75)", marginTop: 2, textTransform: "capitalize" }}>{profile?.vehicle?.type || profile?.vehicleType || "Standard Bike"}</Txt>
          </View>

          <View style={{ gap: 14 }}>
            {docs.map((d) => {
              const url = docUrl(d.data);
              const status = docStatus(d.data);
              const busy = updating === d.field;
              return (
                <View key={d.field} style={styles.card}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <Txt weight={800} style={{ fontSize: 10, color: palette.gray400, letterSpacing: 1.6 }}>{d.label.toUpperCase()}</Txt>
                      <Txt weight={800} style={{ fontSize: 14, marginTop: 2, color: status === "Verified" ? palette.green600 : status === "Not Uploaded" ? palette.red500 : "#ea580c" }}>{status}</Txt>
                    </View>
                    {busy ? (
                      <Spinner color="#f97316" />
                    ) : (
                      <View style={{ flexDirection: "row", gap: 8 }}>
                        {url ? (
                          <Pressable onPress={() => setViewer({ title: d.label, url })} style={[styles.iconBtn, { backgroundColor: palette.gray50 }]}>
                            <Eye size={16} color={palette.gray600} />
                          </Pressable>
                        ) : null}
                        <Pressable disabled={!!updating} onPress={() => upload(d.field, "camera")} style={[styles.iconBtn, { backgroundColor: "#fff7ed" }]}>
                          <Camera size={16} color="#ea580c" />
                        </Pressable>
                        <Pressable disabled={!!updating} onPress={() => upload(d.field, "library")} style={[styles.iconBtn, { backgroundColor: "#eff6ff" }]}>
                          <ImageIcon size={16} color="#2563eb" />
                        </Pressable>
                      </View>
                    )}
                  </View>
                  {url ? (
                    <Pressable onPress={() => setViewer({ title: d.label, url })} style={styles.preview}>
                      <Image source={{ uri: url }} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
          </View>

          <View style={{ alignItems: "center", gap: 6, opacity: 0.5, paddingVertical: 8 }}>
            <FileText size={22} color={palette.gray500} />
            <Txt weight={800} style={{ fontSize: 10, color: palette.gray500, letterSpacing: 2 }}>OFFICIAL FLEET IDENTITY</Txt>
          </View>
        </ScrollView>
      )}

      <Modal visible={Boolean(viewer)} transparent animationType="fade" onRequestClose={() => setViewer(null)}>
        <Pressable style={styles.backdrop} onPress={() => setViewer(null)}>
          <Pressable style={styles.viewer}>
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 14, borderBottomWidth: 1, borderBottomColor: palette.gray100 }}>
              <Txt weight={800} style={{ fontSize: 15, color: palette.gray900 }}>{viewer?.title}</Txt>
              <Pressable onPress={() => setViewer(null)} style={{ padding: 6, borderRadius: 999, backgroundColor: palette.gray100 }}>
                <X size={18} color={palette.gray700} />
              </Pressable>
            </View>
            {viewer ? <Image source={{ uri: viewer.url }} style={{ width: "100%", height: 420, backgroundColor: palette.gray50 }} resizeMode="contain" /> : null}
          </Pressable>
        </Pressable>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  vehicle: { backgroundColor: "#030712", borderRadius: 28, padding: 24, overflow: "hidden" },
  vehicleGlow: { position: "absolute", right: -40, top: -40, width: 160, height: 160, borderRadius: 80, backgroundColor: "rgba(249,115,22,0.25)" },
  card: { backgroundColor: palette.white, borderRadius: 20, padding: 18, borderWidth: 1, borderColor: palette.gray100 },
  iconBtn: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  preview: { marginTop: 14, height: 140, borderRadius: 14, overflow: "hidden", backgroundColor: palette.gray50 },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.8)", justifyContent: "center", padding: 16 },
  viewer: { backgroundColor: palette.white, borderRadius: 24, overflow: "hidden" },
});
