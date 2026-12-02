/**
 * Port of DeliveryV2/pages/profile/ProfileDetailsV2.jsx — profile photo (camera / gallery / remove), rider level + rating,
 * vehicle (edit sheet), bank & payments incl. UPI + QR (edit sheet), verification documents with viewer.
 */
import React, { useCallback, useEffect, useState } from "react";
import { Alert, Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { Camera, Image as ImageIcon, Trash2, CheckCircle, Smartphone, Bike, Car, Truck, Banknote, QrCode, Shield, FileText, Eye, Edit2, X, User } from "lucide-react-native";
import Screen from "../../src/components/ui/Screen";
import PageHeader from "../../src/components/ui/PageHeader";
import Txt from "../../src/components/ui/Txt";
import Spinner from "../../src/components/ui/Spinner";
import BottomSheet from "../../src/components/ui/BottomSheet";
import { deliveryAPI } from "../../src/api";
import { launchPicker, pickImage } from "../../src/utils/pickImage";
import { toast } from "../../src/utils/toast";
import { fonts, palette } from "../../src/theme";

const VEHICLE_TYPES = ["bike", "scooter", "bicycle", "car"];
const firstNum = (...vals) => {
  for (const v of vals) {
    const n = Number(v);
    if (Number.isFinite(n) && n > 0) return n;
  }
  return 0;
};
const vehicleIcon = (t) => {
  const s = String(t || "").toLowerCase();
  if (s.includes("car")) return Car;
  if (s.includes("bike") || s.includes("scooter") || s.includes("motorcycle") || s.includes("bicycle")) return Bike;
  return Truck;
};
const urlOf = (v) => (typeof v === "string" ? v : v?.url) || "";
const emptyBank = (p) => ({
  accountHolderName: p?.documents?.bankDetails?.accountHolderName || "",
  accountNumber: p?.documents?.bankDetails?.accountNumber || "",
  ifscCode: p?.documents?.bankDetails?.ifscCode || "",
  bankName: p?.documents?.bankDetails?.bankName || "",
  panNumber: p?.documents?.pan?.number || "",
  upiId: p?.documents?.bankDetails?.upiId || "",
  upiQrCode: urlOf(p?.documents?.bankDetails?.upiQrCode) || null,
});

function SheetInput({ label, ...rest }) {
  return (
    <View>
      <Txt weight={800} style={styles.sheetLabel}>{label.toUpperCase()}</Txt>
      <TextInput placeholderTextColor={palette.gray400} {...rest} style={styles.sheetInput} />
    </View>
  );
}

export default function ProfileDetailsScreen() {
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [vehicleOpen, setVehicleOpen] = useState(false);
  const [vehicle, setVehicle] = useState({ number: "", brand: "", type: "bike" });
  const [savingVehicle, setSavingVehicle] = useState(false);
  const [bankOpen, setBankOpen] = useState(false);
  const [bank, setBank] = useState(emptyBank(null));
  const [qrFile, setQrFile] = useState(null);
  const [savingBank, setSavingBank] = useState(false);
  const [viewer, setViewer] = useState(null);

  const refresh = useCallback(async () => {
    const res = await deliveryAPI.getProfile();
    const p = res?.data?.data?.profile;
    if (res?.data?.success && p) {
      setProfile(p);
      setBank(emptyBank(p));
    }
  }, []);
  useEffect(() => {
    refresh()
      .catch((e) => toast.error(e?.response?.data?.message || "Failed to load profile data"))
      .finally(() => setLoading(false));
  }, [refresh]);

  const approved = ["approved", "active"].includes(String(profile?.status || "").toLowerCase());
  const rating = firstNum(profile?.metrics?.rating, profile?.ratings?.average, profile?.averageRating, profile?.rating, profile?.stats?.averageRating);
  const ratingCount = firstNum(profile?.metrics?.ratingCount, profile?.ratings?.count, profile?.totalRatings, profile?.reviewCount, profile?.stats?.totalRatings);
  const level = !rating || !ratingCount ? "New Rider" : rating >= 4.8 && ratingCount >= 100 ? "Champion" : rating >= 4.6 && ratingCount >= 50 ? "Elite" : rating >= 4.3 && ratingCount >= 20 ? "Pro" : rating >= 4.0 && ratingCount >= 10 ? "Rising" : "Starter";
  const photo = profile?.profileImage?.url || urlOf(profile?.documents?.photo) || null;
  const vNum = profile?.vehicle?.number || "";
  const VIcon = vehicleIcon(profile?.vehicle?.type);
  const docLabel = (d) => (!urlOf(d?.document) ? "Not uploaded" : d?.verified || approved ? "Verified" : "Pending Verification");
  const docNum = (d) => String(d?.number || d?.idNumber || d?.documentNumber || "").trim();

  const uploadPhoto = async (source) => {
    const file = await launchPicker(source, { aspect: [1, 1] });
    if (!file) return;
    try {
      setUploadingPhoto(true);
      const fd = new FormData();
      fd.append("profilePhoto", file);
      const res = await deliveryAPI.updateProfileMultipart(fd);
      if (res?.data?.success) {
        toast.success("Profile photo updated");
        await refresh();
      } else toast.error(res?.data?.message || "Update failed");
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to upload photo.");
    } finally {
      setUploadingPhoto(false);
    }
  };
  const removePhoto = () =>
    Alert.alert("Are you sure?", "This will remove your current profile picture.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: async () => {
          try {
            setUploadingPhoto(true);
            await deliveryAPI.updateProfileDetails({ profilePhoto: "" });
            toast.success("Profile photo removed");
            await refresh();
          } catch (e) {
            toast.error(e?.response?.data?.message || "Delete failed");
          } finally {
            setUploadingPhoto(false);
          }
        },
      },
    ]);

  const saveVehicle = async () => {
    const num = vehicle.number.trim();
    const brand = vehicle.brand.trim();
    if (!num) return toast.error("Vehicle number is required");
    if (!brand) return toast.error("Vehicle brand is required");
    if (!/^[A-Z]{2}[0-9]{1,2}[A-Z]{0,2}[0-9]{4}$/i.test(num.replace(/\s+/g, ""))) return toast.error("Please enter a valid vehicle number (e.g. MH12AB1234)");
    try {
      setSavingVehicle(true);
      await deliveryAPI.updateProfileDetails({ vehicle: { number: num, brand, type: vehicle.type } });
      setVehicleOpen(false);
      toast.success("Vehicle details updated!");
      await refresh();
    } catch {
      toast.error("Failed to update vehicle details");
    } finally {
      setSavingVehicle(false);
    }
    return undefined;
  };

  const saveBank = async () => {
    const { accountNumber, ifscCode, panNumber, upiId } = bank;
    if (accountNumber && !/^\d{9,18}$/.test(accountNumber.trim())) return toast.error("Invalid Account Number (9-18 digits)");
    if (ifscCode && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(ifscCode.trim().toUpperCase())) return toast.error("Invalid IFSC Code (e.g. SBIN0001234)");
    if (panNumber && !/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(panNumber.trim().toUpperCase())) return toast.error("Invalid PAN Card format (e.g. ABCDE1234F)");
    if (upiId && !/^[\w.-]+@[\w.-]+$/.test(upiId.trim())) return toast.error("Invalid UPI ID (e.g. user@bank)");
    try {
      setSavingBank(true);
      const fd = new FormData();
      fd.append("documents[bankDetails][accountHolderName]", bank.accountHolderName.trim());
      fd.append("documents[bankDetails][accountNumber]", bank.accountNumber.trim());
      fd.append("documents[bankDetails][ifscCode]", bank.ifscCode.trim().toUpperCase());
      fd.append("documents[bankDetails][bankName]", bank.bankName.trim());
      fd.append("documents[bankDetails][upiId]", bank.upiId.trim());
      fd.append("documents[pan][number]", bank.panNumber.trim().toUpperCase());
      if (qrFile) fd.append("upiQrCode", qrFile);
      await deliveryAPI.updateProfile(fd);
      toast.success("Bank details updated");
      setBankOpen(false);
      setQrFile(null);
      await refresh();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Update failed");
    } finally {
      setSavingBank(false);
    }
    return undefined;
  };
  const pickQr = async () => {
    const f = await pickImage({ allowsEditing: false, title: "Upload UPI QR" });
    if (f) {
      setQrFile(f);
      toast.success("UPI QR selected");
    }
  };
  const b = (k) => (v) => setBank((p) => ({ ...p, [k]: v }));

  if (loading) {
    return (
      <Screen bg={palette.gray50} edges={["top", "bottom"]}>
        <PageHeader title="Profile" />
        <Spinner full color="#f97316" label="Initializing Profile..." />
      </Screen>
    );
  }

  return (
    <Screen bg={palette.gray50} edges={["top", "bottom"]}>
      <PageHeader title="Profile" titleStyle={{ fontSize: 20 }} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 20, paddingBottom: 48 }}>
        <View style={[styles.card, { alignItems: "center", paddingTop: 24 }]}>
          <View>
            <View style={styles.avatar}>{photo ? <Image source={{ uri: photo }} style={{ width: "100%", height: "100%" }} /> : <User size={44} color={palette.gray400} />}</View>
            {uploadingPhoto ? (
              <View style={[styles.avatar, styles.avatarBusy]}>
                <Spinner color={palette.white} />
              </View>
            ) : null}
          </View>
          <View style={{ flexDirection: "row", gap: 10, marginTop: 12 }}>
            <Pressable disabled={uploadingPhoto} onPress={() => uploadPhoto("camera")} style={[styles.photoBtn, { backgroundColor: "#fff7ed" }]}>
              <Camera size={16} color="#ea580c" />
            </Pressable>
            <Pressable disabled={uploadingPhoto} onPress={() => uploadPhoto("library")} style={[styles.photoBtn, { backgroundColor: "#eff6ff" }]}>
              <ImageIcon size={16} color="#2563eb" />
            </Pressable>
            {photo ? (
              <Pressable disabled={uploadingPhoto} onPress={removePhoto} style={[styles.photoBtn, { backgroundColor: palette.red50 }]}>
                <Trash2 size={16} color={palette.red600} />
              </Pressable>
            ) : null}
          </View>
          <Txt weight={800} style={{ fontSize: 20, color: palette.gray900, marginTop: 12 }}>{profile?.name || "Delivery Partner"}</Txt>
          <Txt weight={600} style={{ fontSize: 12, color: palette.gray500 }}>Delivery Partner{profile?.location?.city ? ` • ${profile.location.city}` : ""}</Txt>
          <View style={{ flexDirection: "row", gap: 8, marginTop: 10, flexWrap: "wrap", justifyContent: "center" }}>
            <View style={[styles.chip, { backgroundColor: approved ? "#dcfce7" : "#fef3c7" }]}>
              <CheckCircle size={12} color={approved ? palette.green600 : "#b45309"} />
              <Txt weight={700} style={{ fontSize: 11, color: approved ? palette.green600 : "#b45309", textTransform: "capitalize" }}>{approved ? "Approved" : profile?.status || "Pending"}</Txt>
            </View>
            {profile?.phone ? (
              <View style={[styles.chip, { backgroundColor: palette.gray100 }]}>
                <Smartphone size={12} color={palette.gray600} />
                <Txt weight={700} style={{ fontSize: 11, color: palette.gray700 }}>{profile.phone}</Txt>
              </View>
            ) : null}
          </View>
        </View>

        <View style={{ flexDirection: "row", gap: 12 }}>
          <View style={styles.stat}>
            <Txt weight={800} style={styles.statLabel}>RIDER LEVEL</Txt>
            <Txt weight={800} style={styles.statValue}>{level}</Txt>
          </View>
          <View style={styles.stat}>
            <Txt weight={800} style={styles.statLabel}>TOTAL RATING</Txt>
            <Txt weight={800} style={styles.statValue}>{rating ? `${rating.toFixed(1)}${ratingCount ? ` (${ratingCount})` : ""}` : "-"}</Txt>
          </View>
        </View>

        <View>
          <View style={styles.secHead}>
            <VIcon size={16} color={palette.gray500} />
            <Txt weight={800} style={styles.secTitle}>VEHICLE ASSETS</Txt>
          </View>
          <View style={[styles.card, styles.rowCard]}>
            <View style={[styles.rowIcon, { backgroundColor: "#eff6ff" }]}>
              <VIcon size={18} color="#2563eb" />
            </View>
            <View style={{ flex: 1 }}>
              <Txt weight={800} style={styles.rowLabel}>VEHICLE DETAILS</Txt>
              <Txt weight={700} numberOfLines={1} style={{ fontSize: 14, color: palette.gray900 }}>{[profile?.vehicle?.type, profile?.vehicle?.brand, vNum].filter(Boolean).map((v) => String(v).toUpperCase()).join(" • ") || "N/A"}</Txt>
            </View>
            {!vNum ? (
              <View style={[styles.chip, { backgroundColor: palette.red50 }]}>
                <Txt weight={700} style={{ fontSize: 10, color: palette.red600 }}>Missing</Txt>
              </View>
            ) : null}
            <Pressable
              onPress={() => {
                setVehicle({ number: vNum, brand: profile?.vehicle?.brand || "", type: profile?.vehicle?.type || "bike" });
                setVehicleOpen(true);
              }}
              style={styles.editIcon}
              hitSlop={6}
            >
              <Edit2 size={15} color={palette.gray600} />
            </Pressable>
          </View>
        </View>

        <View>
          <View style={[styles.secHead, { justifyContent: "space-between" }]}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
              <Banknote size={16} color={palette.gray500} />
              <Txt weight={800} style={styles.secTitle}>BANK & PAYMENTS</Txt>
            </View>
            <Pressable
              onPress={() => {
                setBank(emptyBank(profile));
                setQrFile(null);
                setBankOpen(true);
              }}
              hitSlop={6}
            >
              <Txt weight={800} style={{ fontSize: 12, color: "#ea580c" }}>Edit Details</Txt>
            </Pressable>
          </View>
          <View style={styles.bankCard}>
            <View style={styles.bankGlow} />
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
              <View>
                <Txt weight={800} style={{ fontSize: 10, color: "rgba(255,255,255,0.55)", letterSpacing: 1.6 }}>BANK ACCOUNT</Txt>
                <Txt weight={800} style={{ fontSize: 16, color: palette.white, marginTop: 2 }}>{bank.bankName || "Link Account"}</Txt>
              </View>
              <Banknote size={22} color="rgba(255,255,255,0.7)" />
            </View>
            <Txt weight={700} style={{ fontSize: 17, color: palette.white, letterSpacing: 2, marginTop: 22 }}>{bank.accountNumber ? `•••• •••• •••• ${bank.accountNumber.slice(-4)}` : "XXXX XXXX XXXX XXXX"}</Txt>
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 10 }}>
              <Txt weight={600} numberOfLines={1} style={{ flex: 1, fontSize: 12, color: "rgba(255,255,255,0.8)" }}>{bank.accountHolderName || "Account Holder"}</Txt>
              <View style={{ alignItems: "flex-end" }}>
                <Txt weight={800} style={{ fontSize: 9, color: "rgba(255,255,255,0.55)", letterSpacing: 1.2 }}>IFSC CODE</Txt>
                <Txt weight={700} style={{ fontSize: 12, color: palette.white }}>{bank.ifscCode || "—"}</Txt>
              </View>
            </View>
          </View>
          <View style={[styles.card, styles.rowCard, { marginTop: 10 }]}>
            <View style={[styles.rowIcon, { backgroundColor: "#f5f3ff" }]}>
              <Smartphone size={18} color="#7c3aed" />
            </View>
            <View style={{ flex: 1 }}>
              <Txt weight={800} style={styles.rowLabel}>UPI ID</Txt>
              <Txt weight={700} style={{ fontSize: 14, color: palette.gray900 }}>{bank.upiId || "Not added"}</Txt>
            </View>
            {bank.upiQrCode ? (
              <Pressable onPress={() => setViewer({ name: "UPI Scanner", url: bank.upiQrCode })} style={styles.editIcon}>
                <QrCode size={16} color={palette.gray700} />
              </Pressable>
            ) : null}
          </View>
        </View>

        <View>
          <View style={styles.secHead}>
            <Shield size={16} color={palette.gray500} />
            <Txt weight={800} style={styles.secTitle}>VERIFICATION DOCS</Txt>
          </View>
          <View style={{ gap: 10 }}>
            {[
              { Icon: FileText, label: "Aadhar Card", doc: profile?.documents?.aadhar },
              { Icon: FileText, label: "PAN Card", doc: profile?.documents?.pan },
              { Icon: Truck, label: "Driving License", doc: profile?.documents?.drivingLicense, number: profile?.documents?.drivingLicense?.number || profile?.drivingLicenseNumber },
            ].map((it) => {
              const status = docLabel(it.doc);
              return (
                <View key={it.label} style={[styles.card, styles.rowCard]}>
                  <View style={[styles.rowIcon, { backgroundColor: palette.gray50 }]}>
                    <it.Icon size={18} color={palette.gray600} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Txt weight={700} style={{ fontSize: 14, color: palette.gray900 }}>{it.label}</Txt>
                    <Txt weight={700} style={{ fontSize: 11, color: status === "Verified" ? palette.green600 : status === "Not uploaded" ? palette.red500 : "#ea580c" }}>{status}</Txt>
                    <Txt style={{ fontSize: 11, color: palette.gray500 }}>{it.number || docNum(it.doc) || "Number not added"}</Txt>
                  </View>
                  {urlOf(it.doc?.document) ? (
                    <Pressable onPress={() => setViewer({ name: it.label, url: urlOf(it.doc.document) })} style={styles.editIcon}>
                      <Eye size={16} color={palette.gray700} />
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
          </View>
        </View>
      </ScrollView>

      <BottomSheet visible={vehicleOpen} onClose={() => setVehicleOpen(false)}>
        <ScrollView contentContainerStyle={{ padding: 20, gap: 16 }} keyboardShouldPersistTaps="handled">
          <View style={styles.sheetHead}>
            <Txt weight={800} style={{ fontSize: 18, color: palette.gray900 }}>Vehicle Details</Txt>
            <Pressable onPress={() => setVehicleOpen(false)} hitSlop={8}>
              <X size={20} color={palette.gray500} />
            </Pressable>
          </View>
          <View>
            <Txt weight={800} style={styles.sheetLabel}>VEHICLE TYPE</Txt>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {VEHICLE_TYPES.map((t) => {
                const on = String(vehicle.type).toLowerCase() === t;
                return (
                  <Pressable key={t} onPress={() => setVehicle((p) => ({ ...p, type: t }))} style={[styles.typeBtn, on && { backgroundColor: palette.black, borderColor: palette.black }]}>
                    <Txt weight={700} style={{ fontSize: 12, color: on ? palette.white : palette.gray700, textTransform: "capitalize" }}>{t}</Txt>
                  </Pressable>
                );
              })}
            </View>
          </View>
          <SheetInput label="Vehicle Name/Brand" value={vehicle.brand} onChangeText={(t) => setVehicle((p) => ({ ...p, brand: t }))} placeholder="e.g. Honda Activa" />
          <SheetInput label="Vehicle Number" value={vehicle.number} onChangeText={(t) => setVehicle((p) => ({ ...p, number: t.toUpperCase().replace(/[^A-Z0-9]/g, "") }))} placeholder="e.g. JH01AB1234" autoCapitalize="characters" />
          <Pressable disabled={savingVehicle} onPress={saveVehicle} style={[styles.sheetSave, savingVehicle && { opacity: 0.7 }]}>
            {savingVehicle ? <Spinner color={palette.white} /> : <Txt weight={800} style={styles.sheetSaveTxt}>SAVE CHANGES</Txt>}
          </Pressable>
        </ScrollView>
      </BottomSheet>

      <BottomSheet visible={bankOpen} onClose={() => setBankOpen(false)} maxHeightRatio={0.85}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView contentContainerStyle={{ padding: 20, gap: 14 }} keyboardShouldPersistTaps="handled">
            <View style={styles.sheetHead}>
              <Txt weight={800} style={{ fontSize: 18, color: palette.gray900 }}>Bank & Payments</Txt>
              <Pressable onPress={() => setBankOpen(false)} hitSlop={8}>
                <X size={20} color={palette.gray500} />
              </Pressable>
            </View>
            <SheetInput label="Account Holder Name" value={bank.accountHolderName} onChangeText={b("accountHolderName")} placeholder="As per bank records" />
            <SheetInput label="Account Number" value={bank.accountNumber} onChangeText={(t) => b("accountNumber")(t.replace(/\D/g, "").slice(0, 18))} keyboardType="number-pad" placeholder="9-18 digits" />
            <SheetInput label="IFSC Code" value={bank.ifscCode} onChangeText={(t) => b("ifscCode")(t.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 11))} autoCapitalize="characters" placeholder="e.g. SBIN0001234" />
            <SheetInput label="Bank Name" value={bank.bankName} onChangeText={b("bankName")} placeholder="e.g. State Bank of India" />
            <SheetInput label="PAN Number" value={bank.panNumber} onChangeText={(t) => b("panNumber")(t.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10))} autoCapitalize="characters" placeholder="e.g. ABCDE1234F" />
            <SheetInput label="UPI ID" value={bank.upiId} onChangeText={b("upiId")} autoCapitalize="none" placeholder="user@bank" />
            <View>
              <Txt weight={800} style={styles.sheetLabel}>UPI QR CODE</Txt>
              <Pressable onPress={pickQr} style={styles.qrPick}>
                {qrFile || bank.upiQrCode ? (
                  <Image source={{ uri: qrFile?.uri || bank.upiQrCode }} style={{ width: 110, height: 110 }} resizeMode="contain" />
                ) : (
                  <View style={{ alignItems: "center", gap: 4 }}>
                    <QrCode size={22} color={palette.gray500} />
                    <Txt weight={600} style={{ fontSize: 12, color: palette.gray500 }}>Upload QR</Txt>
                  </View>
                )}
              </Pressable>
            </View>
            <Pressable disabled={savingBank} onPress={saveBank} style={[styles.sheetSave, savingBank && { opacity: 0.7 }]}>
              {savingBank ? <Spinner color={palette.white} /> : <Txt weight={800} style={styles.sheetSaveTxt}>SAVE DETAILS</Txt>}
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      </BottomSheet>

      <Modal visible={Boolean(viewer)} transparent animationType="fade" onRequestClose={() => setViewer(null)}>
        <Pressable style={styles.backdrop} onPress={() => setViewer(null)}>
          <Pressable style={styles.viewer}>
            <View style={[styles.sheetHead, { padding: 14, borderBottomWidth: 1, borderBottomColor: palette.gray100 }]}>
              <Txt weight={800} style={{ fontSize: 15, color: palette.gray900 }}>{viewer?.name}</Txt>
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
  card: { backgroundColor: palette.white, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: palette.gray100 },
  avatar: { width: 104, height: 104, borderRadius: 52, overflow: "hidden", backgroundColor: palette.gray100, alignItems: "center", justifyContent: "center", borderWidth: 3, borderColor: palette.white, elevation: 3 },
  avatarBusy: { position: "absolute", top: 0, left: 0, backgroundColor: "rgba(0,0,0,0.4)" },
  photoBtn: { width: 40, height: 40, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  chip: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999 },
  stat: { flex: 1, backgroundColor: palette.white, borderRadius: 18, padding: 14, borderWidth: 1, borderColor: palette.gray100 },
  statLabel: { fontSize: 9, color: palette.gray400, letterSpacing: 1.4 },
  statValue: { fontSize: 16, color: palette.gray900, marginTop: 4 },
  secHead: { flexDirection: "row", alignItems: "center", gap: 6, marginBottom: 10, paddingHorizontal: 2 },
  secTitle: { fontSize: 11, color: palette.gray500, letterSpacing: 1.6 },
  rowCard: { flexDirection: "row", alignItems: "center", gap: 12, padding: 14 },
  rowIcon: { width: 40, height: 40, borderRadius: 14, alignItems: "center", justifyContent: "center" },
  rowLabel: { fontSize: 9, color: palette.gray400, letterSpacing: 1.4, marginBottom: 1 },
  editIcon: { width: 34, height: 34, borderRadius: 12, backgroundColor: palette.gray50, alignItems: "center", justifyContent: "center" },
  bankCard: { backgroundColor: "#111827", borderRadius: 24, padding: 20, overflow: "hidden" },
  bankGlow: { position: "absolute", right: -30, top: -30, width: 140, height: 140, borderRadius: 70, backgroundColor: "rgba(249,115,22,0.22)" },
  sheetHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  sheetLabel: { fontSize: 10, color: palette.gray400, letterSpacing: 1.6, marginBottom: 6 },
  sheetInput: { height: 50, backgroundColor: palette.gray50, borderWidth: 1, borderColor: palette.gray100, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 0, fontFamily: fonts.bold, fontSize: 14, color: palette.gray900, includeFontPadding: false },
  typeBtn: { flex: 1, height: 42, borderRadius: 12, borderWidth: 1, borderColor: palette.gray200, alignItems: "center", justifyContent: "center" },
  qrPick: { height: 130, borderRadius: 14, borderWidth: 1.5, borderStyle: "dashed", borderColor: palette.gray300, alignItems: "center", justifyContent: "center", backgroundColor: palette.gray50 },
  sheetSave: { height: 58, borderRadius: 18, backgroundColor: palette.black, alignItems: "center", justifyContent: "center", marginTop: 6 },
  sheetSaveTxt: { color: palette.white, fontSize: 14, letterSpacing: 2 },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.8)", justifyContent: "center", padding: 16 },
  viewer: { backgroundColor: palette.white, borderRadius: 24, overflow: "hidden" },
});
