/** Port of pages/restaurant/Promocodes.jsx — list (toggle / delete) + create form rendered as a page (like web). */
import React, { useCallback, useEffect, useState } from "react";
import { Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import DateTimePicker from "@react-native-community/datetimepicker";
import { ArrowLeft, Ticket, Plus, Trash2, X, Calendar } from "lucide-react-native";
import Txt from "../src/components/ui/Txt";
import Spinner from "../src/components/ui/Spinner";
import Field from "../src/components/ui/Field";
import { restaurantAPI } from "../src/api";
import { toast } from "../src/utils/toast";
import { palette, rt } from "../src/theme";

const EMPTY = { code: "", description: "", discountType: "PERCENTAGE", discountValue: "", minOrderAmount: "", maxDiscountAmount: "", expiryDate: "", usageLimit: "" };
const num = (t) => t.replace(/[^\d.]/g, "");

export default function PromocodesScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [promocodes, setPromocodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [showDate, setShowDate] = useState(false);
  const set = (k) => (v) => setForm((p) => ({ ...p, [k]: v }));

  const fetchPromocodes = useCallback(async () => {
    try {
      setLoading(true);
      const res = await restaurantAPI.getPromocodes();
      setPromocodes(res?.data?.data?.promocodeList || []);
    } catch {
      toast.error("Failed to load promo codes");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    fetchPromocodes();
  }, [fetchPromocodes]);

  const toggle = async (id, cur) => {
    try {
      await restaurantAPI.togglePromocodeStatus(id, !cur);
      toast.success(cur ? "Promo code disabled" : "Promo code enabled");
      fetchPromocodes();
    } catch {
      toast.error("Failed to update status");
    }
  };
  const remove = (id) =>
    Alert.alert("Delete promo code", "Are you sure you want to delete this promo code?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await restaurantAPI.deletePromocode(id);
            toast.success("Promo code deleted");
            fetchPromocodes();
          } catch {
            toast.error("Failed to delete promo code");
          }
        },
      },
    ]);

  const submit = async () => {
    if (!form.code.trim() || !form.description.trim() || !form.discountValue || !form.expiryDate) return toast.error("Please fill all required fields");
    try {
      setSubmitting(true);
      const payload = { code: form.code.toUpperCase().trim(), description: form.description, discountType: form.discountType, discountValue: Number(form.discountValue), minOrderAmount: Number(form.minOrderAmount) || 0, expiryDate: new Date(form.expiryDate).toISOString() };
      if (form.maxDiscountAmount && form.discountType === "PERCENTAGE") payload.maxDiscountAmount = Number(form.maxDiscountAmount);
      if (form.usageLimit) payload.usageLimit = Number(form.usageLimit);
      await restaurantAPI.createPromocode(payload);
      toast.success("Promo code created successfully!");
      setFormOpen(false);
      setForm(EMPTY);
      fetchPromocodes();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to create promo code");
    } finally {
      setSubmitting(false);
    }
    return undefined;
  };

  const tomorrow = new Date(Date.now() + 86400000);
  return (
    <View style={{ flex: 1, backgroundColor: palette.gray50 }}>
      <View style={[styles.header, { paddingTop: insets.top + 12 }]}>
        <Pressable onPress={() => (formOpen ? setFormOpen(false) : router.back())} hitSlop={8} style={styles.back}>
          <ArrowLeft size={24} color={palette.white} />
        </Pressable>
        <Txt weight={700} style={{ fontSize: 18, color: palette.white, flex: 1 }}>Promo Codes</Txt>
      </View>

      {formOpen ? (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView contentContainerStyle={{ padding: 12, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled">
            <View style={styles.formCard}>
              <View style={styles.formHead}>
                <Txt weight={700} style={{ fontSize: 17, color: palette.gray900 }}>New Promo Code</Txt>
                <Pressable onPress={() => setFormOpen(false)} hitSlop={8}>
                  <X size={20} color={palette.gray500} />
                </Pressable>
              </View>
              <View style={{ padding: 16, gap: 14 }}>
                <Field label="Code" required value={form.code} onChangeText={(t) => set("code")(t.toUpperCase())} placeholder="e.g. SUMMER50" autoCapitalize="characters" accent={rt.primary} />
                <Field label="Description" required value={form.description} onChangeText={set("description")} placeholder="e.g. 50% off on orders above ₹200" accent={rt.primary} />
                <View>
                  <Txt weight={600} style={styles.label}>Discount Type</Txt>
                  <View style={{ flexDirection: "row", gap: 8 }}>
                    {[["PERCENTAGE", "Percentage (%)"], ["FLAT", "Flat Amount (₹)"]].map(([v, l]) => (
                      <Pressable key={v} onPress={() => set("discountType")(v)} style={[styles.typeBtn, form.discountType === v && { borderColor: rt.primary, backgroundColor: rt.primarySoft }]}>
                        <Txt weight={600} style={{ fontSize: 13, color: form.discountType === v ? rt.primary : palette.gray700 }}>{l}</Txt>
                      </Pressable>
                    ))}
                  </View>
                </View>
                <View style={styles.row2}>
                  <Field style={{ flex: 1 }} label={form.discountType === "PERCENTAGE" ? "Discount (%)" : "Discount (₹)"} required value={form.discountValue} onChangeText={(t) => set("discountValue")(num(t))} keyboardType="numeric" placeholder="0" accent={rt.primary} />
                  <Field style={{ flex: 1 }} label="Min Order (₹)" value={form.minOrderAmount} onChangeText={(t) => set("minOrderAmount")(num(t))} keyboardType="numeric" placeholder="0" accent={rt.primary} />
                </View>
                <View style={styles.row2}>
                  {form.discountType === "PERCENTAGE" ? <Field style={{ flex: 1 }} label="Max Discount (₹)" value={form.maxDiscountAmount} onChangeText={(t) => set("maxDiscountAmount")(num(t))} keyboardType="numeric" placeholder="Optional" accent={rt.primary} /> : null}
                  <Field style={{ flex: 1 }} label="Usage Limit" value={form.usageLimit} onChangeText={(t) => set("usageLimit")(t.replace(/\D/g, ""))} keyboardType="number-pad" placeholder="Unlimited" accent={rt.primary} />
                </View>
                <View>
                  <Txt weight={600} style={styles.label}>
                    Expiry Date <Txt weight={600} style={{ color: palette.red500 }}>*</Txt>
                  </Txt>
                  <Pressable onPress={() => setShowDate(true)} style={styles.dateBtn}>
                    <Txt weight={500} style={{ fontSize: 14, color: form.expiryDate ? palette.gray900 : palette.gray400, flex: 1 }}>{form.expiryDate ? new Date(form.expiryDate).toLocaleDateString() : "Select date"}</Txt>
                    <Calendar size={18} color={palette.gray400} />
                  </Pressable>
                </View>
              </View>
              <View style={styles.formFoot}>
                <Pressable onPress={() => setFormOpen(false)} style={[styles.footBtn, { backgroundColor: palette.gray100 }]}>
                  <Txt weight={700} style={{ color: palette.gray700 }}>Cancel</Txt>
                </Pressable>
                <Pressable disabled={submitting} onPress={submit} style={[styles.footBtn, { backgroundColor: rt.primary }, submitting && { opacity: 0.6 }]}>
                  {submitting ? <Spinner color={palette.white} /> : <Txt weight={700} style={{ color: palette.white }}>Create Code</Txt>}
                </Pressable>
              </View>
            </View>
          </ScrollView>
          {showDate ? (
            <DateTimePicker
              value={form.expiryDate ? new Date(form.expiryDate) : tomorrow}
              minimumDate={tomorrow}
              mode="date"
              onChange={(e, d) => {
                setShowDate(false);
                if (e?.type === "set" && d) set("expiryDate")(d.toISOString());
              }}
            />
          ) : null}
        </KeyboardAvoidingView>
      ) : loading ? (
        <Spinner full color={rt.primary} />
      ) : promocodes.length === 0 ? (
        <ScrollView contentContainerStyle={{ padding: 16 }}>
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <Ticket size={30} color={rt.primary} />
            </View>
            <Txt weight={700} style={{ fontSize: 19, color: palette.gray900, marginBottom: 6 }}>No Promo Codes Yet</Txt>
            <Txt style={{ fontSize: 14, color: palette.gray500, textAlign: "center", marginBottom: 20, paddingHorizontal: 16 }}>Create your first promo code to boost your sales and attract more customers!</Txt>
            <Pressable onPress={() => setFormOpen(true)} style={styles.cta}>
              <Txt weight={700} style={{ color: palette.white }}>Create Promo Code</Txt>
            </Pressable>
          </View>
        </ScrollView>
      ) : (
        <>
          <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: insets.bottom + 100 }}>
            {promocodes.map((p) => (
              <View key={p._id} style={styles.card}>
                <View style={{ height: 6, backgroundColor: p.isActive ? palette.green500 : palette.gray300 }} />
                <View style={{ padding: 16 }}>
                  <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
                    <View style={{ flex: 1 }}>
                      <View style={styles.codeTag}>
                        <Txt weight={700} style={{ color: rt.primary, letterSpacing: 1.2 }}>{p.code}</Txt>
                      </View>
                      <Txt weight={600} style={{ fontSize: 13, color: palette.gray900 }}>{p.description}</Txt>
                    </View>
                    <View style={{ alignItems: "flex-end", gap: 8 }}>
                      <Txt weight={800} style={{ fontSize: 17, color: rt.primary }}>{p.discountType === "PERCENTAGE" ? `${p.discountValue}% OFF` : `₹${p.discountValue} OFF`}</Txt>
                      <Pressable onPress={() => remove(p._id)} hitSlop={8} style={styles.trash}>
                        <Trash2 size={16} color={palette.red500} />
                      </Pressable>
                    </View>
                  </View>
                  <View style={styles.grid}>
                    <View style={styles.cell}>
                      <Txt style={styles.cellLabel}>Min Order</Txt>
                      <Txt weight={600} style={styles.cellValue}>₹{p.minOrderAmount}</Txt>
                    </View>
                    {p.discountType === "PERCENTAGE" && p.maxDiscountAmount ? (
                      <View style={styles.cell}>
                        <Txt style={styles.cellLabel}>Max Discount</Txt>
                        <Txt weight={600} style={styles.cellValue}>₹{p.maxDiscountAmount}</Txt>
                      </View>
                    ) : null}
                    <View style={styles.cell}>
                      <Txt style={styles.cellLabel}>Expires</Txt>
                      <Txt weight={600} style={styles.cellValue}>{new Date(p.expiryDate).toLocaleDateString()}</Txt>
                    </View>
                    <View style={styles.cell}>
                      <Txt style={styles.cellLabel}>Usage</Txt>
                      <Txt weight={600} style={styles.cellValue}>{p.usageCount || 0} {p.usageLimit ? `/ ${p.usageLimit}` : "used"}</Txt>
                    </View>
                  </View>
                  <View style={styles.cardFoot}>
                    <Txt weight={600} style={{ fontSize: 13, color: p.isActive ? palette.green600 : palette.gray500 }}>{p.isActive ? "Active" : "Inactive"}</Txt>
                    <Switch value={!!p.isActive} onValueChange={() => toggle(p._id, p.isActive)} trackColor={{ true: rt.primary, false: palette.gray200 }} thumbColor={palette.white} />
                  </View>
                </View>
              </View>
            ))}
          </ScrollView>
          <Pressable onPress={() => setFormOpen(true)} style={[styles.fab, { bottom: insets.bottom + 24 }]}>
            <Plus size={24} color={palette.white} />
          </Pressable>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  header: { backgroundColor: rt.primary, flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingBottom: 14, elevation: 4 },
  back: { padding: 4, borderRadius: 8 },
  label: { fontSize: 13, color: palette.gray700, marginBottom: 6 },
  formCard: { backgroundColor: palette.white, borderRadius: 20, borderWidth: 1, borderColor: palette.gray100, overflow: "hidden" },
  formHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: palette.gray100 },
  formFoot: { flexDirection: "row", gap: 10, padding: 16, borderTopWidth: 1, borderTopColor: palette.gray100 },
  footBtn: { flex: 1, height: 48, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  row2: { flexDirection: "row", gap: 10 },
  typeBtn: { flex: 1, height: 44, borderRadius: 12, borderWidth: 1, borderColor: palette.gray200, alignItems: "center", justifyContent: "center" },
  dateBtn: { flexDirection: "row", alignItems: "center", height: 48, borderRadius: 12, borderWidth: 1, borderColor: palette.gray200, paddingHorizontal: 14 },
  empty: { alignItems: "center", paddingVertical: 48, backgroundColor: palette.white, borderRadius: 20, borderWidth: 1, borderColor: palette.gray100, marginTop: 8 },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: rt.primarySoft, alignItems: "center", justifyContent: "center", marginBottom: 14 },
  cta: { backgroundColor: rt.primary, paddingHorizontal: 24, height: 48, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  card: { backgroundColor: palette.white, borderRadius: 16, overflow: "hidden", borderWidth: 1, borderColor: palette.gray100 },
  codeTag: { alignSelf: "flex-start", backgroundColor: rt.primarySoft, borderWidth: 1, borderColor: rt.border, borderRadius: 6, paddingHorizontal: 10, paddingVertical: 3, marginBottom: 6 },
  trash: { padding: 6, borderRadius: 8, backgroundColor: palette.red50 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 14 },
  cell: { width: "48%", flexGrow: 1, backgroundColor: palette.gray50, borderRadius: 8, padding: 8 },
  cellLabel: { fontSize: 11, color: palette.gray500, marginBottom: 1 },
  cellValue: { fontSize: 12, color: palette.gray900 },
  cardFoot: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 14, paddingTop: 12, borderTopWidth: 1, borderTopColor: palette.gray100 },
  fab: { position: "absolute", right: 20, width: 56, height: 56, borderRadius: 28, backgroundColor: rt.primary, alignItems: "center", justifyContent: "center", elevation: 6 },
});
