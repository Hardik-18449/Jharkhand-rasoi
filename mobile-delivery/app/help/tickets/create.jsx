/** Port of DeliveryV2/pages/help/CreateSupportTicketV2.jsx — subject, description, category, priority → createSupportTicket. */
import React, { useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { Send } from "lucide-react-native";
import Screen from "../../../src/components/ui/Screen";
import PageHeader from "../../../src/components/ui/PageHeader";
import Txt from "../../../src/components/ui/Txt";
import Spinner from "../../../src/components/ui/Spinner";
import { deliveryAPI } from "../../../src/api";
import { toast } from "../../../src/utils/toast";
import { fonts, palette } from "../../../src/theme";

const CATEGORIES = [
  ["payment", "Payment"],
  ["order", "Order"],
  ["account", "Account"],
  ["technical", "Tech Issue"],
  ["other", "Other"],
];
const PRIORITIES = [
  ["low", "Low"],
  ["medium", "Medium"],
  ["high", "High"],
  ["urgent", "Urgent"],
];

function Options({ options, value, onChange }) {
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {options.map(([v, l]) => {
        const on = value === v;
        return (
          <Pressable key={v} onPress={() => onChange(v)} style={[styles.opt, on && { backgroundColor: palette.black, borderColor: palette.black }]}>
            <Txt weight={700} style={{ fontSize: 12, color: on ? palette.white : palette.gray700 }}>{l}</Txt>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function CreateSupportTicketScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({ subject: "", description: "", category: "other", priority: "medium" });
  const set = (k) => (v) => setForm((p) => ({ ...p, [k]: v }));

  const submit = async () => {
    if (form.subject.trim().length < 3) return toast.error("Subject too short");
    if (form.description.trim().length < 10) return toast.error("Description too short");
    setLoading(true);
    try {
      const res = await deliveryAPI.createSupportTicket(form);
      if (res?.data?.success) {
        toast.success("Ticket raised successfully");
        router.back();
      }
    } catch {
      toast.error("Failed to create ticket");
    } finally {
      setLoading(false);
    }
    return undefined;
  };

  return (
    <Screen bg={palette.gray50} edges={["top", "bottom"]}>
      <PageHeader title="Raise Ticket" titleStyle={{ fontSize: 20 }} />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: 40 }} keyboardShouldPersistTaps="handled">
          <View style={styles.card}>
            <Txt weight={800} style={styles.label}>ISSUE TOPIC</Txt>
            <TextInput value={form.subject} onChangeText={set("subject")} placeholder="Main subject of your concern" placeholderTextColor={palette.gray400} style={styles.input} maxLength={180} />
            <Txt weight={800} style={[styles.label, { marginTop: 18 }]}>DETAIL DESCRIPTION</Txt>
            <TextInput value={form.description} onChangeText={set("description")} placeholder="Explain your issue here..." placeholderTextColor={palette.gray400} style={[styles.input, styles.textarea]} multiline textAlignVertical="top" maxLength={1000} />
            <Txt weight={800} style={[styles.label, { marginTop: 18 }]}>CATEGORY</Txt>
            <Options options={CATEGORIES} value={form.category} onChange={set("category")} />
            <Txt weight={800} style={[styles.label, { marginTop: 18 }]}>PRIORITY</Txt>
            <Options options={PRIORITIES} value={form.priority} onChange={set("priority")} />
          </View>
          <Pressable disabled={loading} onPress={submit} style={[styles.submit, loading && { opacity: 0.7 }]}>
            {loading ? <Spinner color={palette.white} /> : <Send size={18} color={palette.white} />}
            <Txt weight={800} style={{ color: palette.white, fontSize: 13, letterSpacing: 1.5 }}>SUBMIT TICKET</Txt>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: palette.white, borderRadius: 24, padding: 18, borderWidth: 1, borderColor: palette.gray100 },
  label: { fontSize: 10, color: palette.gray400, letterSpacing: 1.6, marginBottom: 8 },
  input: { minHeight: 50, backgroundColor: palette.gray50, borderWidth: 1, borderColor: palette.gray100, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 12, fontFamily: fonts.bold, fontSize: 14, color: palette.gray900 },
  textarea: { minHeight: 140 },
  opt: { paddingHorizontal: 14, height: 38, borderRadius: 12, borderWidth: 1, borderColor: palette.gray200, alignItems: "center", justifyContent: "center", backgroundColor: palette.white },
  submit: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 58, borderRadius: 18, backgroundColor: palette.black, elevation: 4 },
});
