/** Port of pages/restaurant/UpdateBankDetails.jsx — account holder / number (+confirm) / IFSC, UPI id + QR image, validated save. */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Upload } from "lucide-react-native";
import Screen from "../src/components/ui/Screen";
import PageHeader from "../src/components/ui/PageHeader";
import Txt from "../src/components/ui/Txt";
import Spinner from "../src/components/ui/Spinner";
import Field from "../src/components/ui/Field";
import { restaurantAPI } from "../src/api";
import { pickImage } from "../src/utils/pickImage";
import { toast } from "../src/utils/toast";
import { palette } from "../src/theme";

const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const UPI_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z]{2,64}$/;
const EMPTY = { accountHolderName: "", accountNumber: "", confirmAccountNumber: "", ifscCode: "", upiId: "", upiQrImage: "" };
const BLUE = "#2563eb";

export default function BankDetailsScreen() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploadingQr, setUploadingQr] = useState(false);
  const [lastUpdated, setLastUpdated] = useState("");
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const set = (k) => (v) => setForm((p) => ({ ...p, [k]: v }));

  const updatedAt = useMemo(() => {
    const d = lastUpdated ? new Date(lastUpdated) : null;
    return d && !Number.isNaN(d.getTime()) ? d.toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true }) : "";
  }, [lastUpdated]);

  const validate = () => {
    const e = {};
    const name = form.accountHolderName.trim();
    const acc = form.accountNumber.replace(/\s|-/g, "");
    const conf = form.confirmAccountNumber.replace(/\s|-/g, "");
    const ifsc = form.ifscCode.trim().toUpperCase();
    const upi = form.upiId.trim();
    if (name || acc || ifsc) {
      if (!name) e.accountHolderName = "Account holder name is required";
      if (!acc) e.accountNumber = "Account number is required";
      else if (!/^\d{9,18}$/.test(acc)) e.accountNumber = "Account number must be 9 to 18 digits";
      if (!conf) e.confirmAccountNumber = "Please confirm account number";
      else if (conf !== acc) e.confirmAccountNumber = "Account numbers do not match";
      if (!ifsc) e.ifscCode = "IFSC code is required";
      else if (!IFSC_REGEX.test(ifsc)) e.ifscCode = "Invalid IFSC format (e.g. SBIN0018764)";
    }
    if (upi && !UPI_REGEX.test(upi)) e.upiId = "Invalid UPI ID format (e.g. name@bank)";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const load = useCallback(async () => {
    try {
      setLoading(true);
      const res = await restaurantAPI.getCurrentRestaurant({ noCache: true });
      const doc = res?.data?.data?.restaurant || res?.data?.restaurant;
      if (!doc) return;
      const acc = String(doc.accountNumber || "").replace(/\s|-/g, "");
      setForm({ accountHolderName: String(doc.accountHolderName || ""), accountNumber: acc, confirmAccountNumber: acc, ifscCode: String(doc.ifscCode || "").toUpperCase(), upiId: String(doc.upiId || ""), upiQrImage: typeof doc.upiQrImage === "string" ? doc.upiQrImage : String(doc.upiQrImage?.url || "") });
      setLastUpdated(doc.updatedAt || "");
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to load bank details");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    load();
  }, [load]);

  const uploadQr = async () => {
    const file = await pickImage({ allowsEditing: false });
    if (!file) return;
    try {
      setUploadingQr(true);
      const res = await restaurantAPI.uploadMedia(file, { folder: "food/restaurants/upi-qr" });
      const url = res?.data?.data?.url || res?.data?.url || "";
      if (!url) throw new Error("Upload failed");
      set("upiQrImage")(url);
      toast.success("QR updated successfully");
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to upload QR image.");
    } finally {
      setUploadingQr(false);
    }
  };

  const submit = async () => {
    if (!validate()) return;
    try {
      setSaving(true);
      await restaurantAPI.updateProfile({ accountHolderName: form.accountHolderName.trim(), accountNumber: form.accountNumber.replace(/\s|-/g, ""), ifscCode: form.ifscCode.trim().toUpperCase(), upiId: form.upiId.trim(), upiQrImage: form.upiQrImage.trim() });
      await load();
      setErrors({});
      toast.success("Bank details updated successfully");
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to update bank details");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen bg={palette.gray50} edges={["top", "bottom"]}>
      <PageHeader title="Bank & UPI Details" />
      {loading ? (
        <Spinner full label="Loading details..." color={BLUE} />
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
            <View style={styles.card}>
              <Txt weight={700} style={{ fontSize: 16, color: palette.gray900 }}>Account details</Txt>
              {updatedAt ? <Txt style={{ fontSize: 12, color: palette.gray500, marginTop: 2 }}>Last updated: {updatedAt}</Txt> : null}
              <View style={{ gap: 14, marginTop: 14 }}>
                <Field label="Account holder name" value={form.accountHolderName} onChangeText={set("accountHolderName")} placeholder="Enter account holder name" error={errors.accountHolderName} accent={BLUE} />
                <Field label="Account number" value={form.accountNumber} onChangeText={(t) => set("accountNumber")(t.replace(/\D/g, "").slice(0, 18))} placeholder="Enter account number" keyboardType="number-pad" error={errors.accountNumber} accent={BLUE} />
                <Field label="Confirm account number" value={form.confirmAccountNumber} onChangeText={(t) => set("confirmAccountNumber")(t.replace(/\D/g, "").slice(0, 18))} placeholder="Re-enter account number" keyboardType="number-pad" error={errors.confirmAccountNumber} accent={BLUE} />
                <Field label="IFSC code" value={form.ifscCode} onChangeText={(t) => set("ifscCode")(t.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 11))} placeholder="e.g. SBIN0018764" autoCapitalize="characters" error={errors.ifscCode} accent={BLUE} />
              </View>
            </View>
            <View style={styles.card}>
              <Txt weight={700} style={{ fontSize: 16, color: palette.gray900 }}>UPI details</Txt>
              <View style={{ gap: 14, marginTop: 14 }}>
                <Field label="UPI ID" value={form.upiId} onChangeText={set("upiId")} placeholder="name@bank" autoCapitalize="none" error={errors.upiId} accent={BLUE} />
                <View>
                  <Txt weight={600} style={{ fontSize: 13, color: palette.gray700, marginBottom: 6 }}>UPI QR code</Txt>
                  <Pressable disabled={uploadingQr} onPress={uploadQr} style={styles.qrBox}>
                    {uploadingQr ? (
                      <Spinner color={BLUE} />
                    ) : form.upiQrImage ? (
                      <Image source={{ uri: form.upiQrImage }} style={{ width: 160, height: 160 }} resizeMode="contain" />
                    ) : (
                      <View style={{ alignItems: "center", gap: 6 }}>
                        <Upload size={22} color={palette.gray500} />
                        <Txt weight={500} style={{ fontSize: 13, color: palette.gray600 }}>Upload QR image</Txt>
                      </View>
                    )}
                  </Pressable>
                  {form.upiQrImage && !uploadingQr ? (
                    <Pressable onPress={uploadQr} style={{ alignSelf: "center", marginTop: 8 }}>
                      <Txt weight={600} style={{ fontSize: 13, color: BLUE }}>Change QR</Txt>
                    </Pressable>
                  ) : null}
                </View>
              </View>
            </View>
            <Pressable disabled={saving || uploadingQr} onPress={submit} style={[styles.save, (saving || uploadingQr) && { opacity: 0.6 }]}>
              {saving ? <Spinner color={palette.white} /> : <Txt weight={700} style={{ color: palette.white, fontSize: 15 }}>Save details</Txt>}
            </Pressable>
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: palette.white, borderRadius: 16, borderWidth: 1, borderColor: palette.gray200, padding: 16 },
  qrBox: { height: 190, borderRadius: 14, borderWidth: 1.5, borderStyle: "dashed", borderColor: palette.gray300, alignItems: "center", justifyContent: "center", backgroundColor: palette.gray50 },
  save: { height: 50, borderRadius: 12, backgroundColor: BLUE, alignItems: "center", justifyContent: "center" },
});
