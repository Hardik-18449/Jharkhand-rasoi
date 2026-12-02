/** Port of pages/restaurant/ShareFeedback.jsx — 0–10 rating scale, submits a feedback experience, thank-you dialog. */
import React, { useState } from "react";
import { Modal, Pressable, StyleSheet, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { CheckCircle2, X } from "lucide-react-native";
import Txt from "../src/components/ui/Txt";
import Spinner from "../src/components/ui/Spinner";
import { restaurantAPI } from "../src/api";
import { toast } from "../src/utils/toast";
import { palette } from "../src/theme";

const NUMBERS = Array.from({ length: 11 }, (_, i) => i);
const BARS = [
  { h: 80, c: "#a5b4fc" },
  { h: 128, c: "#f9a8d4" },
  { h: 96, c: "#d8b4fe" },
  { h: 112, c: "#86efac" },
  { h: 88, c: "#fde047" },
];

export default function ShareFeedbackScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [rating, setRating] = useState(null);
  const [thanks, setThanks] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const goBack = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)/explore"));

  const submit = async () => {
    if (rating === null) return;
    try {
      setSubmitting(true);
      const res = await restaurantAPI.submitFeedbackExperience({ rating: Math.ceil(rating / 2) || 1, module: "restaurant", comment: `User rated ${rating}/10 overall experience` });
      if (res?.data?.success) setThanks(true);
      else throw new Error(res?.data?.message || "Failed to submit");
    } catch (e) {
      toast.error(e?.response?.data?.message || e?.message || "Failed to save feedback");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: palette.white, paddingTop: insets.top, paddingBottom: insets.bottom }}>
      <View style={styles.header}>
        <Txt weight={600} style={{ fontSize: 20, color: palette.gray900 }}>Share your feedback</Txt>
        <Pressable onPress={goBack} hitSlop={10} style={styles.close}>
          <X size={20} color={palette.gray900} />
        </Pressable>
      </View>
      <View style={{ flex: 1, paddingHorizontal: 16 }}>
        <View style={{ marginTop: 24, marginBottom: 24 }}>
          <Txt style={{ fontSize: 13, color: palette.gray700, marginBottom: 2 }}>Tell us about your</Txt>
          <Txt weight={600} style={{ fontSize: 17, color: palette.gray900 }}>Overall experience with jharkhand rasoi</Txt>
        </View>
        <View style={styles.scale}>
          {NUMBERS.map((n) => {
            const active = rating === n;
            return (
              <Pressable key={n} onPress={() => setRating(n)} style={[styles.num, n > 0 && { borderLeftWidth: 1, borderLeftColor: palette.gray200 }, active && { backgroundColor: palette.black }]}>
                <Txt weight={600} style={{ fontSize: 13, color: active ? palette.white : palette.gray900 }}>{n}</Txt>
              </Pressable>
            );
          })}
        </View>
        <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 4 }}>
          <Txt style={{ fontSize: 11, color: palette.red500 }}>Very Bad</Txt>
          <Txt style={{ fontSize: 11, color: palette.green600 }}>Very Good</Txt>
        </View>
        {rating !== null ? (
          <Txt style={{ fontSize: 12, color: palette.gray600, marginTop: 8 }}>
            You rated your experience <Txt weight={600} style={{ fontSize: 12, color: palette.gray900 }}>{rating}/10</Txt>.
          </Txt>
        ) : null}
        <View style={styles.illustration}>
          {BARS.map((b, i) => (
            <View key={i} style={{ width: 40, height: b.h, borderRadius: 20, backgroundColor: b.c }} />
          ))}
        </View>
      </View>
      <View style={{ paddingHorizontal: 16, paddingBottom: 20, paddingTop: 8 }}>
        <Pressable disabled={rating === null || submitting} onPress={submit} style={[styles.cta, { backgroundColor: rating === null ? palette.gray200 : palette.black }]}>
          {submitting ? <Spinner color={palette.white} /> : <Txt weight={600} style={{ fontSize: 15, color: rating === null ? palette.gray500 : palette.white }}>Continue</Txt>}
        </Pressable>
      </View>

      <Modal visible={thanks} transparent animationType="fade" onRequestClose={() => { setThanks(false); goBack(); }}>
        <View style={styles.backdrop}>
          <View style={styles.dialog}>
            <View style={styles.okIcon}>
              <CheckCircle2 size={28} color={palette.green600} />
            </View>
            <Txt weight={600} style={{ fontSize: 15, color: palette.gray900, marginBottom: 4 }}>Thanks for your feedback</Txt>
            <Txt style={{ fontSize: 12, color: palette.gray600, textAlign: "center", marginBottom: 16 }}>It helps us improve your experience with jharkhand rasoi.</Txt>
            <Pressable onPress={() => { setThanks(false); goBack(); }} style={[styles.cta, { backgroundColor: palette.black, alignSelf: "stretch", height: 44 }]}>
              <Txt weight={600} style={{ color: palette.white }}>Done</Txt>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 16, paddingTop: 16, paddingBottom: 12 },
  close: { padding: 6, borderRadius: 20 },
  scale: { flexDirection: "row", borderWidth: 1, borderColor: palette.gray300, borderRadius: 12, overflow: "hidden" },
  num: { flex: 1, height: 44, alignItems: "center", justifyContent: "center", backgroundColor: palette.white },
  illustration: { marginTop: 40, alignSelf: "center", width: "100%", maxWidth: 320, height: 192, borderRadius: 24, backgroundColor: "#fce7f3", flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", paddingHorizontal: 24, paddingBottom: 24 },
  cta: { height: 50, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  backdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.5)", alignItems: "center", justifyContent: "center", padding: 24 },
  dialog: { width: "100%", maxWidth: 340, backgroundColor: palette.white, borderRadius: 20, padding: 20, alignItems: "center" },
  okIcon: { width: 48, height: 48, borderRadius: 24, backgroundColor: "#dcfce7", alignItems: "center", justifyContent: "center", marginBottom: 12 },
});
