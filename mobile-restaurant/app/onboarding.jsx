/**
 * Port of pages/restaurant/Onboarding.jsx — 3-step restaurant registration:
 *  1) restaurant information, owner details, contact & location (service zone + address)
 *  2) restaurant photo, timings, open days, estimated delivery time
 *  3) PAN, GST (optional), FSSAI, bank account
 * Same validation rules and the same multipart POST /food/restaurant/register as web. The draft (text fields) is kept
 * in storage so leaving the screen doesn't lose it. Web's Google Places address search is replaced by typed address
 * fields (web doesn't require coordinates either).
 */
import React, { useEffect, useMemo, useState } from "react";
import { Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import DateTimePicker from "@react-native-community/datetimepicker";
import { Check, ChevronDown, Calendar, Clock, Upload, X } from "lucide-react-native";
import Screen from "../src/components/ui/Screen";
import PageHeader from "../src/components/ui/PageHeader";
import Txt from "../src/components/ui/Txt";
import Spinner from "../src/components/ui/Spinner";
import Field from "../src/components/ui/Field";
import BottomSheet from "../src/components/ui/BottomSheet";
import { restaurantAPI, zoneAPI } from "../src/api";
import { pickImage } from "../src/utils/pickImage";
import { localStore } from "../src/utils/storage";
import { toast } from "../src/utils/toast";
import { palette } from "../src/theme";

const DRAFT_KEY = "restaurant_onboarding_draft_v1";
const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
const GST_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const FSSAI_RE = /^\d{14}$/;
const ACC_RE = /^\d{9,18}$/;
const IFSC_RE = /^[A-Z0-9]{11}$/;
const NAME_RE = /^[A-Za-z ]+$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;
const digits = (v, n) => String(v || "").replace(/\D/g, "").slice(0, n);
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const hm = (d) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
const toMin = (t) => {
  const [h, m] = String(t || "").split(":").map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
};
const fmt12 = (t) => {
  const v = toMin(t);
  if (v == null) return "";
  const h = Math.floor(v / 60);
  return `${h % 12 || 12}:${String(v % 60).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
};

const emptyDraft = (phone = "") => ({
  step1: { restaurantName: "", pureVegRestaurant: null, ownerName: "", ownerEmail: "", ownerPhone: phone, primaryContactNumber: "", zoneId: "", location: { addressLine1: "", addressLine2: "", landmark: "", area: "", city: "", state: "", pincode: "" } },
  step2: { openingTime: "", closingTime: "", openDays: [...DAYS], estimatedDeliveryTime: "" },
  step3: { panNumber: "", nameOnPan: "", gstRegistered: false, gstNumber: "", gstLegalName: "", gstAddress: "", fssaiNumber: "", fssaiExpiry: "", accountNumber: "", confirmAccountNumber: "", ifscCode: "", accountHolderName: "", accountType: "" },
});
const readDraft = (phone) => {
  try {
    const d = JSON.parse(localStore.getItem(DRAFT_KEY) || "null");
    if (!d) return emptyDraft(phone);
    const e = emptyDraft(phone);
    return { step1: { ...e.step1, ...d.step1, location: { ...e.step1.location, ...(d.step1?.location || {}) } }, step2: { ...e.step2, ...d.step2 }, step3: { ...e.step3, ...d.step3 } };
  } catch {
    return emptyDraft(phone);
  }
};

function Section({ title, children }) {
  return (
    <View style={styles.section}>
      <Txt weight={600} style={{ fontSize: 17, color: palette.black, marginBottom: 14 }}>{title}</Txt>
      <View style={{ gap: 14 }}>{children}</View>
    </View>
  );
}
function ImagePick({ label, file, onPick, onClear }) {
  return (
    <View>
      <Txt weight={600} style={styles.label}>
        {label} <Txt weight={600} style={{ color: palette.red500 }}>*</Txt>
      </Txt>
      {file ? (
        <View style={styles.imgPreview}>
          <Image source={{ uri: file.uri }} style={StyleSheet.absoluteFill} resizeMode="cover" />
          <Pressable onPress={onClear} style={styles.imgClear} hitSlop={8}>
            <X size={16} color={palette.white} />
          </Pressable>
        </View>
      ) : (
        <Pressable onPress={onPick} style={styles.imgPick}>
          <Upload size={22} color={palette.gray500} />
          <Txt weight={500} style={{ fontSize: 13, color: palette.gray600, marginTop: 6 }}>Tap to upload</Txt>
          <Txt style={{ fontSize: 11, color: palette.gray400 }}>JPG / PNG up to 5MB</Txt>
        </Pressable>
      )}
    </View>
  );
}

export default function OnboardingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams();
  const initialPhone = digits(params.phone, 15).slice(-10);
  const [step, setStep] = useState(1);
  const [draft, setDraft] = useState(() => readDraft(initialPhone));
  const [files, setFiles] = useState({ profileImage: null, panImage: null, gstImage: null, fssaiImage: null });
  const [zones, setZones] = useState([]);
  const [zoneOpen, setZoneOpen] = useState(false);
  const [picker, setPicker] = useState(null); // "openingTime" | "closingTime" | "fssaiExpiry"
  const [saving, setSaving] = useState(false);
  const { step1, step2, step3 } = draft;

  useEffect(() => {
    localStore.setItem(DRAFT_KEY, JSON.stringify(draft));
  }, [draft]);
  useEffect(() => {
    zoneAPI
      .getPublicZones()
      .then((res) => {
        const list = res?.data?.data?.zones || res?.data?.zones || res?.data?.data || [];
        setZones((Array.isArray(list) ? list : []).map((z) => ({ id: String(z._id || z.id), name: z.name || z.zoneName || z.serviceLocation || "Zone" })));
      })
      .catch(() => setZones([]));
  }, []);

  const s1 = (k) => (v) => setDraft((d) => ({ ...d, step1: { ...d.step1, [k]: v } }));
  const loc = (k) => (v) => setDraft((d) => ({ ...d, step1: { ...d.step1, location: { ...d.step1.location, [k]: v } } }));
  const s2 = (k) => (v) => setDraft((d) => ({ ...d, step2: { ...d.step2, [k]: v } }));
  const s3 = (k) => (v) => setDraft((d) => ({ ...d, step3: { ...d.step3, [k]: v } }));
  const pick = (key) => async () => {
    const f = await pickImage({ allowsEditing: key === "profileImage", aspect: key === "profileImage" ? [1, 1] : undefined });
    if (f) setFiles((p) => ({ ...p, [key]: f }));
  };
  const zoneName = useMemo(() => zones.find((z) => z.id === step1.zoneId)?.name, [zones, step1.zoneId]);

  const validate = () => {
    const e = [];
    if (step === 1) {
      if (!step1.restaurantName.trim()) e.push("Restaurant name is required");
      if (typeof step1.pureVegRestaurant !== "boolean") e.push("Please select whether your restaurant is pure veg");
      if (!step1.ownerName.trim()) e.push("Owner name is required");
      else if (!NAME_RE.test(step1.ownerName.trim())) e.push("Owner name must contain only letters");
      if (!step1.ownerEmail.trim()) e.push("Owner email is required");
      else if (!EMAIL_RE.test(step1.ownerEmail.trim())) e.push("Please enter a valid email address");
      else if (/@gnail\.com|@gnil\.com/i.test(step1.ownerEmail)) e.push("Invalid email domain. Did you mean '@gmail.com'?");
      if (!/^\d{10}$/.test(digits(step1.ownerPhone, 10))) e.push("Owner phone number must be exactly 10 digits");
      if (!/^\d{10}$/.test(digits(step1.primaryContactNumber, 10))) e.push("Primary contact number must be exactly 10 digits");
      if (!step1.zoneId) e.push("Service zone is required");
      if (!step1.location.area.trim()) e.push("Area/Sector/Locality is required");
      if (!step1.location.city.trim()) e.push("City is required");
      if (!/^\d{6}$/.test(digits(step1.location.pincode, 6))) e.push("Pincode must be exactly 6 digits");
    } else if (step === 2) {
      if (!files.profileImage) e.push("Restaurant profile image is required");
      if (!step2.openingTime) e.push("Opening time is required");
      if (!step2.closingTime) e.push("Closing time is required");
      const o = toMin(step2.openingTime);
      const c = toMin(step2.closingTime);
      if (o != null && c != null) {
        if (o === c) e.push("Opening time and closing time cannot be same");
        else if (c < o) e.push("Closing time cannot be less than opening time");
      }
      if (!step2.openDays.length) e.push("Please select at least one open day");
      if (!step2.estimatedDeliveryTime.trim()) e.push("Estimated delivery time is required");
    } else {
      if (!step3.panNumber.trim()) e.push("PAN number is required");
      else if (!PAN_RE.test(step3.panNumber.trim())) e.push("PAN number must be valid (e.g., ABCDE1234F)");
      if (!step3.nameOnPan.trim()) e.push("Name on PAN is required");
      if (!files.panImage) e.push("PAN image is required");
      if (!step3.fssaiNumber.trim()) e.push("FSSAI number is required");
      else if (!FSSAI_RE.test(step3.fssaiNumber.trim())) e.push("FSSAI number must contain exactly 14 digits");
      if (!step3.fssaiExpiry) e.push("FSSAI expiry date is required");
      else if (step3.fssaiExpiry < ymd(new Date())) e.push("FSSAI expiry date cannot be in the past");
      if (!files.fssaiImage) e.push("FSSAI image is required");
      if (step3.gstRegistered) {
        if (!step3.gstNumber.trim()) e.push("GST number is required when GST registered");
        else if (!GST_RE.test(step3.gstNumber.trim())) e.push("GST number must be a valid 15-character GSTIN");
        if (!step3.gstLegalName.trim()) e.push("GST legal name is required when GST registered");
        else if (!NAME_RE.test(step3.gstLegalName.trim())) e.push("GST legal name must contain only letters");
        if (!step3.gstAddress.trim()) e.push("GST registered address is required when GST registered");
        if (!files.gstImage) e.push("GST image is required when GST registered");
      }
      if (!ACC_RE.test(step3.accountNumber.trim())) e.push("Account number must contain 9 to 18 digits only");
      if (step3.accountNumber !== step3.confirmAccountNumber) e.push("Account number and confirmation do not match");
      if (!IFSC_RE.test(step3.ifscCode.trim())) e.push("IFSC code must contain exactly 11 alphanumeric characters");
      if (!step3.accountHolderName.trim()) e.push("Account holder name is required");
      else if (!NAME_RE.test(step3.accountHolderName.trim())) e.push("Account holder name must contain only letters");
      if (!["Saving", "Current"].includes(step3.accountType)) e.push("Account type must be either Saving or Current");
    }
    return e;
  };

  const next = async () => {
    const errs = validate();
    if (errs.length) return toast.error(errs[0]);
    if (step < 3) {
      setStep(step + 1);
      return undefined;
    }
    try {
      setSaving(true);
      const L = step1.location;
      if (String(params.mode || "") === "onboarding") {
        // web: existing (logged-in) restaurant with incomplete onboarding → upload images, then updateProfile
        const up = async (file, folder) => {
          if (!file) return "";
          const r = await restaurantAPI.uploadMedia(file, { folder });
          return r?.data?.data?.url || r?.data?.url || "";
        };
        const [profileImage, panImage, gstImage, fssaiImage] = await Promise.all([
          up(files.profileImage, "food/restaurants/profile"),
          up(files.panImage, "food/restaurants/pan"),
          step3.gstRegistered ? up(files.gstImage, "food/restaurants/gst") : Promise.resolve(""),
          up(files.fssaiImage, "food/restaurants/fssai"),
        ]);
        await restaurantAPI.updateProfile({
          restaurantName: step1.restaurantName.trim(),
          pureVegRestaurant: step1.pureVegRestaurant === true,
          ownerName: step1.ownerName.trim(),
          ownerEmail: step1.ownerEmail.trim(),
          ownerPhone: digits(step1.ownerPhone, 10),
          primaryContactNumber: digits(step1.primaryContactNumber, 10),
          zoneId: step1.zoneId,
          location: { ...L, pincode: digits(L.pincode, 6), formattedAddress: [L.addressLine1, L.addressLine2, L.area, L.landmark, L.city, L.state, digits(L.pincode, 6)].filter(Boolean).join(", ") },
          cuisines: [],
          estimatedDeliveryTime: step2.estimatedDeliveryTime.trim(),
          openingTime: step2.openingTime,
          closingTime: step2.closingTime,
          openDays: step2.openDays,
          profileImage,
          panNumber: step3.panNumber.trim().toUpperCase(),
          nameOnPan: step3.nameOnPan.trim(),
          panImage,
          gstRegistered: Boolean(step3.gstRegistered),
          gstNumber: step3.gstRegistered ? step3.gstNumber.trim().toUpperCase() : "",
          gstLegalName: step3.gstRegistered ? step3.gstLegalName.trim() : "",
          gstAddress: step3.gstRegistered ? step3.gstAddress.trim() : "",
          gstImage: step3.gstRegistered ? gstImage : "",
          fssaiNumber: step3.fssaiNumber.trim(),
          fssaiExpiry: step3.fssaiExpiry,
          fssaiImage,
          accountNumber: step3.accountNumber.trim(),
          ifscCode: step3.ifscCode.trim().toUpperCase(),
          accountHolderName: step3.accountHolderName.trim(),
          accountType: step3.accountType,
        });
        localStore.removeItem(DRAFT_KEY);
        toast.success("Profile updated successfully");
        router.replace("/");
        return undefined;
      }
      const fd = new FormData();
      const add = (k, v) => fd.append(k, v == null ? "" : String(v));
      add("restaurantName", step1.restaurantName.trim());
      add("pureVegRestaurant", step1.pureVegRestaurant === true ? "true" : "false");
      add("ownerName", step1.ownerName.trim());
      add("ownerEmail", step1.ownerEmail.trim());
      add("ownerPhone", digits(step1.ownerPhone, 10));
      add("primaryContactNumber", digits(step1.primaryContactNumber, 10));
      add("zoneId", step1.zoneId);
      add("addressLine1", L.addressLine1);
      add("addressLine2", L.addressLine2);
      add("area", L.area);
      add("city", L.city);
      add("state", L.state);
      add("pincode", digits(L.pincode, 6));
      add("landmark", L.landmark);
      add("formattedAddress", [L.addressLine1, L.addressLine2, L.area, L.landmark, L.city, L.state, digits(L.pincode, 6)].filter(Boolean).join(", "));
      add("latitude", "");
      add("longitude", "");
      add("cuisines", "");
      add("estimatedDeliveryTime", step2.estimatedDeliveryTime.trim());
      add("openingTime", step2.openingTime);
      add("closingTime", step2.closingTime);
      add("openDays", step2.openDays.join(","));
      fd.append("profileImage", files.profileImage);
      add("panNumber", step3.panNumber.trim().toUpperCase());
      add("nameOnPan", step3.nameOnPan.trim());
      fd.append("panImage", files.panImage);
      add("gstRegistered", step3.gstRegistered ? "true" : "false");
      if (step3.gstRegistered) {
        add("gstNumber", step3.gstNumber.trim().toUpperCase());
        add("gstLegalName", step3.gstLegalName.trim());
        add("gstAddress", step3.gstAddress.trim());
        fd.append("gstImage", files.gstImage);
      }
      add("fssaiNumber", step3.fssaiNumber.trim());
      add("fssaiExpiry", step3.fssaiExpiry);
      fd.append("fssaiImage", files.fssaiImage);
      add("accountNumber", step3.accountNumber.trim());
      add("ifscCode", step3.ifscCode.trim().toUpperCase());
      add("accountHolderName", step3.accountHolderName.trim());
      add("accountType", step3.accountType);
      await restaurantAPI.register(fd);
      localStore.removeItem(DRAFT_KEY);
      localStore.setItem("restaurant_pendingPhone", digits(step1.ownerPhone, 10));
      toast.success("Registration submitted. Awaiting admin approval.");
      router.replace({ pathname: "/pending-verification", params: { phone: digits(step1.ownerPhone, 10) } });
    } catch (e) {
      toast.error(e?.response?.data?.message || e?.response?.data?.error || e?.message || "Failed to save onboarding data");
    } finally {
      setSaving(false);
    }
    return undefined;
  };

  const pickerValue = (() => {
    if (picker === "fssaiExpiry") return step3.fssaiExpiry ? new Date(`${step3.fssaiExpiry}T00:00:00`) : new Date();
    const v = toMin(step2[picker]);
    const d = new Date();
    d.setHours(v != null ? Math.floor(v / 60) : 9, v != null ? v % 60 : 0, 0, 0);
    return d;
  })();

  return (
    <Screen bg={palette.gray50} edges={["top"]}>
      <PageHeader title="Restaurant onboarding" subtitle={`Step ${step} of 3`} onBack={() => (step > 1 ? setStep(step - 1) : router.back())} />
      <View style={styles.progress}>
        {[1, 2, 3].map((n) => (
          <View key={n} style={[styles.progressBar, { backgroundColor: n <= step ? palette.black : palette.gray200 }]} />
        ))}
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
          {step === 1 ? (
            <>
              <Section title="Restaurant information">
                <Field label="Restaurant name" required value={step1.restaurantName} onChangeText={s1("restaurantName")} placeholder="Customers will see this name" />
                <View>
                  <Txt weight={600} style={styles.label}>
                    Is your restaurant pure veg? <Txt weight={600} style={{ color: palette.red500 }}>*</Txt>
                  </Txt>
                  <View style={{ flexDirection: "row", gap: 10 }}>
                    {[
                      [true, "Yes, pure veg"],
                      [false, "No, both veg & non-veg"],
                    ].map(([v, l]) => {
                      const on = step1.pureVegRestaurant === v;
                      return (
                        <Pressable key={String(v)} onPress={() => s1("pureVegRestaurant")(v)} style={[styles.choice, on && { borderColor: palette.black, backgroundColor: palette.gray50 }]}>
                          {on ? <Check size={16} color={palette.black} /> : null}
                          <Txt weight={500} style={{ fontSize: 13, color: palette.gray900, textAlign: "center", flexShrink: 1 }}>{l}</Txt>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              </Section>
              <Section title="Owner details">
                <Field label="Full name" required value={step1.ownerName} onChangeText={(t) => s1("ownerName")(t.replace(/[^A-Za-z ]/g, ""))} placeholder="Owner full name" />
                <Field label="Email address" required value={step1.ownerEmail} onChangeText={(t) => s1("ownerEmail")(t.replace(/\s/g, ""))} placeholder="owner@gmail.com" keyboardType="email-address" autoCapitalize="none" />
                <Field label="Phone number" required value={step1.ownerPhone} onChangeText={(t) => s1("ownerPhone")(digits(t, 10))} placeholder="10 digit mobile number" keyboardType="phone-pad" />
              </Section>
              <Section title="Restaurant contact & location">
                <Field label="Primary contact number" required value={step1.primaryContactNumber} onChangeText={(t) => s1("primaryContactNumber")(digits(t, 10))} placeholder="Restaurant's primary contact number" keyboardType="phone-pad" />
                <View>
                  <Txt weight={600} style={styles.label}>
                    Service zone <Txt weight={600} style={{ color: palette.red500 }}>*</Txt>
                  </Txt>
                  <Pressable onPress={() => setZoneOpen(true)} style={styles.select}>
                    <Txt style={{ flex: 1, fontSize: 14, color: zoneName ? palette.gray900 : palette.gray400 }}>{zoneName || "Select a zone"}</Txt>
                    <ChevronDown size={18} color={palette.gray500} />
                  </Pressable>
                </View>
                <Field value={step1.location.addressLine1} onChangeText={loc("addressLine1")} placeholder="Shop no. / building no. (optional)" />
                <Field value={step1.location.addressLine2} onChangeText={loc("addressLine2")} placeholder="Floor / tower (optional)" />
                <Field value={step1.location.landmark} onChangeText={loc("landmark")} placeholder="Nearby landmark (optional)" />
                <Field value={step1.location.area} onChangeText={loc("area")} placeholder="Area / Sector / Locality*" />
                <Field value={step1.location.city} onChangeText={loc("city")} placeholder="City*" />
                <View style={{ flexDirection: "row", gap: 10 }}>
                  <Field style={{ flex: 1 }} value={step1.location.state} onChangeText={loc("state")} placeholder="State" />
                  <Field style={{ flex: 1 }} value={step1.location.pincode} onChangeText={(t) => loc("pincode")(digits(t, 6))} placeholder="Pincode" keyboardType="number-pad" />
                </View>
              </Section>
            </>
          ) : null}

          {step === 2 ? (
            <>
              <Section title="Restaurant photo">
                <ImagePick label="Restaurant profile image" file={files.profileImage} onPick={pick("profileImage")} onClear={() => setFiles((p) => ({ ...p, profileImage: null }))} />
              </Section>
              <Section title="Restaurant timings">
                <View style={{ flexDirection: "row", gap: 10 }}>
                  {[
                    ["openingTime", "Opening time"],
                    ["closingTime", "Closing time"],
                  ].map(([k, l]) => (
                    <View key={k} style={{ flex: 1 }}>
                      <Txt weight={600} style={styles.label}>
                        {l} <Txt weight={600} style={{ color: palette.red500 }}>*</Txt>
                      </Txt>
                      <Pressable onPress={() => setPicker(k)} style={styles.select}>
                        <Txt style={{ flex: 1, fontSize: 14, color: step2[k] ? palette.gray900 : palette.gray400 }}>{step2[k] ? fmt12(step2[k]) : "Select"}</Txt>
                        <Clock size={16} color={palette.gray500} />
                      </Pressable>
                    </View>
                  ))}
                </View>
                <View>
                  <Txt weight={600} style={styles.label}>
                    Open days <Txt weight={600} style={{ color: palette.red500 }}>*</Txt>
                  </Txt>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
                    {DAYS.map((d) => {
                      const on = step2.openDays.includes(d);
                      return (
                        <Pressable key={d} onPress={() => s2("openDays")(on ? step2.openDays.filter((x) => x !== d) : [...step2.openDays, d])} style={[styles.day, on && { backgroundColor: palette.black, borderColor: palette.black }]}>
                          <Txt weight={600} style={{ fontSize: 13, color: on ? palette.white : palette.gray700 }}>{d}</Txt>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
                <Field label="Estimated delivery time" required value={step2.estimatedDeliveryTime} onChangeText={s2("estimatedDeliveryTime")} placeholder="e.g., 25-30 mins" />
              </Section>
            </>
          ) : null}

          {step === 3 ? (
            <>
              <Section title="PAN details">
                <Field label="PAN number" required value={step3.panNumber} onChangeText={(t) => s3("panNumber")(t.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10))} placeholder="ABCDE1234F" autoCapitalize="characters" />
                <Field label="Name on PAN" required value={step3.nameOnPan} onChangeText={s3("nameOnPan")} placeholder="As printed on PAN card" />
                <ImagePick label="PAN image" file={files.panImage} onPick={pick("panImage")} onClear={() => setFiles((p) => ({ ...p, panImage: null }))} />
              </Section>
              <Section title="GST details">
                <View style={styles.switchRow}>
                  <Txt weight={600} style={{ flex: 1, fontSize: 14, color: palette.gray900 }}>GST registered?</Txt>
                  <Switch value={step3.gstRegistered} onValueChange={s3("gstRegistered")} trackColor={{ true: palette.black, false: palette.gray300 }} thumbColor={palette.white} />
                </View>
                {step3.gstRegistered ? (
                  <>
                    <Field value={step3.gstNumber} onChangeText={(t) => s3("gstNumber")(t.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 15))} placeholder="GST number (15 characters)" autoCapitalize="characters" />
                    <Field value={step3.gstLegalName} onChangeText={(t) => s3("gstLegalName")(t.replace(/[^A-Za-z ]/g, ""))} placeholder="Legal name" />
                    <Field value={step3.gstAddress} onChangeText={s3("gstAddress")} placeholder="Registered address" multiline />
                    <ImagePick label="GST image" file={files.gstImage} onPick={pick("gstImage")} onClear={() => setFiles((p) => ({ ...p, gstImage: null }))} />
                  </>
                ) : null}
              </Section>
              <Section title="FSSAI details">
                <Field value={step3.fssaiNumber} onChangeText={(t) => s3("fssaiNumber")(digits(t, 14))} placeholder="FSSAI number (14 digits)" keyboardType="number-pad" />
                <Pressable onPress={() => setPicker("fssaiExpiry")} style={styles.select}>
                  <Txt style={{ flex: 1, fontSize: 14, color: step3.fssaiExpiry ? palette.gray900 : palette.gray400 }}>{step3.fssaiExpiry ? new Date(`${step3.fssaiExpiry}T00:00:00`).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "FSSAI expiry date"}</Txt>
                  <Calendar size={16} color={palette.gray500} />
                </Pressable>
                <ImagePick label="FSSAI image" file={files.fssaiImage} onPick={pick("fssaiImage")} onClear={() => setFiles((p) => ({ ...p, fssaiImage: null }))} />
              </Section>
              <Section title="Bank account details">
                <Field value={step3.accountNumber} onChangeText={(t) => s3("accountNumber")(digits(t, 18))} placeholder="Account number" keyboardType="number-pad" />
                <Field value={step3.confirmAccountNumber} onChangeText={(t) => s3("confirmAccountNumber")(digits(t, 18))} placeholder="Re-enter account number" keyboardType="number-pad" />
                <Field value={step3.ifscCode} onChangeText={(t) => s3("ifscCode")(t.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 11))} placeholder="IFSC code" autoCapitalize="characters" />
                <Field value={step3.accountHolderName} onChangeText={(t) => s3("accountHolderName")(t.replace(/[^A-Za-z ]/g, ""))} placeholder="Account holder name" />
                <View style={{ flexDirection: "row", gap: 10 }}>
                  {["Saving", "Current"].map((t) => {
                    const on = step3.accountType === t;
                    return (
                      <Pressable key={t} onPress={() => s3("accountType")(t)} style={[styles.choice, on && { borderColor: palette.black, backgroundColor: palette.gray50 }]}>
                        {on ? <Check size={16} color={palette.black} /> : null}
                        <Txt weight={500} style={{ fontSize: 14, color: palette.gray900 }}>{t}</Txt>
                      </Pressable>
                    );
                  })}
                </View>
              </Section>
            </>
          ) : null}
        </ScrollView>
        <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <Pressable disabled={step === 1 || saving} onPress={() => setStep(step - 1)} style={[styles.footBtn, styles.backBtn, (step === 1 || saving) && { opacity: 0.4 }]}>
            <Txt weight={600} style={{ fontSize: 15, color: palette.gray900 }}>Back</Txt>
          </Pressable>
          <Pressable disabled={saving} onPress={next} style={[styles.footBtn, { backgroundColor: palette.black }, saving && { opacity: 0.6 }]}>
            {saving ? <Spinner color={palette.white} /> : null}
            <Txt weight={600} style={{ fontSize: 15, color: palette.white }}>{saving ? "Submitting..." : step === 3 ? "Submit" : "Continue"}</Txt>
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      {picker ? (
        <DateTimePicker
          value={pickerValue}
          mode={picker === "fssaiExpiry" ? "date" : "time"}
          minimumDate={picker === "fssaiExpiry" ? new Date() : undefined}
          is24Hour={false}
          onChange={(e, d) => {
            const k = picker;
            setPicker(null);
            if (e?.type !== "set" || !d) return;
            if (k === "fssaiExpiry") s3("fssaiExpiry")(ymd(d));
            else s2(k)(hm(d));
          }}
        />
      ) : null}

      <BottomSheet visible={zoneOpen} onClose={() => setZoneOpen(false)}>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", padding: 16, paddingBottom: 4 }}>
          <Txt weight={700} style={{ fontSize: 17, color: palette.gray900 }}>Select service zone</Txt>
          <Pressable onPress={() => setZoneOpen(false)} hitSlop={8}>
            <X size={20} color={palette.gray500} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 8 }}>
          {zones.length === 0 ? <Txt style={{ fontSize: 13, color: palette.gray500, textAlign: "center", paddingVertical: 16 }}>Loading zones...</Txt> : null}
          {zones.map((z) => {
            const on = z.id === step1.zoneId;
            return (
              <Pressable
                key={z.id}
                onPress={() => {
                  s1("zoneId")(z.id);
                  setZoneOpen(false);
                }}
                style={[styles.option, on && { borderColor: palette.black, backgroundColor: palette.gray50 }]}
              >
                <Txt weight={on ? 600 : 400} style={{ flex: 1, fontSize: 14, color: palette.gray900 }}>{z.name}</Txt>
                {on ? <Check size={16} color={palette.black} /> : null}
              </Pressable>
            );
          })}
        </ScrollView>
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  progress: { flexDirection: "row", gap: 6, paddingHorizontal: 16, paddingVertical: 10, backgroundColor: palette.white },
  progressBar: { flex: 1, height: 4, borderRadius: 2 },
  section: { backgroundColor: palette.white, borderRadius: 16, padding: 16, borderWidth: 1, borderColor: palette.gray100 },
  label: { fontSize: 13, color: palette.gray700, marginBottom: 6 },
  choice: { flex: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, minHeight: 46, paddingHorizontal: 10, borderRadius: 12, borderWidth: 1, borderColor: palette.gray200 },
  select: { flexDirection: "row", alignItems: "center", height: 48, borderRadius: 12, borderWidth: 1, borderColor: palette.gray200, paddingHorizontal: 14, backgroundColor: palette.white },
  day: { paddingHorizontal: 14, height: 38, borderRadius: 999, borderWidth: 1, borderColor: palette.gray300, alignItems: "center", justifyContent: "center" },
  imgPick: { height: 140, borderRadius: 14, borderWidth: 1.5, borderStyle: "dashed", borderColor: palette.gray300, alignItems: "center", justifyContent: "center", backgroundColor: palette.gray50 },
  imgPreview: { height: 160, borderRadius: 14, overflow: "hidden", backgroundColor: palette.gray100 },
  imgClear: { position: "absolute", top: 8, right: 8, width: 30, height: 30, borderRadius: 15, backgroundColor: "rgba(0,0,0,0.6)", alignItems: "center", justifyContent: "center" },
  switchRow: { flexDirection: "row", alignItems: "center", padding: 12, borderRadius: 12, backgroundColor: palette.gray50 },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, flexDirection: "row", gap: 10, paddingHorizontal: 16, paddingTop: 12, backgroundColor: palette.white, borderTopWidth: 1, borderTopColor: palette.gray200 },
  footBtn: { flex: 1, height: 50, borderRadius: 12, flexDirection: "row", gap: 8, alignItems: "center", justifyContent: "center" },
  backBtn: { backgroundColor: palette.white, borderWidth: 1, borderColor: palette.gray300 },
  option: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, height: 50, borderRadius: 12, borderWidth: 1, borderColor: palette.gray200 },
});
