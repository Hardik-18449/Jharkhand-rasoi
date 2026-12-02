/** Port of pages/restaurant/MenuCategoriesPage.jsx — own categories with approval status, create/edit sheet, toggle, delete. */
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Alert, Image, Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from "react-native";
import { BadgeCheck, Clock3, Edit2, Eye, EyeOff, Globe, Plus, Trash2, Upload, X } from "lucide-react-native";
import Screen from "../src/components/ui/Screen";
import PageHeader from "../src/components/ui/PageHeader";
import Txt from "../src/components/ui/Txt";
import Spinner from "../src/components/ui/Spinner";
import BottomSheet from "../src/components/ui/BottomSheet";
import { restaurantAPI } from "../src/api";
import { pickImage } from "../src/utils/pickImage";
import { toast } from "../src/utils/toast";
import { fonts, palette } from "../src/theme";

const defaultForm = { name: "", type: "", image: "", isActive: true, sortOrder: 0, foodTypeScope: "Veg" };
const SCOPES = ["Veg", "Non-Veg", "Both"];
const approvalColors = (status) => {
  const v = String(status || "pending").toLowerCase();
  if (v === "approved") return { bg: "#ecfdf5", fg: "#047857", bd: "#a7f3d0" };
  if (v === "rejected") return { bg: "#fff1f2", fg: "#be123c", bd: "#fecdd3" };
  return { bg: "#fffbeb", fg: "#b45309", bd: "#fde68a" };
};
const scopeColors = (scope) => {
  if (scope === "Veg") return { bg: "#f0fdf4", fg: "#15803d", bd: "#bbf7d0" };
  if (scope === "Non-Veg") return { bg: "#fef2f2", fg: "#b91c1c", bd: "#fecaca" };
  return { bg: "#f1f5f9", fg: "#334155", bd: "#e2e8f0" };
};

function Pill({ c, children, icon }) {
  return (
    <View style={[styles.pill, { backgroundColor: c.bg, borderColor: c.bd }]}>
      {icon}
      <Txt weight={600} style={{ fontSize: 11, color: c.fg }}>{children}</Txt>
    </View>
  );
}

export default function MenuCategoriesScreen() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(defaultForm);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null);
  const [saving, setSaving] = useState(false);

  const fetchCategories = useCallback(async () => {
    try {
      setLoading(true);
      const res = await restaurantAPI.getAllCategories();
      const list = res?.data?.data?.categories || [];
      setCategories(Array.isArray(list) ? list : []);
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to load categories");
      setCategories([]);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    fetchCategories();
  }, [fetchCategories]);

  const own = useMemo(() => categories.filter((c) => c.ownedByRestaurant), [categories]);

  const reset = () => {
    setShowModal(false);
    setEditing(null);
    setForm(defaultForm);
    setFile(null);
    setPreview(null);
    setSaving(false);
  };
  const openCreate = () => {
    reset();
    setShowModal(true);
  };
  const openEdit = (c) => {
    if (!c?.canEdit) return toast.error("Admin controls this category now");
    setEditing(c);
    setForm({ name: c?.name || "", type: c?.type || "", image: c?.image || "", isActive: c?.isActive !== false, sortOrder: Number.isFinite(Number(c?.sortOrder)) ? Number(c.sortOrder) : 0, foodTypeScope: c?.foodTypeScope || "Veg" });
    setFile(null);
    setPreview(c?.image || null);
    setShowModal(true);
    return undefined;
  };
  const choose = async () => {
    const f = await pickImage({ aspect: [1, 1] });
    if (f) {
      setFile(f);
      setPreview(f.uri);
    }
  };

  const save = async () => {
    if (!String(form.name || "").trim()) return toast.error("Category name is required");
    try {
      setSaving(true);
      let imageUrl = String(form.image || "").trim();
      if (file) {
        const res = await restaurantAPI.uploadMedia(file, { folder: "food/categories" });
        const url = res?.data?.data?.url || res?.data?.url;
        if (url) imageUrl = String(url);
      }
      const payload = { name: form.name.trim(), type: String(form.type || "").trim(), image: imageUrl, isActive: form.isActive !== false, sortOrder: Number(form.sortOrder) || 0, foodTypeScope: form.foodTypeScope };
      if (editing) {
        await restaurantAPI.updateCategory(editing._id || editing.id, payload);
        toast.success("Category updated and sent for admin approval");
      } else {
        await restaurantAPI.createCategory(payload);
        toast.success("Category created and sent for admin approval");
      }
      reset();
      fetchCategories();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to save category");
      setSaving(false);
    }
    return undefined;
  };

  const remove = (c) => {
    if (!c?.canDelete) return toast.error(c?.canEdit ? "Remove foods from this category before deleting it" : "Admin controls this category now");
    Alert.alert("Delete category", `Delete "${c.name}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await restaurantAPI.deleteCategory(c._id || c.id);
            toast.success("Category deleted successfully");
            fetchCategories();
          } catch (e) {
            toast.error(e?.response?.data?.message || "Failed to delete category");
          }
        },
      },
    ]);
    return undefined;
  };
  const toggleActive = async (c) => {
    if (!c?.canEdit) return toast.error("Admin controls this category now");
    try {
      await restaurantAPI.updateCategory(c._id || c.id, { isActive: !(c?.isActive !== false) });
      toast.success("Category updated and sent for admin approval");
      fetchCategories();
    } catch (e) {
      toast.error(e?.response?.data?.message || "Failed to update category");
    }
    return undefined;
  };

  return (
    <Screen bg="#f8fafc" edges={["top", "bottom"]}>
      <PageHeader title="Menu Categories" subtitle="Create categories, track approvals, and resubmit edits safely." />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 14, paddingBottom: 48 }}>
        <View style={styles.card}>
          <Txt weight={600} style={{ fontSize: 14, color: "#0f172a" }}>How this works</Txt>
          <Txt style={{ fontSize: 13, color: "#475569", marginTop: 6, lineHeight: 19 }}>
            New categories stay pending until admin approval. Editing an approved category sends it back for review. Only approved categories can be used for food uploads.
          </Txt>
        </View>
        <Pressable onPress={openCreate} style={styles.addBtn}>
          <Plus size={20} color={palette.white} />
          <Txt weight={600} style={{ color: palette.white, fontSize: 15 }}>Add Category</Txt>
        </Pressable>

        {loading ? (
          <Spinner full color="#64748b" />
        ) : own.length === 0 ? (
          <View style={styles.empty}>
            <Txt weight={600} style={{ fontSize: 17, color: "#0f172a", textAlign: "center" }}>No restaurant categories yet</Txt>
            <Txt style={{ fontSize: 13, color: "#64748b", marginTop: 6, textAlign: "center" }}>Start with a category and choose whether it should accept veg, non-veg, or both kinds of dishes.</Txt>
          </View>
        ) : (
          own.map((c) => {
            const status = c?.approvalStatus || "pending";
            return (
              <View key={c._id || c.id} style={styles.card}>
                <View style={{ flexDirection: "row", gap: 12 }}>
                  <View style={styles.thumb}>
                    {c?.image ? <Image source={{ uri: c.image }} style={{ width: "100%", height: "100%" }} /> : <Txt weight={700} style={{ fontSize: 18, color: "#64748b" }}>{String(c?.name || "C").slice(0, 1).toUpperCase()}</Txt>}
                  </View>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Txt weight={600} style={{ fontSize: 15, color: "#0f172a" }}>{c.name}</Txt>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
                      <Pill c={approvalColors(status)} icon={status === "approved" ? <BadgeCheck size={13} color={approvalColors(status).fg} /> : <Clock3 size={13} color={approvalColors(status).fg} />}>
                        {status.charAt(0).toUpperCase() + status.slice(1)}
                      </Pill>
                      <Pill c={scopeColors(c?.foodTypeScope)}>{c?.foodTypeScope || "Both"}</Pill>
                      {c?.isGlobal ? <Pill c={{ bg: "#f0f9ff", fg: "#0369a1", bd: "#bae6fd" }} icon={<Globe size={13} color="#0369a1" />}>Global</Pill> : null}
                    </View>
                    <View style={{ marginTop: 8, gap: 2 }}>
                      <Txt style={styles.meta}>{c?.itemCount || 0} item(s) linked</Txt>
                      <Txt style={styles.meta}>
                        {c?.isGlobal ? "Admin controls this category now, so you can use it but not rename or delete it." : status === "approved" ? "Editing this category will send it back for admin approval." : "Foods can be added only after approval."}
                      </Txt>
                      {status === "rejected" && c?.rejectionReason ? <Txt style={[styles.meta, { color: "#e11d48" }]}>Reason: {c.rejectionReason}</Txt> : null}
                    </View>
                  </View>
                </View>
                <View style={{ flexDirection: "row", gap: 8, marginTop: 14 }}>
                  <Pressable disabled={!c?.canEdit} onPress={() => toggleActive(c)} style={[styles.iconBtn, { backgroundColor: "#f1f5f9" }, !c?.canEdit && { opacity: 0.5 }]}>
                    {c?.isActive !== false ? <Eye size={16} color="#334155" /> : <EyeOff size={16} color="#334155" />}
                  </Pressable>
                  <Pressable disabled={!c?.canEdit} onPress={() => openEdit(c)} style={[styles.iconBtn, { backgroundColor: "#eff6ff" }, !c?.canEdit && { opacity: 0.5 }]}>
                    <Edit2 size={16} color="#1d4ed8" />
                  </Pressable>
                  <Pressable disabled={!c?.canDelete} onPress={() => remove(c)} style={[styles.iconBtn, { backgroundColor: "#fff1f2" }, !c?.canDelete && { opacity: 0.5 }]}>
                    <Trash2 size={16} color="#be123c" />
                  </Pressable>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      <BottomSheet visible={showModal} onClose={reset}>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 14 }} keyboardShouldPersistTaps="handled">
          <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Txt weight={700} style={{ fontSize: 17, color: "#0f172a" }}>{editing ? "Edit Category" : "Create Category"}</Txt>
              <Txt style={{ fontSize: 12, color: "#64748b", marginTop: 2 }}>{editing ? "Any edit sends this category back for admin approval." : "Choose the diet scope carefully before sending it for approval."}</Txt>
            </View>
            <Pressable onPress={reset} hitSlop={8}>
              <X size={20} color="#475569" />
            </Pressable>
          </View>
          <View>
            <Txt weight={500} style={styles.label}>Category Name</Txt>
            <TextInput value={form.name} onChangeText={(t) => setForm((p) => ({ ...p, name: t }))} placeholder="Enter category name" placeholderTextColor="#94a3b8" style={styles.input} />
          </View>
          <View>
            <Txt weight={500} style={styles.label}>Diet Scope</Txt>
            <View style={{ flexDirection: "row", gap: 8 }}>
              {SCOPES.map((s) => (
                <Pressable key={s} onPress={() => setForm((p) => ({ ...p, foodTypeScope: s }))} style={[styles.scopeBtn, form.foodTypeScope === s && { backgroundColor: "#0f172a", borderColor: "#0f172a" }]}>
                  <Txt weight={600} style={{ fontSize: 13, color: form.foodTypeScope === s ? palette.white : "#334155" }}>{s}</Txt>
                </Pressable>
              ))}
            </View>
          </View>
          <View>
            <Txt weight={500} style={styles.label}>Category Image</Txt>
            <Pressable onPress={choose} style={styles.imgPick}>
              {preview ? (
                <Image source={{ uri: preview }} style={{ width: "100%", height: "100%", borderRadius: 14 }} />
              ) : (
                <View style={{ alignItems: "center", gap: 6 }}>
                  <Upload size={22} color="#64748b" />
                  <Txt weight={500} style={{ fontSize: 13, color: "#64748b" }}>Tap to upload image</Txt>
                  <Txt style={{ fontSize: 11, color: "#94a3b8" }}>PNG, JPG up to 5MB</Txt>
                </View>
              )}
            </Pressable>
          </View>
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Txt weight={600} style={{ fontSize: 14, color: "#0f172a" }}>Active</Txt>
              <Txt style={{ fontSize: 12, color: "#64748b" }}>Inactive categories are hidden from customers</Txt>
            </View>
            <Switch value={form.isActive !== false} onValueChange={(v) => setForm((p) => ({ ...p, isActive: v }))} trackColor={{ true: "#0f172a", false: "#cbd5e1" }} thumbColor={palette.white} />
          </View>
          <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
            <Pressable onPress={reset} style={[styles.footBtn, { backgroundColor: "#f1f5f9" }]}>
              <Txt weight={600} style={{ color: "#334155" }}>Cancel</Txt>
            </Pressable>
            <Pressable disabled={saving} onPress={save} style={[styles.footBtn, { backgroundColor: "#0f172a" }, saving && { opacity: 0.6 }]}>
              {saving ? <Spinner color={palette.white} /> : <Txt weight={600} style={{ color: palette.white }}>{editing ? "Update" : "Create"}</Txt>}
            </Pressable>
          </View>
        </ScrollView>
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: palette.white, borderRadius: 16, borderWidth: 1, borderColor: "#e2e8f0", padding: 16 },
  addBtn: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, backgroundColor: "#0f172a", borderRadius: 12, height: 50 },
  empty: { backgroundColor: palette.white, borderRadius: 16, borderWidth: 1, borderStyle: "dashed", borderColor: "#cbd5e1", paddingHorizontal: 24, paddingVertical: 40 },
  thumb: { width: 64, height: 64, borderRadius: 16, backgroundColor: "#f1f5f9", overflow: "hidden", alignItems: "center", justifyContent: "center" },
  pill: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 9, paddingVertical: 3, borderRadius: 999, borderWidth: 1 },
  meta: { fontSize: 13, color: "#64748b", lineHeight: 18 },
  iconBtn: { width: 38, height: 38, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  label: { fontSize: 13, color: "#334155", marginBottom: 6 },
  input: { height: 48, borderWidth: 1, borderColor: "#cbd5e1", borderRadius: 12, paddingHorizontal: 14, paddingVertical: 0, fontFamily: fonts.regular, fontSize: 14, color: "#0f172a" },
  scopeBtn: { flex: 1, height: 42, borderRadius: 12, borderWidth: 1, borderColor: "#cbd5e1", alignItems: "center", justifyContent: "center" },
  imgPick: { height: 140, borderRadius: 14, borderWidth: 1.5, borderStyle: "dashed", borderColor: "#cbd5e1", alignItems: "center", justifyContent: "center", backgroundColor: "#f8fafc" },
  switchRow: { flexDirection: "row", alignItems: "center", gap: 12, padding: 12, borderRadius: 12, backgroundColor: "#f8fafc" },
  footBtn: { flex: 1, height: 48, borderRadius: 12, alignItems: "center", justifyContent: "center" },
});
