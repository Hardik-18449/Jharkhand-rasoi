/** Port of pages/restaurant/OutletTimings.jsx — per-day open toggle + opening/closing time, auto-saved (debounced 600 ms). */
import React, { useEffect, useRef, useState } from "react";
import { Platform, Pressable, ScrollView, StyleSheet, Switch, View } from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import { ChevronDown, ChevronUp, Clock, CheckCircle2, Store } from "lucide-react-native";
import Screen from "../src/components/ui/Screen";
import PageHeader from "../src/components/ui/PageHeader";
import Txt from "../src/components/ui/Txt";
import Spinner from "../src/components/ui/Spinner";
import { restaurantAPI } from "../src/api";
import { dispatchAppEvent } from "../src/utils/events";
import { palette, rt } from "../src/theme";

const DAY_NAMES = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const getDefaultDays = () => Object.fromEntries(DAY_NAMES.map((d) => [d, { isOpen: true, openingTime: "09:00", closingTime: "22:00" }]));

const formatTime12Hour = (time24) => {
  if (!time24) return "09:00 AM";
  const [h, m] = time24.split(":").map(Number);
  return `${h % 12 || 12}:${String(m || 0).padStart(2, "0")} ${h >= 12 ? "PM" : "AM"}`;
};
const toDate = (t) => {
  const d = new Date();
  const [h, m] = String(t || "09:00").split(":").map(Number);
  d.setHours(Number.isFinite(h) ? h : 9, Number.isFinite(m) ? m : 0, 0, 0);
  return d;
};
const fromDate = (d) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;

export default function OutletTimingsScreen() {
  const [expandedDay, setExpandedDay] = useState("Monday");
  const [days, setDays] = useState(getDefaultDays);
  const [loading, setLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedTime, setLastSavedTime] = useState(null);
  const [picker, setPicker] = useState(null); // { day, type }
  const changed = useRef(false);
  const timer = useRef(null);

  useEffect(() => {
    let mounted = true;
    restaurantAPI
      .getOutletTimings()
      .then((res) => {
        const t = res?.data?.data?.outletTimings || res?.data?.outletTimings;
        if (mounted && t && typeof t === "object") setDays({ ...getDefaultDays(), ...t });
      })
      .catch(() => {})
      .finally(() => mounted && setLoading(false));
    return () => {
      mounted = false;
    };
  }, []);

  useEffect(() => {
    if (loading || !changed.current) return undefined;
    setIsSaving(true);
    clearTimeout(timer.current);
    timer.current = setTimeout(async () => {
      try {
        await restaurantAPI.saveOutletTimings(days);
        dispatchAppEvent("outletTimingsUpdated");
        setLastSavedTime(new Date());
      } catch {
      } finally {
        setIsSaving(false);
      }
    }, 600);
    return () => clearTimeout(timer.current);
  }, [days, loading]);

  const toggleDayOpen = (day) => {
    changed.current = true;
    setDays((prev) => {
      const cur = prev[day] || { isOpen: true, openingTime: "09:00", closingTime: "22:00" };
      const open = !cur.isOpen;
      return { ...prev, [day]: { ...cur, isOpen: open, openingTime: open ? cur.openingTime || "09:00" : "", closingTime: open ? cur.closingTime || "22:00" : "" } };
    });
  };
  const setTime = (day, type, date) => {
    changed.current = true;
    setDays((prev) => ({ ...prev, [day]: { ...(prev[day] || {}), [type]: fromDate(date) } }));
  };

  const openCount = DAY_NAMES.filter((d) => days[d]?.isOpen).length;
  const status = isSaving ? (
    <View style={[styles.pill, { backgroundColor: "#fffbeb", borderColor: "#fde68a" }]}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: "#f59e0b" }} />
      <Txt weight={600} style={{ fontSize: 11, color: "#b45309" }}>Saving...</Txt>
    </View>
  ) : lastSavedTime ? (
    <View style={[styles.pill, { backgroundColor: "#ecfdf5", borderColor: "#a7f3d0" }]}>
      <CheckCircle2 size={13} color="#059669" />
      <Txt weight={600} style={{ fontSize: 11, color: "#047857" }}>Saved</Txt>
    </View>
  ) : (
    <View style={[styles.pill, { backgroundColor: palette.gray100, borderColor: palette.gray100 }]}>
      <Txt weight={500} style={{ fontSize: 11, color: palette.gray500 }}>Auto-sync active</Txt>
    </View>
  );

  return (
    <Screen bg={palette.gray50} edges={["top", "bottom"]}>
      <PageHeader title="Outlet Timings" right={status} />
      {loading ? (
        <Spinner full label="Loading outlet timings..." color={rt.primary} />
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 48 }}>
          <View style={styles.card}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <View style={styles.storeIcon}>
                <Store size={22} color={rt.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt weight={700} style={{ fontSize: 15, color: palette.gray900 }}>Outlet Operating Hours</Txt>
                <Txt style={{ fontSize: 12, color: palette.gray500, marginTop: 2 }}>Customers can only place orders during your active open hours</Txt>
              </View>
            </View>
            <View style={[styles.badge, { alignSelf: "flex-start", marginTop: 12 }]}>
              <Txt weight={700} style={{ fontSize: 11, color: "#047857" }}>{openCount} / 7 Days Open</Txt>
            </View>
          </View>

          {DAY_NAMES.map((day) => {
            const d = days[day] || { isOpen: true, openingTime: "09:00", closingTime: "22:00" };
            const expanded = expandedDay === day;
            return (
              <View key={day} style={[styles.dayCard, expanded && { borderColor: palette.gray300 }]}>
                <Pressable onPress={() => setExpandedDay(expanded ? null : day)} style={[styles.dayHead, expanded && { backgroundColor: palette.gray50 }]}>
                  {expanded ? <ChevronUp size={20} color={palette.gray700} /> : <ChevronDown size={20} color={palette.gray400} />}
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Txt weight={700} numberOfLines={1} style={{ fontSize: 15, color: palette.gray900 }}>{day}</Txt>
                    <Txt numberOfLines={1} style={{ fontSize: 12, color: palette.gray500, marginTop: 1 }}>
                      {d.isOpen ? `${formatTime12Hour(d.openingTime)} – ${formatTime12Hour(d.closingTime)}` : "Closed all day"}
                    </Txt>
                  </View>
                  <View style={[styles.statusTag, d.isOpen ? { backgroundColor: "#ecfdf5", borderColor: "#a7f3d0" } : { backgroundColor: palette.gray100, borderColor: palette.gray200 }]}>
                    <Txt weight={700} style={{ fontSize: 10, letterSpacing: 0.6, color: d.isOpen ? "#047857" : palette.gray500 }}>{d.isOpen ? "OPEN" : "CLOSED"}</Txt>
                  </View>
                  <Switch value={!!d.isOpen} onValueChange={() => toggleDayOpen(day)} trackColor={{ true: "#059669", false: palette.gray300 }} thumbColor={palette.white} />
                </Pressable>
                {expanded ? (
                  <View style={styles.dayBody}>
                    {d.isOpen ? (
                      ["openingTime", "closingTime"].map((type) => (
                        <View key={type} style={styles.timeBox}>
                          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                            <Clock size={15} color={type === "openingTime" ? "#059669" : palette.red500} />
                            <Txt weight={700} style={{ fontSize: 11, letterSpacing: 0.6, color: palette.gray700 }}>{type === "openingTime" ? "OPENING TIME" : "CLOSING TIME"}</Txt>
                          </View>
                          <Pressable onPress={() => setPicker({ day, type })} style={styles.timeBtn}>
                            <Txt weight={700} style={{ fontSize: 15, color: palette.gray900 }}>{formatTime12Hour(d[type])}</Txt>
                            <ChevronDown size={16} color={palette.gray400} />
                          </Pressable>
                        </View>
                      ))
                    ) : (
                      <View style={{ alignItems: "center", paddingVertical: 12 }}>
                        <Txt weight={600} style={{ fontSize: 13, color: palette.gray500 }}>Outlet is closed on {day}</Txt>
                        <Txt style={{ fontSize: 12, color: palette.gray400, marginTop: 2 }}>Turn the switch on to set timings</Txt>
                      </View>
                    )}
                  </View>
                ) : null}
              </View>
            );
          })}
        </ScrollView>
      )}
      {picker ? (
        <DateTimePicker
          value={toDate(days[picker.day]?.[picker.type])}
          mode="time"
          is24Hour={false}
          display={Platform.OS === "ios" ? "spinner" : "default"}
          onChange={(e, date) => {
            const p = picker;
            setPicker(null);
            if (e?.type === "set" && date) setTime(p.day, p.type, date);
          }}
        />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  pill: { flexDirection: "row", alignItems: "center", gap: 5, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
  card: { backgroundColor: palette.white, borderRadius: 16, borderWidth: 1, borderColor: palette.gray200, padding: 16 },
  storeIcon: { width: 46, height: 46, borderRadius: 16, backgroundColor: rt.primarySoft, alignItems: "center", justifyContent: "center" },
  badge: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 999, backgroundColor: "#ecfdf5", borderWidth: 1, borderColor: "#a7f3d0" },
  dayCard: { backgroundColor: palette.white, borderRadius: 16, borderWidth: 1, borderColor: palette.gray200, overflow: "hidden" },
  dayHead: { flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, paddingVertical: 12 },
  statusTag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, borderWidth: 1 },
  dayBody: { borderTopWidth: 1, borderTopColor: palette.gray100, padding: 14, gap: 12 },
  timeBox: { backgroundColor: palette.gray50, borderRadius: 12, borderWidth: 1, borderColor: palette.gray200, padding: 12, gap: 8 },
  timeBtn: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", backgroundColor: palette.white, borderRadius: 10, borderWidth: 1, borderColor: palette.gray200, paddingHorizontal: 12, height: 44 },
});
