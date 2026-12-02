/**
 * Port of DeliveryV2/pages/auth/SignupStep2.jsx — upload documents (camera / gallery → /uploads), then
 * POST /food/delivery/register with the step-1 details + document URLs (falls back to completeProfile when the
 * account already exists). Success shows the "under review" state like web.
 */
import React, { useEffect, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { Upload, X, Check, Camera, Image as ImageIcon, AlertCircle, CheckCircle2 } from "lucide-react-native";
import Screen from "../../src/components/ui/Screen";
import PageHeader from "../../src/components/ui/PageHeader";
import Txt from "../../src/components/ui/Txt";
import Spinner from "../../src/components/ui/Spinner";
import { deliveryAPI } from "../../src/api";
import { getModuleFcmToken } from "../../src/auth/session";
import { launchPicker } from "../../src/utils/pickImage";
import { localStore } from "../../src/utils/storage";
import { toast } from "../../src/utils/toast";
import { palette } from "../../src/theme";
const SIGNUP_DETAILS_KEY = "deliverySignupDetails"; // same key as signup/details.jsx (web localStorage key)

const DOCS_KEY = "deliverySignupDocs";
const GREEN = "#00B761";
const DOCS = [
  ["profilePhoto", "Profile Photo", true],
  ["aadharFrontPhoto", "Aadhar Card (Front)", true],
  ["aadharBackPhoto", "Aadhar Card (Back)", true],
  ["panPhoto", "PAN Card Photo", true],
  ["drivingLicenseFrontPhoto", "Driving License (Front)", false],
  ["drivingLicenseBackPhoto", "Driving License (Back)", false],
  ["rcPhoto", "RC (Registration Certificate)", true],
];
const readDocs = () => {
  try {
    return JSON.parse(localStore.getItem(DOCS_KEY) || "{}") || {};
  } catch {
    return {};
  }
};
const friendlyError = (e) => {
  const raw = e?.response?.data?.message || e?.response?.data?.error || e?.message || "";
  const l = raw.toLowerCase();
  if (/E11000 duplicate key error/i.test(raw) || l.includes("already registered") || l.includes("already exists") || l.includes("duplicate")) {
    if (l.includes("vehicle")) return "This vehicle number is already registered. Please use a different vehicle number.";
    if (l.includes("pan")) return "This PAN number is already registered.";
    if (l.includes("aadhar")) return "This Aadhar number is already registered.";
    if (l.includes("license") || l.includes("driving")) return "This driving license number is already registered.";
    if (l.includes("phone")) return "This phone number is already registered. Please login instead.";
    return "This account detail is already registered. Please check your information.";
  }
  return raw || "Failed to register. Please try again.";
};

export default function SignupDocumentsScreen() {
  const router = useRouter();
  const [docs, setDocs] = useState(readDocs); // { key: { url } }
  const [uploading, setUploading] = useState({});
  const [uploadErrors, setUploadErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    localStore.setItem(DOCS_KEY, JSON.stringify(docs));
  }, [docs]);

  const upload = async (key, label, source) => {
    const file = await launchPicker(source, { allowsEditing: false, quality: 0.7 });
    if (!file) return;
    setUploading((p) => ({ ...p, [key]: true }));
    setUploadErrors((p) => ({ ...p, [key]: null }));
    try {
      const res = await deliveryAPI.uploadMedia(file, { folder: "delivery" });
      const url = res?.data?.data?.url || res?.data?.url;
      if (!url) throw new Error("No URL returned from server");
      setDocs((p) => ({ ...p, [key]: { url, sizeKb: file.size ? Math.round(file.size / 1024) : undefined } }));
      toast.success(`${label} uploaded successfully`);
    } catch (e) {
      const msg = e?.response?.data?.message || e?.message || "Upload failed. Please try again.";
      setUploadErrors((p) => ({ ...p, [key]: msg }));
      toast.error(`Failed to upload ${label}: ${msg}`);
    } finally {
      setUploading((p) => ({ ...p, [key]: false }));
    }
  };

  const submit = async () => {
    if (Object.values(uploading).some(Boolean)) return toast.error("Please wait for all documents to finish uploading.");
    let details;
    try {
      details = JSON.parse(localStore.getItem(SIGNUP_DETAILS_KEY) || "null");
    } catch {
      details = null;
    }
    if (!details?.name) {
      toast.error("Session expired. Please fill your details again.");
      router.replace("/signup/details");
      return undefined;
    }
    for (const [key, label, required] of DOCS) {
      if (required && !docs[key]?.url) return toast.error(`${label} is required and must be uploaded`);
    }
    const payload = {
      name: details.name || "",
      phone: String(details.phone || "").replace(/\D/g, "").slice(0, 15),
      email: details.email ? String(details.email).trim() : undefined,
      ref: details.ref ? String(details.ref).trim() : undefined,
      countryCode: details.countryCode || "+91",
      address: details.address || "",
      city: details.city || "",
      state: details.state || "",
      vehicleType: details.vehicleType || "bike",
      vehicleName: details.vehicleName || "",
      vehicleNumber: details.vehicleNumber || "",
      drivingLicenseNumber: details.drivingLicenseNumber ? details.drivingLicenseNumber.trim() : undefined,
      panNumber: details.panNumber ? details.panNumber.toUpperCase().trim() : undefined,
      aadharNumber: details.aadharNumber ? String(details.aadharNumber).replace(/\D/g, "") : undefined,
      ...Object.fromEntries(DOCS.map(([k]) => [k, docs[k]?.url || ""])),
      fcmToken: getModuleFcmToken() || null,
      platform: "mobile",
    };
    setSubmitting(true);
    try {
      let res;
      try {
        res = await deliveryAPI.register(payload);
      } catch (regErr) {
        if (/already exists/i.test(regErr?.response?.data?.message || "")) res = await deliveryAPI.completeProfile(payload);
        else throw regErr;
      }
      if (res?.data?.success) {
        localStore.removeItem(SIGNUP_DETAILS_KEY);
        localStore.removeItem(DOCS_KEY);
        if (payload.phone) localStore.setItem("delivery_pending_phone", payload.phone);
        setSuccess(true);
      } else toast.error(res?.data?.message || "Failed to submit registration.");
    } catch (e) {
      toast.error(friendlyError(e));
    } finally {
      setSubmitting(false);
    }
    return undefined;
  };

  if (success) {
    return (
      <Screen bg={palette.white} edges={["top", "bottom"]}>
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 24 }}>
          <View style={styles.successIcon}>
            <CheckCircle2 size={48} color={GREEN} />
          </View>
          <Txt weight={700} style={{ fontSize: 22, color: palette.gray900, textAlign: "center" }}>Registration Submitted!</Txt>
          <Txt style={{ fontSize: 14, color: palette.gray600, textAlign: "center", marginTop: 8, lineHeight: 21 }}>
            Your documents are under review. We'll notify you once your account is verified by the admin.
          </Txt>
          <Pressable onPress={() => router.replace({ pathname: "/pending-verification", params: { phone: localStore.getItem("delivery_pending_phone") || "" } })} style={[styles.cta, { alignSelf: "stretch" }]}>
            <Txt weight={700} style={{ fontSize: 16, color: palette.white }}>Continue</Txt>
          </Pressable>
        </View>
      </Screen>
    );
  }

  return (
    <Screen bg={palette.white} edges={["top", "bottom"]}>
      <PageHeader title="Upload Documents" />
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 18 }}>
        <View>
          <Txt weight={700} style={{ fontSize: 20, color: palette.gray900 }}>Document Verification</Txt>
          <Txt style={{ fontSize: 13, color: palette.gray600, marginTop: 4 }}>Upload clear photos of your documents. Images are compressed automatically.</Txt>
        </View>
        {DOCS.map(([key, label, required]) => {
          const ready = Boolean(docs[key]?.url);
          const busy = uploading[key];
          const err = uploadErrors[key];
          return (
            <View key={key}>
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                <Txt weight={600} style={{ fontSize: 14, color: palette.gray800 }}>
                  {label} {required ? <Txt weight={600} style={{ color: palette.red500 }}>*</Txt> : <Txt style={{ fontSize: 12, color: palette.gray400 }}>(Optional)</Txt>}
                </Txt>
                {ready && docs[key]?.sizeKb ? <Txt style={{ fontSize: 11, color: palette.gray500 }}>{docs[key].sizeKb} KB</Txt> : null}
              </View>
              {ready ? (
                <View style={styles.preview}>
                  <Image source={{ uri: docs[key].url }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                  <Pressable onPress={() => setDocs((p) => ({ ...p, [key]: null }))} style={styles.remove} hitSlop={8}>
                    <X size={16} color={palette.white} />
                  </Pressable>
                  <View style={styles.uploadedTag}>
                    <Check size={14} color={palette.white} />
                    <Txt weight={600} style={{ fontSize: 12, color: palette.white }}>Uploaded</Txt>
                  </View>
                </View>
              ) : (
                <View style={[styles.dropZone, err && { borderColor: "#fca5a5", backgroundColor: "#fef2f2" }]}>
                  {busy ? (
                    <>
                      <Spinner color={GREEN} />
                      <Txt weight={600} style={{ fontSize: 13, color: palette.gray700, marginTop: 8 }}>Compressing & Uploading...</Txt>
                      <Txt style={{ fontSize: 11, color: palette.gray500 }}>Optimizing for fast upload</Txt>
                    </>
                  ) : err ? (
                    <>
                      <AlertCircle size={24} color={palette.red500} />
                      <Txt weight={600} style={{ fontSize: 12, color: palette.red600, textAlign: "center", marginTop: 6 }}>{err}</Txt>
                      <Txt style={{ fontSize: 11, color: palette.gray500 }}>Tap below to retry</Txt>
                    </>
                  ) : (
                    <>
                      <Upload size={26} color={palette.gray400} />
                      <Txt weight={600} style={{ fontSize: 13, color: palette.gray700, marginTop: 6 }}>Upload document</Txt>
                      <Txt style={{ fontSize: 11, color: palette.gray500 }}>PNG, JPG, WebP (Auto-compressed)</Txt>
                    </>
                  )}
                  {!busy ? (
                    <View style={{ flexDirection: "row", gap: 10, marginTop: 14, alignSelf: "stretch" }}>
                      <Pressable onPress={() => upload(key, label, "camera")} style={[styles.srcBtn, { backgroundColor: GREEN, borderColor: GREEN }]}>
                        <Camera size={16} color={palette.white} />
                        <Txt weight={600} style={{ fontSize: 13, color: palette.white }}>Take Photo</Txt>
                      </Pressable>
                      <Pressable onPress={() => upload(key, label, "library")} style={styles.srcBtn}>
                        <ImageIcon size={16} color={palette.gray700} />
                        <Txt weight={600} style={{ fontSize: 13, color: palette.gray700 }}>Gallery</Txt>
                      </Pressable>
                    </View>
                  ) : null}
                </View>
              )}
            </View>
          );
        })}
        <Pressable disabled={submitting} onPress={submit} style={[styles.cta, submitting && { opacity: 0.6 }]}>
          {submitting ? <Spinner color={palette.white} /> : null}
          <Txt weight={700} style={{ fontSize: 16, color: palette.white }}>{submitting ? "Submitting..." : "Submit Registration"}</Txt>
        </Pressable>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  preview: { height: 180, borderRadius: 12, overflow: "hidden", backgroundColor: palette.gray100, borderWidth: 1, borderColor: palette.gray200 },
  remove: { position: "absolute", top: 8, right: 8, width: 30, height: 30, borderRadius: 15, backgroundColor: "rgba(239,68,68,0.9)", alignItems: "center", justifyContent: "center" },
  uploadedTag: { position: "absolute", left: 8, bottom: 8, flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, backgroundColor: GREEN },
  dropZone: { minHeight: 180, borderRadius: 12, borderWidth: 2, borderStyle: "dashed", borderColor: palette.gray200, backgroundColor: palette.gray50, alignItems: "center", justifyContent: "center", padding: 16 },
  srcBtn: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, height: 42, borderRadius: 10, borderWidth: 1, borderColor: palette.gray300, backgroundColor: palette.white },
  cta: { flexDirection: "row", gap: 8, marginTop: 8, height: 52, borderRadius: 12, backgroundColor: GREEN, alignItems: "center", justifyContent: "center" },
  successIcon: { width: 96, height: 96, borderRadius: 48, backgroundColor: "#dcfce7", alignItems: "center", justifyContent: "center", marginBottom: 20 },
});
