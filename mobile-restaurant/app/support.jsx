/** Port of pages/restaurant/RestaurantSupport.jsx — ticket stats, raise ticket form, my tickets with status filter + admin response. */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, View } from "react-native";
import { Send } from "lucide-react-native";
import Screen from "../src/components/ui/Screen";
import PageHeader from "../src/components/ui/PageHeader";
import Txt from "../src/components/ui/Txt";
import Spinner from "../src/components/ui/Spinner";
import Field from "../src/components/ui/Field";
import { restaurantAPI } from "../src/api";
import { toast } from "../src/utils/toast";
import { palette, rt } from "../src/theme";

const CATEGORY_OPTIONS = [
  { value: "orders", label: "Orders" },
  { value: "payments", label: "Payments" },
  { value: "menu", label: "Menu" },
  { value: "restaurant", label: "Restaurant Profile" },
  { value: "technical", label: "Technical" },
  { value: "other", label: "Other" },
];
const PRIORITY_OPTIONS = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
];
const STATUS_OPTIONS = [
  { value: "", label: "All" },
  { value: "open", label: "Open" },
  { value: "in-progress", label: "In Progress" },
  { value: "resolved", label: "Resolved" },
];
const statusColors = (s) => (s === "resolved" ? { bg: "#d1fae5", fg: "#047857", bd: "#a7f3d0" } : s === "in-progress" ? { bg: "#dbeafe", fg: "#1d4ed8", bd: "#bfdbfe" } : { bg: "#fef3c7", fg: "#b45309", bd: "#fde68a" });

function Chips({ options, value, onChange }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
      {options.map((o) => {
        const on = value === o.value;
        return (
          <Pressable key={o.value || "all"} onPress={() => onChange(o.value)} style={[styles.chip, on && { backgroundColor: rt.primary, borderColor: rt.primary }]}>
            <Txt weight={600} style={{ fontSize: 12, color: on ? palette.white : palette.gray700 }}>{o.label}</Txt>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export default function RestaurantSupportScreen() {
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");
  const [form, setForm] = useState({ category: "orders", issueType: "", subject: "", orderRef: "", priority: "medium", description: "" });
  const set = (k) => (v) => setForm((p) => ({ ...p, [k]: v }));

  const stats = useMemo(
    () => ({ total: tickets.length, open: tickets.filter((t) => t.status === "open").length, inProgress: tickets.filter((t) => t.status === "in-progress").length, resolved: tickets.filter((t) => t.status === "resolved").length }),
    [tickets],
  );

  const loadTickets = useCallback(async () => {
    try {
      setLoading(true);
      const res = await restaurantAPI.getSupportTickets({ status: statusFilter || undefined, limit: 100, page: 1 });
      setTickets(res?.data?.data?.tickets || []);
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to load support tickets");
      setTickets([]);
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);
  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  const submit = async () => {
    if (!form.issueType.trim()) return toast.error("Issue type is required");
    try {
      setSubmitting(true);
      await restaurantAPI.createSupportTicket({ category: form.category, issueType: form.issueType.trim(), subject: form.subject.trim(), orderRef: form.orderRef.trim(), priority: form.priority, description: form.description.trim() });
      toast.success("Support ticket submitted");
      setForm((p) => ({ ...p, issueType: "", subject: "", orderRef: "", description: "" }));
      await loadTickets();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to submit support ticket");
    } finally {
      setSubmitting(false);
    }
    return undefined;
  };

  return (
    <Screen bg={palette.gray50} edges={["top", "bottom"]}>
      <PageHeader title="Support" subtitle="Raise issue and track admin response" />
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 48 }} keyboardShouldPersistTaps="handled">
          <View style={styles.stats}>
            {[
              ["Total", stats.total, palette.gray900],
              ["Open", stats.open, "#b45309"],
              ["In progress", stats.inProgress, "#1d4ed8"],
              ["Resolved", stats.resolved, "#047857"],
            ].map(([l, v, c]) => (
              <View key={l} style={styles.stat}>
                <Txt weight={500} style={{ fontSize: 11, color: palette.gray500 }}>{l}</Txt>
                <Txt weight={700} style={{ fontSize: 18, color: c, marginTop: 2 }}>{v}</Txt>
              </View>
            ))}
          </View>

          <View style={styles.card}>
            <Txt weight={700} style={styles.cardTitle}>Raise support ticket</Txt>
            <Txt weight={600} style={styles.label}>Category</Txt>
            <Chips options={CATEGORY_OPTIONS} value={form.category} onChange={set("category")} />
            <Txt weight={600} style={[styles.label, { marginTop: 12 }]}>Priority</Txt>
            <Chips options={PRIORITY_OPTIONS} value={form.priority} onChange={set("priority")} />
            <View style={{ gap: 10, marginTop: 14 }}>
              <Field value={form.issueType} onChangeText={set("issueType")} placeholder="Issue type (required)" maxLength={120} accent={rt.primary} />
              <Field value={form.subject} onChangeText={set("subject")} placeholder="Short subject" maxLength={180} accent={rt.primary} />
              <Field value={form.orderRef} onChangeText={set("orderRef")} placeholder="Order ID (optional)" maxLength={80} accent={rt.primary} />
              <Field value={form.description} onChangeText={set("description")} placeholder="Describe your issue" maxLength={1000} multiline accent={rt.primary} />
            </View>
            <Pressable disabled={submitting} onPress={submit} style={[styles.submit, submitting && { opacity: 0.6 }]}>
              {submitting ? <Spinner color={palette.white} /> : <Send size={16} color={palette.white} />}
              <Txt weight={600} style={{ color: palette.white, fontSize: 14 }}>Submit Ticket</Txt>
            </Pressable>
          </View>

          <View style={styles.card}>
            <Txt weight={700} style={[styles.cardTitle, { marginBottom: 10 }]}>My tickets</Txt>
            <Chips options={STATUS_OPTIONS} value={statusFilter} onChange={setStatusFilter} />
            <View style={{ marginTop: 12, gap: 10 }}>
              {loading ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 16, justifyContent: "center" }}>
                  <Spinner color={rt.primary} />
                  <Txt style={{ fontSize: 13, color: palette.gray500 }}>Loading tickets...</Txt>
                </View>
              ) : tickets.length === 0 ? (
                <Txt style={{ fontSize: 13, color: palette.gray500, textAlign: "center", paddingVertical: 16 }}>No support tickets found.</Txt>
              ) : (
                tickets.map((t) => {
                  const c = statusColors(t.status);
                  return (
                    <View key={t._id} style={styles.ticket}>
                      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                        <Txt numberOfLines={1} style={{ flex: 1, fontSize: 11, color: palette.gray500 }}>#{String(t._id).slice(-6)} • {new Date(t.createdAt).toLocaleString()}</Txt>
                        <View style={[styles.status, { backgroundColor: c.bg, borderColor: c.bd }]}>
                          <Txt weight={600} style={{ fontSize: 11, color: c.fg, textTransform: "capitalize" }}>{t.status}</Txt>
                        </View>
                      </View>
                      <Txt weight={600} style={{ fontSize: 14, color: palette.gray900, marginTop: 6 }}>{t.issueType}</Txt>
                      {t.subject ? <Txt style={styles.tMeta}>Subject: {t.subject}</Txt> : null}
                      {t.orderRef ? <Txt style={styles.tMeta}>Order: {t.orderRef}</Txt> : null}
                      {t.description ? <Txt style={[styles.tMeta, { color: palette.gray700 }]}>{t.description}</Txt> : null}
                      {t.adminResponse ? (
                        <View style={styles.reply}>
                          <Txt weight={700} style={{ fontSize: 11, color: "#047857" }}>Admin response</Txt>
                          <Txt style={{ fontSize: 13, color: palette.gray800, marginTop: 2 }}>{t.adminResponse}</Txt>
                        </View>
                      ) : null}
                    </View>
                  );
                })
              )}
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  stats: { flexDirection: "row", gap: 8 },
  stat: { flex: 1, backgroundColor: palette.white, borderRadius: 12, borderWidth: 1, borderColor: palette.gray200, padding: 10 },
  card: { backgroundColor: palette.white, borderRadius: 16, borderWidth: 1, borderColor: palette.gray200, padding: 14 },
  cardTitle: { fontSize: 15, color: palette.gray900, marginBottom: 12 },
  label: { fontSize: 12, color: palette.gray600, marginBottom: 6 },
  chip: { paddingHorizontal: 12, height: 34, borderRadius: 999, borderWidth: 1, borderColor: palette.gray200, alignItems: "center", justifyContent: "center", backgroundColor: palette.white },
  submit: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 48, borderRadius: 12, backgroundColor: rt.primary, marginTop: 14 },
  ticket: { borderWidth: 1, borderColor: palette.gray200, borderRadius: 12, padding: 12 },
  status: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999, borderWidth: 1 },
  tMeta: { fontSize: 12, color: palette.gray600, marginTop: 3 },
  reply: { marginTop: 8, padding: 10, borderRadius: 10, backgroundColor: "#ecfdf5", borderWidth: 1, borderColor: "#a7f3d0" },
});
