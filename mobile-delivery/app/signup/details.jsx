/** Port of DeliveryV2/pages/auth/SignupStep1.jsx — "Complete Your Profile": basic, address, vehicle and ID details (draft kept in storage). */
import React, { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import Screen from "../../src/components/ui/Screen";
import PageHeader from "../../src/components/ui/PageHeader";
import Txt from "../../src/components/ui/Txt";
import Field from "../../src/components/ui/Field";
import { localStore } from "../../src/utils/storage";
import { toast } from "../../src/utils/toast";
import { palette } from "../../src/theme";

const SIGNUP_DETAILS_KEY = "deliverySignupDetails";
const GREEN = "#16a34a";
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;
const VEHICLES = [
  ["bike", "Bike"],
  ["scooter", "Scooter"],
  ["bicycle", "Bicycle"],
  ["ev", "EV"],
];
const base = { name: "", phone: "", countryCode: "+91", ref: "", email: "", address: "", city: "", state: "", vehicleType: "bike", vehicleName: "", vehicleNumber: "", drivingLicenseNumber: "", panNumber: "", aadharNumber: "" };
const readDraft = () => {
  try {
    return { ...base, ...JSON.parse(localStore.getItem(SIGNUP_DETAILS_KEY) || "{}") };
  } catch {
    return base;
  }
};
const letters = (v) => v.replace(/[^A-Za-z\s]/g, "").replace(/\s{2,}/g, " ");
const location = (v) => v.replace(/[^A-Za-z\s.-]/g, "").replace(/\s{2,}/g, " ");
const validName = (v) => /^[A-Za-z][A-Za-z\s]*[A-Za-z]$/.test(v.trim());
const validLoc = (v) => /^[A-Za-z][A-Za-z\s.-]*[A-Za-z.]$/.test(v.trim());

export default function SignupDetailsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams();
  const [form, setForm] = useState(() => {
    const d = readDraft();
    return params.phone && !d.phone ? { ...d, phone: String(params.phone).replace(/\D/g, "").slice(-10) } : d;
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    localStore.setItem(SIGNUP_DETAILS_KEY, JSON.stringify(form));
  }, [form]);

  const set = (k, transform) => (v) => {
    const val = transform ? transform(v) : v;
    setForm((p) => ({ ...p, [k]: val }));
    if (errors[k]) setErrors((p) => ({ ...p, [k]: "" }));
  };

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = "Name is required";
    else if (!validName(form.name)) e.name = "Name can contain letters only";
    if (!form.email.trim()) e.email = "Email is required";
    else if (!EMAIL_REGEX.test(form.email.trim())) e.email = "Please enter a valid email address (e.g., aaa@gmail.com)";
    if (!form.address.trim()) e.address = "Address is required";
    if (!form.city.trim()) e.city = "City is required";
    else if (!validLoc(form.city)) e.city = "City can contain letters only";
    if (!form.state.trim()) e.state = "State is required";
    else if (!validLoc(form.state)) e.state = "State can contain letters only";
    const isBicycle = form.vehicleType === "bicycle";
    const evOrBicycle = form.vehicleType === "ev" || isBicycle;
    if (!isBicycle && !form.vehicleNumber.trim()) e.vehicleNumber = "Vehicle number is required";
    else if (form.vehicleNumber.trim() && !/^[A-Z]{2}[0-9]{1,2}[A-Z]{1,2}[0-9]{4}$/.test(form.vehicleNumber)) e.vehicleNumber = "Invalid vehicle number format (e.g., MH12AB1234)";
    if (!evOrBicycle && !form.drivingLicenseNumber.trim()) e.drivingLicenseNumber = "Driving License is required for this vehicle type";
    else if (form.drivingLicenseNumber.trim() && !/^[A-Z]{2}[0-9]{2}[0-9]{4}[0-9]{7}$/.test(form.drivingLicenseNumber)) e.drivingLicenseNumber = "Invalid DL format (e.g., MH1220110012345)";
    if (!form.panNumber.trim()) e.panNumber = "PAN number is required";
    else if (!/^[A-Z]{5}[0-9]{4}[A-Z]{1}$/.test(form.panNumber)) e.panNumber = "Invalid PAN format (e.g., ABCDE1234F)";
    if (!form.aadharNumber.trim()) e.aadharNumber = "Aadhar number is required";
    else if (!/^\d{12}$/.test(form.aadharNumber)) e.aadharNumber = "Aadhar number must be 12 digits";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = () => {
    if (!validate()) return toast.error("Please fill all required fields correctly");
    const details = { ...form, name: form.name.trim(), email: form.email.trim(), address: form.address.trim(), city: form.city.trim(), state: form.state.trim(), vehicleName: form.vehicleName.trim(), phone: String(form.phone || "").replace(/\D/g, "").slice(0, 15) };
    localStore.setItem(SIGNUP_DETAILS_KEY, JSON.stringify(details));
    toast.success("Details saved");
    router.push("/signup/documents");
    return undefined;
  };

  const isBicycle = form.vehicleType === "bicycle";
  const evOrBicycle = form.vehicleType === "ev" || isBicycle;

  return (
    <Screen bg={palette.white} edges={["top", "bottom"]}>
      <PageHeader title="Complete Your Profile" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          <Txt weight={700} style={{ fontSize: 20, color: palette.gray900 }}>Basic Details</Txt>
          <Txt style={{ fontSize: 13, color: palette.gray600, marginTop: 4, marginBottom: 20 }}>Please provide your information to continue</Txt>
          <View style={{ gap: 16 }}>
            <Field label="Full Name" required value={form.name} onChangeText={set("name", letters)} placeholder="Enter your full name" error={errors.name} accent={GREEN} />
            <Field label="Email" required value={form.email} onChangeText={set("email", (v) => v.replace(/\s/g, "").toLowerCase())} placeholder="Enter your email" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} error={errors.email} accent={GREEN} />
            <Field label="Address" required value={form.address} onChangeText={set("address")} placeholder="Enter your address" multiline error={errors.address} accent={GREEN} />
            <View style={{ flexDirection: "row", gap: 12 }}>
              <Field style={{ flex: 1 }} label="City" required value={form.city} onChangeText={set("city", location)} placeholder="City" error={errors.city} accent={GREEN} />
              <Field style={{ flex: 1 }} label="State" required value={form.state} onChangeText={set("state", location)} placeholder="State" error={errors.state} accent={GREEN} />
            </View>
            <View>
              <Txt weight={600} style={styles.label}>
                Vehicle Type <Txt weight={600} style={{ color: palette.red500 }}>*</Txt>
              </Txt>
              <View style={{ flexDirection: "row", gap: 8 }}>
                {VEHICLES.map(([v, l]) => {
                  const on = form.vehicleType === v;
                  return (
                    <Pressable key={v} onPress={() => set("vehicleType")(v)} style={[styles.vehicle, on && { borderColor: GREEN, backgroundColor: "#f0fdf4" }]}>
                      <Txt weight={600} style={{ fontSize: 13, color: on ? GREEN : palette.gray700 }}>{l}</Txt>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            <Field label="Vehicle Name/Model (Optional)" value={form.vehicleName} onChangeText={set("vehicleName")} placeholder="e.g., Honda Activa" accent={GREEN} />
            <Field label={`Vehicle Number${isBicycle ? " (Optional)" : ""}`} required={!isBicycle} value={form.vehicleNumber} onChangeText={set("vehicleNumber", (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10))} placeholder="e.g., MH12AB1234" autoCapitalize="characters" error={errors.vehicleNumber} accent={GREEN} />
            <Field label={`Driving License Number${evOrBicycle ? " (Optional)" : ""}`} required={!evOrBicycle} value={form.drivingLicenseNumber} onChangeText={set("drivingLicenseNumber", (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 15))} placeholder="e.g., MH1220110012345" autoCapitalize="characters" error={errors.drivingLicenseNumber} accent={GREEN} />
            <Field label="PAN Number" required value={form.panNumber} onChangeText={set("panNumber", (v) => v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 10))} placeholder="ABCDE1234F" autoCapitalize="characters" error={errors.panNumber} accent={GREEN} />
            <Field label="Aadhar Number" required value={form.aadharNumber} onChangeText={set("aadharNumber", (v) => v.replace(/\D/g, "").slice(0, 12))} placeholder="12-digit Aadhar number" keyboardType="number-pad" error={errors.aadharNumber} accent={GREEN} />
            <Field label="Referral Code (Optional)" value={form.ref} onChangeText={set("ref")} placeholder="Enter referral code" autoCapitalize="characters" accent={GREEN} />
          </View>
          <Pressable onPress={submit} style={styles.cta}>
            <Txt weight={700} style={{ fontSize: 16, color: palette.white }}>Continue</Txt>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  label: { fontSize: 13, color: palette.gray700, marginBottom: 6 },
  vehicle: { flex: 1, height: 44, borderRadius: 10, borderWidth: 1, borderColor: palette.gray300, alignItems: "center", justifyContent: "center" },
  cta: { marginTop: 24, height: 52, borderRadius: 12, backgroundColor: GREEN, alignItems: "center", justifyContent: "center" },
});
