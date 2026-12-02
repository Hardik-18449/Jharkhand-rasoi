/**
 * Port of HubFinance.jsx getReportData + generateHTMLContent + downloadPDF: the same "Finance Report" HTML is rendered
 * to a PDF with expo-print and handed to the Android share sheet (save to Files / Drive / WhatsApp…).
 */
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";

const inr = (n) => `₹${Number(n || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const earningOf = (o) => Number(o.payout || o.restaurantEarning || 0);

export function getReportData({ financeData, pastCycles, rangeLabel }) {
  const cycle = financeData?.currentCycle || {};
  const map = new Map();
  (cycle.orders || []).forEach((o) => o.orderId && map.set(o.orderId, { ...o, cycle: "Current Cycle" }));
  (pastCycles?.orders || []).forEach((o) => o.orderId && !map.has(o.orderId) && map.set(o.orderId, { ...o, cycle: "Past Cycle" }));
  return {
    restaurantName: financeData?.restaurant?.name || "Restaurant",
    restaurantId: financeData?.restaurant?.restaurantId || "N/A",
    dateRange: rangeLabel,
    currentCycle: {
      start: cycle.start?.day || "",
      end: cycle.end?.day || "",
      month: cycle.start?.month || "",
      year: cycle.start?.year || "",
      estimatedPayout: inr(cycle.estimatedPayout),
      orders: cycle.totalOrders || 0,
      payoutDate: cycle.payoutDate ? new Date(cycle.payoutDate).toLocaleDateString("en-IN") : "-",
    },
    allOrders: [...map.values()],
  };
}

export function buildReportHtml(r) {
  const total = r.allOrders.reduce((s, o) => s + earningOf(o), 0);
  const rows = r.allOrders
    .map((o) => {
      const date = o.createdAt ? new Date(o.createdAt).toLocaleDateString("en-IN") : o.deliveredAt ? new Date(o.deliveredAt).toLocaleDateString("en-IN") : "N/A";
      const items = o.foodNames || (o.items || []).map((i) => i.name).join(", ") || "N/A";
      const qty = o.items ? o.items.map((i) => String(i.quantity || 1)).join(", ") : "N/A";
      const amount = Number(o.totalAmount || o.orderTotal || o.amount || 0);
      return `<tr><td>${esc(o.cycle || "N/A")}</td><td>${esc(o.orderId || "N/A")}</td><td>${esc(date)}</td><td>${esc(items)}</td><td>${esc(qty)}</td><td>₹${amount.toFixed(2)}</td><td>₹${earningOf(o).toFixed(2)}</td></tr>`;
    })
    .join("");
  const c = r.currentCycle;
  return `<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Finance Report - ${esc(r.dateRange)}</title>
<style>
body{font-family:'Segoe UI',Tahoma,Geneva,Verdana,sans-serif;margin:0;padding:32px;color:#333;background:#fff}
.header{text-align:center;margin-bottom:30px;border-bottom:2px solid #333;padding-bottom:20px}
.header h1{margin:0;font-size:28px;color:#000;text-transform:uppercase;letter-spacing:1px}
.header p{margin:5px 0;font-size:14px;color:#444}
.section{margin-bottom:30px}
.section-title{font-size:20px;font-weight:bold;margin-bottom:15px;color:#000;border-left:4px solid #000;padding-left:10px}
.info-row{display:flex;justify-content:space-between;padding:12px 0;border-bottom:1px dashed #ddd}
.current-cycle{background:#fcfcfc;padding:25px;border:1px solid #eee;border-radius:12px;page-break-inside:avoid}
.payout-amount{font-size:36px;font-weight:800;color:#000;margin:10px 0}
table{width:100%;border-collapse:collapse;table-layout:fixed;margin-top:20px;border:1px solid #000}
th{background:#f2f2f2;padding:10px 6px;text-align:left;border:1px solid #000;font-size:11px;text-transform:uppercase}
td{padding:8px 6px;border:1px solid #000;font-size:11px;word-wrap:break-word;vertical-align:top}
tr{page-break-inside:avoid}
.footer{margin-top:50px;padding-top:25px;border-top:1px solid #000;text-align:center;font-size:12px;color:#555}
</style></head><body>
<div class="header"><h1>Finance Report</h1><p>${esc(r.restaurantName)}</p><p>ID: ${esc(r.restaurantId)}</p><p>Range: ${esc(r.dateRange)}</p><p>Generated on: ${esc(new Date().toLocaleString("en-IN"))}</p></div>
<div class="section"><div class="section-title">Current Cycle</div><div class="current-cycle">
<p style="font-size:12px;color:#666;margin:0 0 5px 0">Est. payout (${esc(c.start)} - ${esc(c.end)} ${esc(c.month)})</p>
<div class="payout-amount">${esc(c.estimatedPayout)}</div>
<p style="font-size:14px;color:#666;margin:5px 0">${esc(c.orders)} orders</p>
<div class="info-row"><div><p style="font-size:11px;margin:5px 0">Payout for</p><p style="margin:0;font-weight:600">${esc(c.start)} - ${esc(c.end)} ${esc(c.month)}'${esc(c.year)}</p></div>
<div style="text-align:right"><p style="font-size:11px;margin:5px 0">Payout date</p><p style="margin:0;font-weight:600">${esc(c.payoutDate)}</p></div></div>
</div></div>
<div class="section"><div class="section-title">Detailed Order Wise Report</div>
${
  r.allOrders.length
    ? `<table><thead><tr><th style="width:14%">Cycle</th><th style="width:15%">Order ID</th><th style="width:12%">Date</th><th style="width:28%">Items</th><th style="width:8%">Qty</th><th style="width:11%">Amount</th><th style="width:12%">Earning</th></tr></thead>
<tbody>${rows}</tbody><tfoot><tr style="background:#e8f5e9;font-weight:bold"><td colspan="5" style="text-align:right">Total Earnings:</td><td colspan="2">₹${total.toFixed(2)}</td></tr></tfoot></table>`
    : `<div class="info-row"><span>Status:</span><span>No orders available</span></div>`
}
</div>
<div class="footer"><p>This is an auto-generated report. For detailed information, please visit the Finance section.</p>
<p>Total Orders: ${r.allOrders.length} | Total Earnings: ₹${total.toFixed(2)}</p></div>
</body></html>`;
}

/** Renders the report to a PDF and opens the share / save sheet. Returns the local file uri. */
export async function exportFinanceReport(args) {
  const html = buildReportHtml(getReportData(args));
  const { uri } = await Print.printToFileAsync({ html, base64: false });
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: "application/pdf", dialogTitle: "Finance Report", UTI: "com.adobe.pdf" });
  }
  return uri;
}
