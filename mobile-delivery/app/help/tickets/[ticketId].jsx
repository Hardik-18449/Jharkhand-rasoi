/** Port of DeliveryV2/pages/help/ViewSupportTicketV2.jsx — ticket id + status, subject, description, support response. */
import React, { useEffect, useState } from "react";
import { ScrollView, StyleSheet, View } from "react-native";
import { useLocalSearchParams } from "expo-router";
import { ShieldCheck, Mail } from "lucide-react-native";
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
      return { bg: "#fff7ed", fg: "#ea580c" };
    case "resolved":
      return { bg: "#f0fdf4", fg: "#16a34a" };
    case "closed":
      return { bg: palette.gray50, fg: palette.gray600 };
    default:
      return { bg: "#eff6ff", fg: "#2563eb" };
  }
};

export default function ViewSupportTicketScreen() {
  const { ticketId } = useLocalSearchParams();
  const [ticket, setTicket] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    deliveryAPI
      .getSupportTicketById(ticketId)
      .then((res) => res?.data?.success && setTicket(res.data.data?.ticket || res.data.data || res.data.ticket || null))
      .catch(() => toast.error("Failed to load ticket details"))
      .finally(() => setLoading(false));
  }, [ticketId]);

  const c = statusColors(ticket?.status);
  return (
    <Screen bg={palette.gray50} edges={["top", "bottom"]}>
      <PageHeader title="Ticket Info" titleStyle={{ fontSize: 20 }} />
      {loading ? (
        <Spinner full color="#f97316" />
      ) : !ticket ? (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Txt weight={700} style={{ color: palette.gray500 }}>Ticket Not Found</Txt>
        </View>
      ) : (
        <ScrollView contentContainerStyle={{ padding: 16, gap: 16, paddingBottom: 40 }}>
          <View style={[styles.card, { flexDirection: "row", alignItems: "center", justifyContent: "space-between" }]}>
            <View>
              <Txt weight={800} style={styles.label}>ID REFERENCE</Txt>
              <Txt weight={800} style={{ fontSize: 18, color: palette.gray900 }}>#{ticket.ticketId || "Pending"}</Txt>
            </View>
            <View style={[styles.status, { backgroundColor: c.bg }]}>
              <Txt weight={800} style={{ fontSize: 11, color: c.fg, textTransform: "uppercase", letterSpacing: 0.8 }}>{String(ticket.status || "").replace("_", " ")}</Txt>
            </View>
          </View>
          <View style={styles.card}>
            <Txt weight={800} style={styles.label}>SUBJECT</Txt>
            <Txt weight={800} style={{ fontSize: 16, color: palette.gray900 }}>{ticket.subject}</Txt>
            <Txt weight={800} style={[styles.label, { marginTop: 16 }]}>DETAIL DESCRIPTION</Txt>
            <Txt style={{ fontSize: 14, color: palette.gray700, lineHeight: 21 }}>{ticket.description}</Txt>
          </View>
          <View style={styles.reply}>
            <View style={styles.replyIcon}>
              <ShieldCheck size={20} color="#ea580c" />
            </View>
            <View style={{ flex: 1 }}>
              <Txt weight={800} style={[styles.label, { color: "#fdba74" }]}>SUPPORT RESPONSE</Txt>
              <Txt weight={600} style={{ fontSize: 14, color: palette.white, lineHeight: 21 }}>
                {ticket.adminResponse || "Our support team is currently reviewing your ticket. You will receive a notification once there is an update."}
              </Txt>
              {ticket.respondedAt ? <Txt style={{ fontSize: 11, color: "rgba(255,255,255,0.5)", marginTop: 8 }}>Updated {new Date(ticket.respondedAt).toLocaleString()}</Txt> : null}
            </View>
          </View>
          <View style={{ alignItems: "center", gap: 6, opacity: 0.5, paddingVertical: 8 }}>
            <Mail size={20} color={palette.gray500} />
            <Txt weight={800} style={{ fontSize: 10, color: palette.gray500, letterSpacing: 1.6 }}>JHARKHAND RASOI SUPPORT FLEET</Txt>
          </View>
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: palette.white, borderRadius: 24, padding: 18, borderWidth: 1, borderColor: palette.gray100 },
  label: { fontSize: 10, color: palette.gray400, letterSpacing: 1.6, marginBottom: 6 },
  status: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
  reply: { flexDirection: "row", gap: 14, backgroundColor: "#111827", borderRadius: 24, padding: 18 },
  replyIcon: { width: 42, height: 42, borderRadius: 14, backgroundColor: "rgba(249,115,22,0.15)", alignItems: "center", justifyContent: "center" },
});
