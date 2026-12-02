/**
 * Port of pages/restaurant/ItemDetailsPage.jsx ("Item details") — create (`/item/new`) or edit a dish:
 * image, category (approved categories only, diet-scope check), name, description, Veg / Non-Veg, prepaid + COD price
 * or variants, preparation time, in stock, recommended. Saves the same fields as web (createFood / updateFood),
 * edits go back for admin approval.
 */
import React, { useEffect, useMemo, useState } from "react";
import { Alert, Image, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Switch, TextInput, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Camera, Check, ChevronDown, Plus, Trash2, X } from "lucide-react-native";
import Screen from "../../src/components/ui/Screen";
import PageHeader from "../../src/components/ui/PageHeader";
import Txt from "../../src/components/ui/Txt";
import Spinner from "../../src/components/ui/Spinner";
import BottomSheet from "../../src/components/ui/BottomSheet";
import { restaurantAPI } from "../../src/api";
import { dispatchAppEvent } from "../../src/utils/events";
import { pickImage } from "../../src/utils/pickImage";
import { toast } from "../../src/utils/toast";
import { fonts, palette } from "../../src/theme";

const MAX_NAME = 70;
const MAX_DESC = 1000;
const PREP_TIMES = ["10-15 mins", "15-20 mins", "20-25 mins", "25-30 mins", "30-40 mins", "40-50 mins"];
const money = (t) => {
  const v = String(t).replace(/[₹\s,]/g, "").replace(/[^0-9.]/g, "");
  const parts = v.split(".");
  return parts.length > 2 ? `${parts[0]}.${parts.slice(1).join("")}` : v;
};
let draftSeq = 0;
const variantDraft = (v = {}) => ({ localId: String(v.id || v._id || `v-${Date.now()}-${draftSeq++}`), persistedId: String(v.id || v._id || ""), name: String(v.name || ""), price: v.price != null ? String(v.price) : "" });
const findItem = (sections, id) => {
  for (const s of sections || []) {
    const hit = (s.items || []).find((i) => String(i.id || i._id) === String(id));
    if (hit) return { item: hit, section: s };
    for (const sub of s.subsections || []) {
      const h = (sub.items || []).find((i) => String(i.id || i._id) === String(id));
      if (h) return { item: h, section: s };
    }
  }
  return null;
};

export default function ItemDetailsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { id, categoryId: paramCategoryId } = useLocalSearchParams();
  const isNew = !id || id === "new";

  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [item, setItem] = useState(null);
  const [categories, setCategories] = useState([]);
  const [categoryId, setCategoryId] = useState(String(paramCategoryId || ""));
  const [catOpen, setCatOpen] = useState(false);
  const [prepOpen, setPrepOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [foodType, setFoodType] = useState("Non-Veg");
  const [basePrice, setBasePrice] = useState("");
  const [codPrice, setCodPrice] = useState("");
  const [variants, setVariants] = useState([]);
  const [prepTime, setPrepTime] = useState("");
  const [inStock, setInStock] = useState(true);
  const [recommended, setRecommended] = useState(false);
  const [image, setImage] = useState("");
  const [imageFile, setImageFile] = useState(null);
  const [pureVeg, setPureVeg] = useState(false);

  useEffect(() => {
    restaurantAPI
      .getCategories()
      .then((res) => {
        const list = (res?.data?.data?.categories || []).map((c) => ({ id: String(c._id || c.id), name: c.name, foodTypeScope: c.foodTypeScope || "Both" }));
        setCategories(list);
        setCategoryId((cur) => cur || (isNew && list[0] ? list[0].id : cur));
      })
      .catch(() => setCategories([]));
    restaurantAPI
      .getCurrentRestaurant()
      .then((res) => {
        const r = res?.data?.data?.restaurant || res?.data?.restaurant;
        if (r?.pureVegRestaurant === true) {
          setPureVeg(true);
          setFoodType("Veg");
        }
      })
      .catch(() => {});
  }, [isNew]);

  useEffect(() => {
    if (isNew) return;
    restaurantAPI
      .getMenu()
      .then((res) => {
        const found = findItem(res?.data?.data?.menu?.sections, id);
        if (!found) return toast.error("Item not found");
        const it = found.item;
        setItem(it);
        setName(it.name || "");
        setDescription(it.description || "");
        setFoodType(it.foodType === "Veg" ? "Veg" : "Non-Veg");
        const vs = (it.variants || it.variations || []).filter((v) => v?.name && Number(v?.price) > 0);
        setVariants(vs.map(variantDraft));
        setBasePrice(vs.length ? "" : String(it.prepaidPrice ?? it.price ?? ""));
        setCodPrice(vs.length || it.codPrice == null ? "" : String(it.codPrice));
        setPrepTime(it.preparationTime || "");
        setInStock(it.isAvailable !== false);
        setRecommended(Boolean(it.isRecommended));
        setImage((Array.isArray(it.images) && it.images[0]) || it.image || "");
        setCategoryId((cur) => cur || String(it.categoryId || found.section?.categoryId || found.section?.id || ""));
        return undefined;
      })
      .catch(() => toast.error("Failed to load item data"))
      .finally(() => setLoading(false));
  }, [id, isNew]);

  const category = useMemo(() => categories.find((c) => c.id === categoryId), [categories, categoryId]);
  const approval = String(item?.approvalStatus || "").toLowerCase();

  const chooseImage = async () => {
    const f = await pickImage({ aspect: [4, 3], title: "Add item photo" });
    if (f) {
      setImageFile(f);
      setImage(f.uri);
    }
  };

  const save = async () => {
    if (!name.trim()) return toast.error("Please enter an item name");
    if (!category) {
      setCatOpen(true);
      return toast.error("Please select an approved category first");
    }
    if (category.foodTypeScope && category.foodTypeScope !== "Both" && category.foodTypeScope !== foodType) return toast.error(`This ${category.foodTypeScope} category cannot accept ${foodType} food`);
    const vs = variants.map((v) => ({ persistedId: v.persistedId, name: v.name.trim(), price: Number(v.price) })).filter((v) => v.name || v.persistedId || v.price);
    if (vs.some((v) => !v.name)) return toast.error("Each variant must have a name");
    if (vs.some((v) => !Number.isFinite(v.price) || v.price <= 0)) return toast.error("Each variant price must be greater than 0");
    const hasVariants = vs.length > 0;
    const price = Number(basePrice);
    if (!hasVariants && (basePrice === "" || !Number.isFinite(price) || price < 0)) return toast.error("Please enter a valid base price");

    try {
      setSaving(true);
      let imageUrl = image && /^https?:\/\//.test(image) ? image : "";
      if (imageFile) {
        let up;
        try {
          up = await restaurantAPI.uploadMedia(imageFile, { folder: "tuggo/restaurant/menu-items" });
        } catch {
          up = await restaurantAPI.uploadMedia(imageFile);
        }
        imageUrl = up?.data?.data?.url || up?.data?.url || "";
        if (!imageUrl) throw new Error("Failed to get uploaded image URL");
      }
      const payload = {
        name: name.trim(),
        description: description.trim(),
        price: hasVariants ? undefined : price,
        prepaidPrice: hasVariants ? undefined : price,
        codPrice: hasVariants ? undefined : codPrice !== "" && Number.isFinite(Number(codPrice)) ? Number(codPrice) : null,
        variants: vs.map((v) => ({ ...(v.persistedId ? { _id: v.persistedId } : {}), name: v.name, price: v.price })),
        image: imageUrl,
        foodType,
        isAvailable: inStock,
        isRecommended: Boolean(recommended),
        preparationTime: prepTime || "",
        categoryId: category.id,
        categoryName: category.name,
      };
      if (isNew) await restaurantAPI.createFood(payload);
      else await restaurantAPI.updateFood(String(item?.id || item?._id || id), payload);
      toast.success(isNew ? "Item created successfully" : "Item updated and sent for approval again");
      dispatchAppEvent("foodsChanged");
      router.back();
    } catch (e) {
      toast.error(e?.response?.data?.message || e?.message || "Failed to save item. Please try again.");
    } finally {
      setSaving(false);
    }
    return undefined;
  };

  const remove = () =>
    Alert.alert("Delete item", `Delete "${name || "this item"}"? This cannot be undone.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await restaurantAPI.deleteFood(String(item?.id || item?._id || id));
            toast.success("Item deleted successfully");
            dispatchAppEvent("foodsChanged");
            router.back();
          } catch (e) {
            toast.error(e?.response?.data?.message || e?.response?.data?.error || "Failed to delete item");
          }
        },
      },
    ]);

  return (
    <Screen bg={palette.white} edges={["top"]}>
      <PageHeader
        title="Item details"
        titleStyle={{ fontSize: 20 }}
        right={
          !isNew && !loading ? (
            <Pressable onPress={remove} hitSlop={8} style={{ padding: 6 }}>
              <Trash2 size={20} color={palette.red600} />
            </Pressable>
          ) : null
        }
      />
      {loading ? (
        <Spinner full />
      ) : (
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
          <ScrollView contentContainerStyle={{ paddingBottom: 120 }} keyboardShouldPersistTaps="handled">
            {!isNew && approval === "rejected" && item?.rejectionReason ? (
              <View style={styles.rejected}>
                <Txt weight={600} style={{ fontSize: 14, color: "#b91c1c" }}>Approval rejected</Txt>
                <Txt style={{ fontSize: 13, color: palette.red600, marginTop: 4 }}>Reason: {item.rejectionReason}</Txt>
                <Txt weight={600} style={{ fontSize: 11, color: palette.red500, marginTop: 8, letterSpacing: 1.5 }}>UPDATE THE DISH AND SAVE TO SEND IT FOR APPROVAL AGAIN</Txt>
              </View>
            ) : null}

            <Pressable onPress={chooseImage} style={styles.imageBox}>
              {image ? (
                <>
                  <Image source={{ uri: image }} style={StyleSheet.absoluteFill} resizeMode="cover" />
                  <View style={styles.changeImg}>
                    <Camera size={14} color={palette.white} />
                    <Txt weight={600} style={{ fontSize: 12, color: palette.white }}>Change photo</Txt>
                  </View>
                </>
              ) : (
                <View style={{ alignItems: "center", gap: 6 }}>
                  <Camera size={28} color={palette.gray400} />
                  <Txt weight={500} style={{ fontSize: 14, color: palette.gray600 }}>No images added yet</Txt>
                  <Txt style={{ fontSize: 12, color: palette.gray400 }}>Tap to add a photo</Txt>
                </View>
              )}
            </Pressable>

            <View style={{ padding: 16, gap: 18 }}>
              <View>
                <Txt weight={500} style={styles.label}>Category</Txt>
                <Pressable onPress={() => setCatOpen(true)} style={styles.select}>
                  <Txt style={{ fontSize: 14, color: category ? palette.gray900 : palette.gray400, flex: 1 }}>{category?.name || "Select category"}</Txt>
                  <ChevronDown size={20} color={palette.gray500} />
                </Pressable>
              </View>

              <View>
                <Txt weight={500} style={styles.label}>Item name</Txt>
                <TextInput value={name} onChangeText={setName} maxLength={MAX_NAME} placeholder="Enter item name" placeholderTextColor={palette.gray400} style={styles.input} />
                <Txt style={styles.counter}>{name.length} / {MAX_NAME}</Txt>
              </View>

              <View>
                <Txt weight={500} style={styles.label}>Item description</Txt>
                <TextInput value={description} onChangeText={setDescription} maxLength={MAX_DESC} multiline textAlignVertical="top" placeholder="Eg: Yummy veg paneer burger with a soft patty, veggies, cheese, and special sauce" placeholderTextColor={palette.gray400} style={[styles.input, { minHeight: 104, paddingTop: 12 }]} />
                <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 4 }}>
                  <Txt style={{ fontSize: 12, color: palette.red500 }}>{description.length > 0 && description.length < 5 ? "Min 5 characters required" : ""}</Txt>
                  <Txt style={{ fontSize: 12, color: palette.gray500 }}>{description.length} / {MAX_DESC}</Txt>
                </View>
                <View style={{ flexDirection: "row", gap: 8, marginTop: 12 }}>
                  {["Veg", ...(pureVeg ? [] : ["Non-Veg"])].map((t) => {
                    const on = foodType === t;
                    const c = t === "Veg" ? palette.green600 : palette.red600;
                    return (
                      <Pressable key={t} onPress={() => setFoodType(t)} style={[styles.diet, on ? { borderWidth: 2, borderColor: c, backgroundColor: palette.white } : null]}>
                        {on ? <Check size={16} color={c} /> : null}
                        <Txt weight={500} style={{ fontSize: 14, color: on ? c : palette.gray700 }}>{t}</Txt>
                      </Pressable>
                    );
                  })}
                </View>
              </View>

              <View>
                <Txt weight={500} style={styles.label}>Item price</Txt>
                {variants.length === 0 ? (
                  <View style={{ gap: 12 }}>
                    <View>
                      <Txt weight={600} style={styles.subLabel}>
                        Online / Prepaid Price (₹) <Txt weight={500} style={{ fontSize: 12, color: palette.emerald600 }}>(Cashless)</Txt>
                      </Txt>
                      <View style={styles.priceWrap}>
                        <Txt style={styles.rupee}>₹</Txt>
                        <TextInput value={basePrice} onChangeText={(t) => setBasePrice(money(t))} keyboardType="decimal-pad" placeholder="e.g. 199" placeholderTextColor={palette.gray400} style={styles.priceInput} />
                      </View>
                    </View>
                    <View>
                      <Txt weight={600} style={styles.subLabel}>
                        Cash on Delivery (COD) Price (₹) <Txt style={{ fontSize: 12, color: palette.gray400 }}>(Optional)</Txt>
                      </Txt>
                      <View style={styles.priceWrap}>
                        <Txt style={styles.rupee}>₹</Txt>
                        <TextInput value={codPrice} onChangeText={(t) => setCodPrice(money(t))} keyboardType="decimal-pad" placeholder="Set higher COD price or leave empty" placeholderTextColor={palette.gray400} style={styles.priceInput} />
                      </View>
                    </View>
                    <Txt style={{ fontSize: 11, color: palette.gray500 }}>💡 Tip: Setting a slightly higher COD price incentivizes customers to pay online and promotes cashless ordering.</Txt>
                  </View>
                ) : (
                  <Txt style={{ fontSize: 13, color: palette.gray500 }}>Customers will see the lowest variant price first.</Txt>
                )}
              </View>

              <View style={styles.variantBox}>
                <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
                  <View style={{ flex: 1 }}>
                    <Txt weight={500} style={{ fontSize: 14, color: palette.gray900 }}>Variants</Txt>
                    <Txt style={{ fontSize: 12, color: palette.gray500 }}>Optional. Add multiple names and prices like Half, Full, Small, Large.</Txt>
                  </View>
                  <Pressable onPress={() => setVariants((p) => [...p, variantDraft()])} style={styles.addVariant}>
                    <Plus size={14} color="#ea580c" />
                    <Txt weight={600} style={{ fontSize: 12, color: "#ea580c" }}>Add variant</Txt>
                  </Pressable>
                </View>
                {variants.map((v, i) => (
                  <View key={v.localId} style={styles.variantRow}>
                    <View style={{ flex: 1.3 }}>
                      <Txt style={styles.vLabel}>Variant name</Txt>
                      <TextInput value={v.name} onChangeText={(t) => setVariants((p) => p.map((x) => (x.localId === v.localId ? { ...x, name: t } : x)))} placeholder={i === 0 ? "e.g., Half" : "e.g., Full"} placeholderTextColor={palette.gray400} style={styles.vInput} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Txt style={styles.vLabel}>Variant price</Txt>
                      <TextInput value={v.price} onChangeText={(t) => setVariants((p) => p.map((x) => (x.localId === v.localId ? { ...x, price: money(t) } : x)))} keyboardType="decimal-pad" placeholder="₹" placeholderTextColor={palette.gray400} style={styles.vInput} />
                    </View>
                    <Pressable onPress={() => setVariants((p) => p.filter((x) => x.localId !== v.localId))} hitSlop={8} style={styles.vRemove}>
                      <X size={16} color={palette.red500} />
                    </Pressable>
                  </View>
                ))}
              </View>

              <View>
                <Txt weight={500} style={styles.label}>Preparation time</Txt>
                <Pressable onPress={() => setPrepOpen(true)} style={styles.select}>
                  <Txt style={{ fontSize: 14, color: prepTime ? palette.gray900 : palette.gray400, flex: 1 }}>{prepTime || "Select preparation time"}</Txt>
                  <ChevronDown size={20} color={palette.gray500} />
                </Pressable>
              </View>

              <View style={styles.toggleRow}>
                <View style={{ flex: 1 }}>
                  <Txt weight={500} style={{ fontSize: 14, color: palette.gray900 }}>In stock</Txt>
                  <Txt style={{ fontSize: 12, color: palette.gray500 }}>Customers can order this item</Txt>
                </View>
                <Switch value={inStock} onValueChange={setInStock} trackColor={{ true: palette.green600, false: palette.gray300 }} thumbColor={palette.white} />
              </View>
              <View style={styles.toggleRow}>
                <View style={{ flex: 1 }}>
                  <Txt weight={500} style={{ fontSize: 14, color: palette.gray900 }}>Recommended</Txt>
                  <Txt style={{ fontSize: 12, color: palette.gray500 }}>Highlight this item on your menu</Txt>
                </View>
                <Switch value={recommended} onValueChange={setRecommended} trackColor={{ true: palette.green600, false: palette.gray300 }} thumbColor={palette.white} />
              </View>
            </View>
          </ScrollView>
          <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 12) }]}>
            <Pressable disabled={saving} onPress={save} style={[styles.saveBtn, saving && { opacity: 0.6 }]}>
              {saving ? <Spinner color={palette.white} /> : null}
              <Txt weight={600} style={{ fontSize: 16, color: palette.white }}>{saving ? "Saving..." : isNew ? "Add item" : "Save changes"}</Txt>
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      )}

      <BottomSheet visible={catOpen} onClose={() => setCatOpen(false)}>
        <View style={styles.sheetHead}>
          <Txt weight={700} style={{ fontSize: 17, color: palette.gray900 }}>Select category</Txt>
          <Pressable onPress={() => setCatOpen(false)} hitSlop={8}>
            <X size={20} color={palette.gray500} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 8 }}>
          {categories.length === 0 ? (
            <View style={{ alignItems: "center", paddingVertical: 20, gap: 10 }}>
              <Txt style={{ fontSize: 13, color: palette.gray500, textAlign: "center" }}>No approved categories yet. Create one and wait for admin approval.</Txt>
              <Pressable
                onPress={() => {
                  setCatOpen(false);
                  router.push("/menu-categories");
                }}
                style={[styles.saveBtn, { height: 42, paddingHorizontal: 18 }]}
              >
                <Txt weight={600} style={{ color: palette.white }}>Manage categories</Txt>
              </Pressable>
            </View>
          ) : (
            categories.map((c) => {
              const on = c.id === categoryId;
              return (
                <Pressable
                  key={c.id}
                  onPress={() => {
                    setCategoryId(c.id);
                    setCatOpen(false);
                  }}
                  style={[styles.option, on && { borderColor: palette.gray900, backgroundColor: palette.gray50 }]}
                >
                  <Txt weight={on ? 600 : 400} style={{ fontSize: 14, color: palette.gray900, flex: 1 }}>{c.name}</Txt>
                  <Txt style={{ fontSize: 11, color: palette.gray500 }}>{c.foodTypeScope}</Txt>
                  {on ? <Check size={16} color={palette.gray900} /> : null}
                </Pressable>
              );
            })
          )}
        </ScrollView>
      </BottomSheet>

      <BottomSheet visible={prepOpen} onClose={() => setPrepOpen(false)}>
        <View style={styles.sheetHead}>
          <Txt weight={700} style={{ fontSize: 17, color: palette.gray900 }}>Preparation time</Txt>
          <Pressable onPress={() => setPrepOpen(false)} hitSlop={8}>
            <X size={20} color={palette.gray500} />
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={{ padding: 16, gap: 8 }}>
          {PREP_TIMES.map((t) => (
            <Pressable
              key={t}
              onPress={() => {
                setPrepTime(t);
                setPrepOpen(false);
              }}
              style={[styles.option, prepTime === t && { borderColor: palette.gray900, backgroundColor: palette.gray50 }]}
            >
              <Txt style={{ fontSize: 14, color: palette.gray900, flex: 1 }}>{t}</Txt>
              {prepTime === t ? <Check size={16} color={palette.gray900} /> : null}
            </Pressable>
          ))}
        </ScrollView>
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  rejected: { margin: 16, marginBottom: 0, borderRadius: 16, borderWidth: 1, borderColor: "#fecaca", backgroundColor: palette.red50, paddingHorizontal: 16, paddingVertical: 12 },
  imageBox: { margin: 16, marginBottom: 0, height: 200, borderRadius: 16, backgroundColor: palette.gray100, overflow: "hidden", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: palette.gray200 },
  changeImg: { position: "absolute", right: 10, bottom: 10, flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, backgroundColor: "rgba(0,0,0,0.55)" },
  label: { fontSize: 14, color: palette.gray900, marginBottom: 8 },
  subLabel: { fontSize: 12, color: palette.gray700, marginBottom: 4 },
  select: { flexDirection: "row", alignItems: "center", height: 48, borderWidth: 1, borderColor: palette.gray300, borderRadius: 8, paddingHorizontal: 16 },
  input: { minHeight: 48, borderWidth: 1, borderColor: palette.gray300, borderRadius: 8, paddingHorizontal: 16, paddingVertical: 10, fontFamily: fonts.regular, fontSize: 14, color: palette.gray900 },
  counter: { fontSize: 12, color: palette.gray500, textAlign: "right", marginTop: 4 },
  diet: { flexDirection: "row", alignItems: "center", gap: 6, paddingHorizontal: 16, height: 40, borderRadius: 8, backgroundColor: palette.gray100 },
  priceWrap: { flexDirection: "row", alignItems: "center", height: 48, borderWidth: 1, borderColor: palette.gray300, borderRadius: 8, paddingHorizontal: 12 },
  rupee: { fontSize: 14, color: palette.gray600, marginRight: 6 },
  priceInput: { flex: 1, fontFamily: fonts.regular, fontSize: 14, color: palette.gray900, paddingVertical: 0 },
  variantBox: { borderWidth: 1, borderColor: palette.gray200, borderRadius: 12, padding: 12, gap: 10, backgroundColor: palette.gray50 },
  addVariant: { flexDirection: "row", alignItems: "center", gap: 4, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: "#fed7aa", backgroundColor: "#fff7ed" },
  variantRow: { flexDirection: "row", alignItems: "flex-end", gap: 8, padding: 10, borderRadius: 10, backgroundColor: palette.white, borderWidth: 1, borderColor: palette.gray200 },
  vLabel: { fontSize: 12, color: palette.gray600, marginBottom: 4 },
  vInput: { height: 42, borderWidth: 1, borderColor: palette.gray300, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 0, fontFamily: fonts.regular, fontSize: 14, color: palette.gray900 },
  vRemove: { width: 36, height: 42, alignItems: "center", justifyContent: "center" },
  toggleRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 4 },
  footer: { position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 16, paddingTop: 12, backgroundColor: palette.white, borderTopWidth: 1, borderTopColor: palette.gray200 },
  saveBtn: { height: 50, borderRadius: 12, backgroundColor: palette.gray900, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  sheetHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 16 },
  option: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, height: 50, borderRadius: 12, borderWidth: 1, borderColor: palette.gray200 },
});
