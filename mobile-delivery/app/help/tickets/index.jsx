/** Port of DeliveryV2/pages/help/SupportTicketsV2.jsx — raise new ticket + list of own tickets (status, category, date). */
import React, { useCallback, useState } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { Plus, MessageSquare, ChevronRight } from "lucide-react-native";
import Screen from "../../../src/components/ui/Screen";
import PageHeader from "../../../src/components/ui/PageHeader";
import Txt from "../../../src/components/ui/Txt";
import Spinner from "../../../src/components/ui/Spinner";
import { deliveryAPI } from "../../../src/api";
import { toast } from "../../../src/utils/toast";
import { palette } from "../../../src/theme";

const statusColors = (s) => {
  switch (String(s || "").toLowerCase()) {
    case "open":
      return { bg: "#fff7ed", fg: "#ea580c", bd: "#ffedd5" };
    case "in_progress":
      return { bg: "#eff6ff", fg: "#2563eb", bd: "#dbeafe" };
    case "resolved":
      return { bg: "#f0fdf4", fg: "#16a34a", bd: "#dcfce7" };
    default:
      return { bg: palette.gray50, fg: palette.gray600, bd: palette.gray100 };
  }
};

export default function SupportTicketsScreen() {
  const router = useRouter();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await deliveryAPI.getSupportTickets();
      if (res?.data?.success) setTickets(res.data.data?.tickets || []);
    } catch {
      toast.error("Failed to load tickets");
    } finally {
      setLoading(false);
    }
  }, []);
  // Reload when coming back from "Raise Ticket"
  useFocusEffect(
    useCallback(() => {
      load();
    }, [load]),
  );
  const onRefresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  return (
    <Screen bg={palette.gray50} edges={["top", "bottom"]}>
      <PageHeader title="Support Tickets" titleStyle={{ fontSize: 20 }} />
      <ScrollView contentContainerStyle={{ padding: 16, gap: 18, paddingBottom: 40 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}>
        <Pressable onPress={() => router.push("/help/tickets/create")} style={styles.create}>
          <Plus size={18} color={palette.white} />
          <Txt weight={800} style={{ color: palette.white, fontSize: 13, letterSpacing: 1.5 }}>RAISE NEW TICKET</Txt>
        </Pressable>
        {loading ? (
          <View style={{ alignItems: "center", paddingVertical: 48, gap: 10 }}>
            <Spinner color="#f97316" />
            <Txt weight={800} style={{ fontSize: 10, color: palette.gray400, letterSpacing: 1.6 }}>SYNCING TICKETS...</Txt>
          </View>
        ) : tickets.length === 0 ? (
          <View style={styles.empty}>
            <View style={styles.emptyIcon}>
              <MessageSquare size={28} color={palette.gray300} />
            </View>
            <Txt weight={800} style={{ fontSize: 16, color: palette.gray900 }}>No Active Tickets</Txt>
            <Txt style={{ fontSize: 13, color: palette.gray500, marginTop: 4 }}>Create a ticket if you need assistance</Txt>
          </View>
        ) : (
          tickets.map((t, i) => {
            const c = statusColors(t.status);
            return (
              <Pressable key={t._id || i} onPress={() => router.push(`/help/tickets/${t._id}`)} style={styles.card}>
                <View style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                      <Txt weight={800} numberOfLines={1} style={{ fontSize: 15, color: palette.gray900, flexShrink: 1 }}>{t.subject}</Txt>
                      {t.ticketId ? <Txt weight={700} style={{ fontSize: 10, color: palette.gray400 }}>#{t.ticketId}</Txt> : null}
                    </View>
                    <Txt numberOfLines={2} style={{ fontSize: 12, color: palette.gray500, marginTop: 3 }}>{t.description}</Txt>
                  </View>
                  <ChevronRight size={18} color={palette.gray300} />
                </View>
                <View style={styles.cardFoot}>
                  <View style={{ flexDirection: "row", gap: 6 }}>
                    <View style={[styles.tag, { backgroundColor: c.bg, borderColor: c.bd }]}>
                      <Txt weight={800} style={{ fontSize: 10, color: c.fg, textTransform: "uppercase", letterSpacing: 0.6 }}>{String(t.status || "").replace("_", " ")}</Txt>
                    </View>
                    {t.category ? (
                      <View style={[styles.tag, { backgroundColor: palette.gray50, borderColor: palette.gray100 }]}>
                        <Txt weight={800} style={{ fontSize: 10, color: palette.gray500, textTransform: "uppercase", letterSpacing: 0.6 }}>{t.category}</Txt>
                      </View>
                    ) : null}
                  </View>
                  <Txt weight={600} style={{ fontSize: 11, color: palette.gray400 }}>{t.createdAt ? new Date(t.createdAt).toLocaleDateString() : ""}</Txt>
                </View>
              </Pressable>
            );
          })
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  create: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8, height: 58, borderRadius: 18, backgroundColor: palette.black, elevation: 4 },
  empty: { alignItems: "center", paddingVertical: 48, backgroundColor: palette.white, borderRadius: 24, borderWidth: 1, borderColor: palette.gray100 },
  emptyIcon: { width: 64, height: 64, borderRadius: 32, backgroundColor: palette.gray50, alignItems: "center", justifyContent: "center", marginBottom: 12 },
  card: { backgroundColor: palette.white, borderRadius: 20, padding: 16, borderWidth: 1, borderColor: palette.gray100 },
  cardFoot: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 12, paddingTop: 12, borderTopWidth: 1, borderTopColor: palette.gray50 },
  tag: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8, borderWidth: 1 },
});
