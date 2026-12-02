/** Port of DeliveryV2/pages/profile/ProfileBankV2.jsx — view / edit bank details + PAN number. */
import React, { useEffect, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { Edit2, Save } from "lucide-react-native";
import Screen from "../../src/components/ui/Screen";
import PageHeader from "../../src/components/ui/PageHeader";
import Txt from "../../src/components/ui/Txt";
import Spinner from "../../src/components/ui/Spinner";
import { deliveryAPI } from "../../src/api";
import { toast } from "../../src/utils/toast";
import { fonts, palette } from "../../src/theme";

const FIELDS = [
  ["Account Holder", "accountHolderName"],
  ["Account Number", "accountNumber"],
  ["IFSC Code", "ifscCode"],
  ["Bank Name", "bankName"],
  ["PAN Number", "panNumber"],
];

export default function ProfileBankScreen() {
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({ accountHolderName: "", accountNumber: "", ifscCode: "", bankName: "", panNumber: "" });

  useEffect(() => {
    deliveryAPI
      .getProfile()
      .then((res) => {
        const p = res?.data?.data?.profile;
        const b = p?.documents?.bankDetails || {};
        setForm({ accountHolderName: b.accountHolderName || "", accountNumber: b.accountNumber || "", ifscCode: b.ifscCode || "", bankName: b.bankName || "", panNumber: p?.documents?.pan?.number || "" });
      })
      .catch(() => toast.error("Failed to load details"))
      .finally(() => setLoading(false));
  }, []);

  const save = async () => {
    if (!form.accountNumber || !form.ifscCode) return toast.error("Missing mandatory fields");
    setSaving(true);
    try {
      const res = await deliveryAPI.updateProfileDetails({ documents: { bankDetails: { accountHolderName: form.accountHolderName, accountNumber: form.accountNumber, ifscCode: form.ifscCode, bankName: form.bankName }, pan: { number: form.panNumber } } });
      if (res?.data?.success) {
        toast.success("Bank details updated");
        setEditing(false);
      }
    } catch {
      toast.error("Update failed");
    } finally {
      setSaving(false);
    }
    return undefined;
  };

  const clean = (key, v) => (key === "accountNumber" ? v.replace(/\D/g, "") : key === "ifscCode" || key === "panNumber" ? v.toUpperCase().replace(/[^A-Z0-9]/g, "") : v);

  return (
    <Screen bg={palette.gray50} edges={["top", "bottom"]}>
      <PageHeader
        title="Bank Details"
        titleStyle={{ fontSize: 20 }}
        right={
          !editing && !loading ? (
            <Pressable onPress={() => setEditing(true)} style={styles.editBtn} hitSlop={6}>
              <Edit2 size={16} color="#ea580c" />
            </Pressable>
          ) : null
        }
      />
      {loading ? (
        <Spinner full color="#f97316" />
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 24, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
            <View style={{ gap: 14 }}>
              {FIELDS.map(([label, key]) => (
                <View key={key} style={styles.card}>
                  <Txt weight={800} style={styles.label}>{label.toUpperCase()}</Txt>
                  {editing ? (
                    <TextInput
                      value={form[key]}
                      onChangeText={(t) => setForm((p) => ({ ...p, [key]: clean(key, t) }))}
                      keyboardType={key === "accountNumber" ? "number-pad" : "default"}
                      autoCapitalize={key === "ifscCode" || key === "panNumber" ? "characters" : "words"}
                      style={styles.input}
                      placeholderTextColor={palette.gray400}
                    />
                  ) : (
                    <Txt weight={700} style={{ fontSize: 14, color: "#030712" }}>{form[key] || "Not provided"}</Txt>
                  )}
                </View>
              ))}
            </View>
            {editing ? (
              <Pressable disabled={saving} onPress={save} style={[styles.save, saving && { opacity: 0.7 }]}>
                {saving ? <Spinner color={palette.white} /> : <Save size={18} color={palette.white} />}
                <Txt weight={800} style={{ color: palette.white, fontSize: 14, letterSpacing: 1.5 }}>SAVE CHANGES</Txt>
              </Pressable>
            ) : null}
          </ScrollView>
        </KeyboardAvoidingView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  editBtn: { padding: 8, backgroundColor: "#fff7ed", borderRadius: 12 },
  card: { backgroundColor: palette.white, borderRadius: 16, padding: 18, borderWidth: 1, borderColor: palette.gray100 },
  label: { fontSize: 10, color: palette.gray400, letterSpacing: 1.6, marginBottom: 8 },
  input: { height: 46, backgroundColor: palette.gray50, borderWidth: 1, borderColor: palette.gray100, borderRadius: 12, paddingHorizontal: 14, paddingVertical: 0, fontFamily: fonts.bold, fontSize: 14, color: "#030712", includeFontPadding: false },
  save: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 60, borderRadius: 16, backgroundColor: palette.black, elevation: 6 },
});
