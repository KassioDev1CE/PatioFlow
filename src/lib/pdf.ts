import { jsPDF } from "jspdf";
import QRCode from "qrcode";

// Paleta alinhada ao design system (Midnight Indigo)
const C = {
  primary: [79, 70, 229] as [number, number, number],   // indigo-600
  primaryDark: [55, 48, 163] as [number, number, number],
  ink: [17, 24, 39] as [number, number, number],
  sub: [107, 114, 128] as [number, number, number],
  border: [229, 231, 235] as [number, number, number],
  bg: [249, 250, 251] as [number, number, number],
  ok: [16, 185, 129] as [number, number, number],
  warn: [234, 179, 8] as [number, number, number],
  danger: [239, 68, 68] as [number, number, number],
};

function statusColor(s?: string): [number, number, number] {
  const v = (s ?? "").toLowerCase();
  if (v.includes("final") || v.includes("aprov") || v.includes("pago")) return C.ok;
  if (v.includes("aguard") || v.includes("prazo") || v.includes("pend")) return C.warn;
  if (v.includes("recus") || v.includes("atras")) return C.danger;
  return C.primary;
}

// URL curta padrão do PatioFlow — usada em QR e no PDF
export function buildTrackUrl(placa?: string) {
  if (!placa) return "";
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/r/${encodeURIComponent(String(placa).toUpperCase().replace(/[^A-Z0-9]/g, ""))}`;
}

export async function exportOsPdf(params: {
  os: any; itens: any[]; fotos: any[]; financeiro: any | null; oficina?: string;
}) {
  const { os, itens, fotos, financeiro, oficina } = params;
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 40;

  const brl = (n: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(n ?? 0));
  const trackUrl = buildTrackUrl(os.veiculos?.placa);

  // ======= Cabeçalho colorido =======
  doc.setFillColor(...C.primary);
  doc.rect(0, 0, W, 110, "F");
  doc.setFillColor(...C.primaryDark);
  doc.rect(0, 100, W, 10, "F");

  // Logo mark
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(M, 28, 36, 36, 6, 6, "F");
  doc.setTextColor(...C.primary);
  doc.setFont("helvetica", "bold"); doc.setFontSize(20);
  doc.text("PF", M + 18, 52, { align: "center" });

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold"); doc.setFontSize(9);
  doc.text("PATIOFLOW", M + 46, 40);
  doc.setFont("helvetica", "bold"); doc.setFontSize(20);
  doc.text("Ordem de Serviço", M + 46, 60);
  doc.setFont("helvetica", "normal"); doc.setFontSize(10);
  doc.text(oficina ?? "Oficina", M + 46, 76);

  // Badge de status
  const sc = statusColor(os.status);
  doc.setFillColor(...sc);
  const statusText = String(os.status ?? "—");
  const tw = doc.getTextWidth(statusText) + 20;
  const badgeX = W - M - 100 - tw - 8;
  doc.roundedRect(badgeX, 30, tw, 20, 10, 10, "F");
  doc.setFont("helvetica", "bold"); doc.setFontSize(10);
  doc.text(statusText, badgeX + tw / 2, 44, { align: "center" });
  doc.setFont("helvetica", "normal"); doc.setFontSize(9);
  doc.text(`OS #${String(os.id).slice(0, 8).toUpperCase()}  ·  v${os.versao ?? 1}`, W - M, 66, { align: "right" });
  doc.text(`Aberta em ${new Date(os.created_at).toLocaleString("pt-BR")}`, W - M, 80, { align: "right" });

  // QR code branco no canto (padrão do sistema: /r/PLACA)
  try {
    if (trackUrl) {
      const qr = await QRCode.toDataURL(trackUrl, { margin: 1, width: 260, color: { dark: "#111827", light: "#FFFFFF" } });
      doc.setFillColor(255, 255, 255);
      doc.roundedRect(W - M - 74, 130, 74, 84, 6, 6, "F");
      doc.addImage(qr, "PNG", W - M - 68, 136, 62, 62);
      doc.setTextColor(...C.sub); doc.setFontSize(7);
      doc.text("Acompanhe online", W - M - 37, 208, { align: "center" });
    }
  } catch {}

  let y = 140;
  doc.setTextColor(...C.ink);

  // ======= Cartão veículo/cliente =======
  const v = os.veiculos;
  card(doc, M, y, W - M * 2 - 90, 70, "Veículo & Cliente");
  doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(...C.ink);
  kv(doc, M + 12, y + 30, "Placa", v?.placa ?? "—");
  kv(doc, M + 130, y + 30, "Modelo", v?.modelo ?? "—");
  kv(doc, M + 260, y + 30, "Ano", String(v?.ano ?? "—"));
  kv(doc, M + 12, y + 52, "Cliente", v?.clientes?.nome ?? "—");
  kv(doc, M + 260, y + 52, "WhatsApp", v?.clientes?.whatsapp ?? "—");
  y += 90;

  // ======= Vistoria =======
  if (os.sintomas || os.avarias_texto) {
    const text: string[] = [];
    if (os.sintomas) text.push(`Sintomas: ${os.sintomas}`);
    if (os.avarias_texto) text.push(`Avarias: ${os.avarias_texto}`);
    const wrapped = doc.splitTextToSize(text.join("\n"), W - M * 2 - 24);
    const h = 30 + wrapped.length * 12;
    card(doc, M, y, W - M * 2, h, "Vistoria");
    doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(...C.ink);
    doc.text(wrapped, M + 12, y + 32);
    y += h + 12;
  }

  // ======= Itens do orçamento =======
  if (y > H - 200) { doc.addPage(); y = M; }
  sectionTitle(doc, M, y, "Itens do orçamento"); y += 20;

  // Cabeçalho da tabela
  doc.setFillColor(...C.bg);
  doc.rect(M, y, W - M * 2, 22, "F");
  doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...C.sub);
  doc.text("ITEM", M + 10, y + 14);
  doc.text("QTD", W - M - 180, y + 14, { align: "right" });
  doc.text("STATUS", W - M - 110, y + 14, { align: "right" });
  doc.text("VALOR", W - M - 10, y + 14, { align: "right" });
  y += 22;

  let total = 0, totalAprov = 0;
  doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(...C.ink);
  for (const i of itens) {
    if (y > H - 90) { doc.addPage(); y = M; }
    const val = Number(i.valor);
    total += val;
    if (i.status_item === "Aprovado") totalAprov += val;
    doc.setDrawColor(...C.border); doc.line(M, y, W - M, y);
    doc.text(String(i.nome_item ?? "—"), M + 10, y + 15, { maxWidth: W - M - 220 });
    doc.text(String(i.quantidade ?? 1), W - M - 180, y + 15, { align: "right" });
    const isc = statusColor(i.status_item);
    doc.setTextColor(...isc);
    doc.text(String(i.status_item ?? "—"), W - M - 110, y + 15, { align: "right" });
    doc.setTextColor(...C.ink);
    doc.text(brl(val), W - M - 10, y + 15, { align: "right" });
    y += 22;
  }

  // Totais
  y += 4;
  doc.setFillColor(...C.bg);
  doc.roundedRect(W - M - 240, y, 240, 46, 6, 6, "F");
  doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...C.sub);
  doc.text("Total orçado", W - M - 230, y + 16);
  doc.text(brl(total), W - M - 10, y + 16, { align: "right" });
  doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...C.primary);
  doc.text("Total aprovado", W - M - 230, y + 36);
  doc.text(brl(totalAprov), W - M - 10, y + 36, { align: "right" });
  doc.setTextColor(...C.ink);
  y += 60;

  // ======= Financeiro =======
  if (financeiro) {
    if (y > H - 100) { doc.addPage(); y = M; }
    card(doc, M, y, W - M * 2, 60, "Financeiro");
    doc.setFont("helvetica", "normal"); doc.setFontSize(10); doc.setTextColor(...C.ink);
    kv(doc, M + 12, y + 32, "Pagamento", String(financeiro.status_pagamento ?? "—"));
    kv(doc, M + 200, y + 32, "Prazo", String(financeiro.solicitacao_prazo ?? "—"));
    if (financeiro.data_vencimento) kv(doc, M + 360, y + 32, "Vencimento", String(financeiro.data_vencimento));
    y += 74;
  }

  // ======= Assinatura =======
  if (os.assinatura_url) {
    if (y > H - 140) { doc.addPage(); y = M; }
    card(doc, M, y, W - M * 2, 120, "Assinatura do cliente");
    try { doc.addImage(os.assinatura_url, "PNG", M + 12, y + 28, 220, 80); } catch {}
    doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...C.sub);
    if (os.assinatura_em) doc.text(`Assinado em ${new Date(os.assinatura_em).toLocaleString("pt-BR")}`, M + 12, y + 116);
    doc.setTextColor(...C.ink);
    y += 134;
  }

  // ======= Evidências =======
  if (fotos.length) {
    doc.addPage(); y = M;
    sectionTitle(doc, M, y, "Evidências da vistoria"); y += 24;
    const cw = (W - M * 2 - 20) / 2;
    let x = M;
    for (let idx = 0; idx < fotos.length; idx++) {
      const f = fotos[idx];
      const ch = cw * 0.72;
      try {
        doc.setDrawColor(...C.border); doc.roundedRect(x - 2, y - 2, cw + 4, ch + 26, 6, 6);
        doc.addImage(f.url, "JPEG", x, y, cw, ch);
      } catch {}
      doc.setFontSize(9); doc.setTextColor(...C.sub);
      doc.text(String(f.lado ?? ""), x, y + ch + 14);
      if (idx % 2 === 0) { x = M + cw + 20; }
      else { x = M; y += ch + 40; if (y > H - 140) { doc.addPage(); y = M; } }
    }
    doc.setTextColor(...C.ink);
  }

  // ======= Peças trocadas =======
  const pecasFotos = itens.filter((i) => i.foto_antiga_url || i.foto_nova_url);
  if (pecasFotos.length) {
    doc.addPage(); y = M;
    sectionTitle(doc, M, y, "Peças trocadas — antes / depois"); y += 24;
    for (const i of pecasFotos) {
      const cw = (W - M * 2 - 20) / 2;
      const ch = cw * 0.72;
      if (y > H - (ch + 60)) { doc.addPage(); y = M; }
      doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...C.ink);
      doc.text(String(i.nome_item), M, y); y += 14;
      try {
        if (i.foto_antiga_url) doc.addImage(i.foto_antiga_url, "JPEG", M, y, cw, ch);
        if (i.foto_nova_url) doc.addImage(i.foto_nova_url, "JPEG", M + cw + 20, y, cw, ch);
      } catch {}
      doc.setFont("helvetica", "normal"); doc.setFontSize(9); doc.setTextColor(...C.sub);
      doc.text("Antes", M, y + ch + 12);
      doc.text("Depois", M + cw + 20, y + ch + 12);
      y += ch + 30;
    }
    doc.setTextColor(...C.ink);
  }

  // ======= Rodapé em todas as páginas =======
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...C.border);
    doc.line(M, H - 30, W - M, H - 30);
    doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...C.sub);
    doc.text(`PatioFlow · ${oficina ?? ""}`, M, H - 16);
    if (trackUrl) doc.text(trackUrl, W / 2, H - 16, { align: "center" });
    doc.text(`Página ${p} / ${pages}`, W - M, H - 16, { align: "right" });
  }

  doc.save(`OS-${String(os.id).slice(0, 8).toUpperCase()}.pdf`);
}

// ==================== Helpers ====================
function card(doc: jsPDF, x: number, y: number, w: number, h: number, title: string) {
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...C.border);
  doc.roundedRect(x, y, w, h, 8, 8, "FD");
  doc.setFont("helvetica", "bold"); doc.setFontSize(9); doc.setTextColor(...C.primary);
  doc.text(title.toUpperCase(), x + 12, y + 16);
}
function sectionTitle(doc: jsPDF, x: number, y: number, title: string) {
  doc.setFont("helvetica", "bold"); doc.setFontSize(13); doc.setTextColor(...C.ink);
  doc.text(title, x, y);
  doc.setDrawColor(...C.primary);
  doc.setLineWidth(2);
  doc.line(x, y + 4, x + 40, y + 4);
  doc.setLineWidth(0.5);
}
function kv(doc: jsPDF, x: number, y: number, k: string, v: string) {
  doc.setFont("helvetica", "normal"); doc.setFontSize(8); doc.setTextColor(...C.sub);
  doc.text(k.toUpperCase(), x, y - 10);
  doc.setFont("helvetica", "bold"); doc.setFontSize(10); doc.setTextColor(...C.ink);
  doc.text(String(v), x, y + 2);
}
