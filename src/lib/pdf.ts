import { jsPDF } from "jspdf";
import QRCode from "qrcode";

// Paleta executiva alinhada ao PatioFlow (Carbon Graphite + Precision Cobalt)
const C = {
  headerBg: [17, 22, 34] as [number, number, number],     // #111622
  headerBorder: [42, 52, 71] as [number, number, number], // #2A3447
  primary: [37, 99, 235] as [number, number, number],     // #2563EB
  primarySoft: [239, 246, 255] as [number, number, number],
  amber: [245, 158, 11] as [number, number, number],      // #F59E0B
  ink: [15, 23, 42] as [number, number, number],          // #0F172A
  sub: [100, 116, 139] as [number, number, number],       // #64748B
  border: [226, 232, 240] as [number, number, number],    // #E2E8F0
  bg: [248, 250, 252] as [number, number, number],        // #F8FAFC
  zebra: [241, 245, 249] as [number, number, number],     // #F1F5F9
  ok: [16, 185, 129] as [number, number, number],
  warn: [217, 119, 6] as [number, number, number],
  danger: [220, 38, 38] as [number, number, number],
};

function statusColor(s?: string): [number, number, number] {
  const v = (s ?? "").toLowerCase();
  if (v.includes("final") || v.includes("aprov") || v.includes("pago") || v.includes("pronto")) return C.ok;
  if (v.includes("aguard") || v.includes("prazo") || v.includes("pend") || v.includes("exec")) return C.warn;
  if (v.includes("recus") || v.includes("atras")) return C.danger;
  return C.primary;
}

// URL curta padrão do PatioFlow — usada em QR e no PDF
export function buildTrackUrl(placa?: string) {
  if (!placa) return "";
  const origin = typeof window !== "undefined" ? window.location.origin : "";
  return `${origin}/r/${encodeURIComponent(String(placa).toUpperCase().replace(/[^A-Z0-9]/g, ""))}`;
}

export interface PdfOficinaInfo {
  nome?: string | null;
  cidade?: string | null;
  whatsapp?: string | null;
}

export async function exportOsPdf(params: {
  os: any;
  itens: any[];
  fotos: any[];
  financeiro: any | null;
  oficina?: string;
  oficinaInfo?: PdfOficinaInfo | null;
  mecanico?: string | null;
}) {
  const { os, itens, fotos, financeiro, oficina, oficinaInfo, mecanico } = params;
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 36;

  const brl = (n: number) =>
    new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(n ?? 0));
  const trackUrl = buildTrackUrl(os.veiculos?.placa);
  const nomeOficina = oficinaInfo?.nome?.trim() || oficina?.trim() || "Oficina Mecânica";
  const subOficina = [oficinaInfo?.cidade, oficinaInfo?.whatsapp].filter(Boolean).join(" · ");

  // ======= Cabeçalho Carbon Graphite + Precision Cobalt =======
  doc.setFillColor(...C.headerBg);
  doc.rect(0, 0, W, 94, "F");
  doc.setFillColor(...C.primary);
  doc.rect(0, 91, W, 3, "F");

  // Logo vetorial PatioFlow desenhada em primitivas
  drawLogoMark(doc, M, 24, 40);

  doc.setTextColor(148, 163, 184);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text("PATIOFLOW · ORDEM DE SERVIÇO", M + 52, 34);

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(17);
  doc.text(nomeOficina, M + 52, 53, { maxWidth: 270 });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(subOficina || "Gestão automotiva e controle de pátio", M + 52, 69);

  // Status pill + número OS no canto direito
  const sc = statusColor(os.status);
  const statusText = String(os.status ?? "—").toUpperCase();
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  const pillW = doc.getTextWidth(statusText) + 18;
  const pillX = W - M - pillW;
  doc.setFillColor(...sc);
  doc.roundedRect(pillX, 24, pillW, 18, 9, 9, "F");
  doc.setTextColor(255, 255, 255);
  doc.text(statusText, pillX + pillW / 2, 36, { align: "center" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text(`OS #${String(os.id).slice(0, 8).toUpperCase()}  ·  v${os.versao ?? 1}`, W - M, 57, { align: "right" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184);
  doc.text(`Aberta em ${new Date(os.created_at).toLocaleString("pt-BR")}`, W - M, 71, { align: "right" });

  let y = 112;

  // ======= Bloco Veículo & Cliente + QR Code =======
  const v = os.veiculos;
  const qrBoxW = trackUrl ? 92 : 0;
  const infoW = W - M * 2 - (qrBoxW ? qrBoxW + 12 : 0);
  const infoH = 104;

  // Card principal
  card(doc, M, y, infoW, infoH, "Veículo & Cliente");

  // Mini Placa Mercosul dentro do card (sem sobrepor título!)
  drawMercosulPlate(doc, M + 14, y + 32, String(v?.placa ?? "SEM PLACA"));

  // Demais dados da linha 1 (ao lado da placa)
  kv(doc, M + 122, y + 48, "Modelo", v?.modelo ?? "—", 150);
  kv(doc, M + 278, y + 48, "Ano", v?.ano ? String(v.ano) : "—", 55);
  if (v?.quilometragem) {
    kv(doc, M + 338, y + 48, "KM", `${Number(v.quilometragem).toLocaleString("pt-BR")}`, 70);
  }

  // Linha 2 (Cliente, WhatsApp, Mecânico)
  kv(doc, M + 14, y + 86, "Cliente", v?.clientes?.nome ?? "—", 160);
  kv(doc, M + 182, y + 86, "WhatsApp", v?.clientes?.whatsapp ?? "—", 110);
  kv(doc, M + 298, y + 86, "Mecânico", mecanico ?? "Não atribuído", 120);

  // Card QR Code à direita
  if (trackUrl) {
    try {
      const qr = await QRCode.toDataURL(trackUrl, {
        margin: 1,
        width: 260,
        color: { dark: "#0F172A", light: "#FFFFFF" },
      });
      const qx = W - M - qrBoxW;
      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(...C.border);
      doc.roundedRect(qx, y, qrBoxW, infoH, 6, 6, "FD");
      doc.addImage(qr, "PNG", qx + 13, y + 10, 66, 66);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(...C.primary);
      doc.text("Acompanhe online", qx + qrBoxW / 2, y + 88, { align: "center" });
      doc.setFont("helvetica", "normal");
      doc.setFontSize(6.5);
      doc.setTextColor(...C.sub);
      doc.text("Escaneie o QR Code", qx + qrBoxW / 2, y + 97, { align: "center" });
    } catch {}
  }

  y += infoH + 14;

  // ======= Vistoria (Sintomas e Avarias) =======
  if (os.sintomas || os.avarias_texto) {
    const blocks: string[] = [];
    if (os.sintomas) blocks.push(`Sintomas relatados: ${os.sintomas}`);
    if (os.avarias_texto) blocks.push(`Avarias identificadas: ${os.avarias_texto}`);
    const wrapped = doc.splitTextToSize(blocks.join("\n"), W - M * 2 - 28);
    const h = 38 + wrapped.length * 13;
    if (y + h > H - 60) {
      doc.addPage();
      y = M;
    }
    card(doc, M, y, W - M * 2, h, "Vistoria & Diagnóstico Inicial");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(...C.ink);
    doc.text(wrapped, M + 14, y + 38);
    y += h + 14;
  }

  // ======= Itens do Orçamento =======
  if (y > H - 170) {
    doc.addPage();
    y = M;
  }
  sectionTitle(doc, M, y, "Itens do orçamento");
  y += 18;

  // Cabeçalho da tabela
  doc.setFillColor(...C.zebra);
  doc.setDrawColor(...C.border);
  doc.roundedRect(M, y, W - M * 2, 24, 4, 4, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...C.sub);
  doc.text("DESCRIÇÃO DO ITEM / SERVIÇO", M + 12, y + 15);
  doc.text("QTD", W - M - 185, y + 15, { align: "right" });
  doc.text("STATUS", W - M - 110, y + 15, { align: "center" });
  doc.text("VALOR", W - M - 12, y + 15, { align: "right" });
  y += 24;

  let total = 0;
  let totalAprov = 0;
  let qtdAprov = 0;

  if (itens.length === 0) {
    doc.setFillColor(255, 255, 255);
    doc.setDrawColor(...C.border);
    doc.rect(M, y, W - M * 2, 28, "FD");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(...C.sub);
    doc.text("Nenhum item lançado no orçamento.", M + 12, y + 17);
    y += 28;
  } else {
    for (let idx = 0; idx < itens.length; idx++) {
      const i = itens[idx];
      if (y > H - 90) {
        doc.addPage();
        y = M;
      }
      const val = Number(i.valor ?? 0);
      total += val;
      if (i.status_item === "Aprovado") {
        totalAprov += val;
        qtdAprov++;
      }

      if (idx % 2 === 1) {
        doc.setFillColor(...C.bg);
        doc.rect(M, y, W - M * 2, 24, "F");
      }
      doc.setDrawColor(...C.border);
      doc.line(M, y + 24, W - M, y + 24);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9.5);
      doc.setTextColor(...C.ink);
      doc.text(String(i.nome_item ?? "—"), M + 12, y + 15, { maxWidth: W - M * 2 - 220 });
      doc.text(String(i.quantidade ?? 1), W - M - 185, y + 15, { align: "right" });

      // Pill de status do item
      const isc = statusColor(i.status_item);
      const stLabel = String(i.status_item ?? "—");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(...isc);
      doc.text(stLabel, W - M - 110, y + 15, { align: "center" });

      doc.setFont("helvetica", "bold");
      doc.setFontSize(9.5);
      doc.setTextColor(...C.ink);
      doc.text(brl(val), W - M - 12, y + 15, { align: "right" });
      y += 24;
    }
  }

  // Resumo Financeiro do Orçamento
  y += 10;
  if (y > H - 100) {
    doc.addPage();
    y = M;
  }
  const sumW = 260;
  const sumX = W - M - sumW;
  doc.setFillColor(...C.primarySoft);
  doc.setDrawColor(...C.primary);
  doc.roundedRect(sumX, y, sumW, 56, 6, 6, "FD");

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...C.sub);
  doc.text(`Total orçado (${itens.length} ${itens.length === 1 ? "item" : "itens"})`, sumX + 12, y + 17);
  doc.text(brl(total), W - M - 12, y + 17, { align: "right" });

  doc.setDrawColor(191, 219, 254);
  doc.line(sumX + 12, y + 25, W - M - 12, y + 25);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...C.primary);
  doc.text(`Total aprovado (${qtdAprov})`, sumX + 12, y + 43);
  doc.text(brl(totalAprov), W - M - 12, y + 43, { align: "right" });

  // Financeiro (à esquerda do resumo se couber, ou abaixo)
  if (financeiro) {
    const finW = W - M * 2 - sumW - 12;
    card(doc, M, y, finW, 56, "Financeiro");
    kv(doc, M + 12, y + 43, "Pagamento", String(financeiro.status_pagamento ?? "—"), 85);
    kv(doc, M + 102, y + 43, "Prazo", String(financeiro.solicitacao_prazo ?? "—"), 90);
    if (financeiro.data_vencimento) {
      kv(doc, M + 196, y + 43, "Vencimento", String(financeiro.data_vencimento), 65);
    }
  }

  y += 72;

  // ======= Assinatura =======
  if (y > H - 125) {
    doc.addPage();
    y = M;
  }
  if (os.assinatura_url) {
    card(doc, M, y, W - M * 2, 108, "Assinatura Digital do Cliente");
    try {
      const fitted = await loadImageFitted(os.assinatura_url);
      if (fitted) {
        const box = fitRect(fitted.w, fitted.h, 220, 62);
        doc.addImage(fitted.dataUrl, fitted.fmt, M + 14, y + 28 + (62 - box.h) / 2, box.w, box.h);
      } else {
        doc.addImage(os.assinatura_url, "PNG", M + 14, y + 28, 180, 60);
      }
    } catch {}
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...C.sub);
    if (os.assinatura_em) {
      doc.text(`Assinado digitalmente em ${new Date(os.assinatura_em).toLocaleString("pt-BR")}`, M + 14, y + 98);
    }
    y += 122;
  } else {
    card(doc, M, y, W - M * 2, 68, "Autorização & Conferência");
    const colW = (W - M * 2 - 56) / 2;
    doc.setDrawColor(...C.sub);
    doc.line(M + 16, y + 46, M + 16 + colW, y + 46);
    doc.line(M + 40 + colW, y + 46, M + 40 + colW * 2, y + 46);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...C.sub);
    doc.text(nomeOficina, M + 16 + colW / 2, y + 58, { align: "center" });
    doc.text(`Cliente: ${v?.clientes?.nome ?? "Assinatura"}`, M + 40 + colW + colW / 2, y + 58, { align: "center" });
    y += 82;
  }

  // ======= Evidências da Vistoria (Proporcionais, sem esticar) =======
  if (fotos.length) {
    doc.addPage();
    y = M;
    sectionTitle(doc, M, y, "Evidências da vistoria");
    y += 22;
    const cw = (W - M * 2 - 16) / 2;
    const ch = cw * 0.68;
    let x = M;

    for (let idx = 0; idx < fotos.length; idx++) {
      const f = fotos[idx];
      if (y + ch + 30 > H - 45) {
        doc.addPage();
        y = M;
        x = M;
      }

      doc.setFillColor(...C.bg);
      doc.setDrawColor(...C.border);
      doc.roundedRect(x, y, cw, ch + 24, 6, 6, "FD");

      try {
        const fitted = await loadImageFitted(f.url);
        if (fitted) {
          const box = fitRect(fitted.w, fitted.h, cw - 8, ch - 8);
          doc.addImage(
            fitted.dataUrl,
            fitted.fmt,
            x + (cw - box.w) / 2,
            y + (ch - box.h) / 2,
            box.w,
            box.h,
          );
        } else {
          doc.addImage(f.url, "JPEG", x + 4, y + 4, cw - 8, ch - 8);
        }
      } catch {}

      doc.setFont("helvetica", "bold");
      doc.setFontSize(8.5);
      doc.setTextColor(...C.ink);
      doc.text(String(f.lado ?? "Foto"), x + 10, y + ch + 15);

      if (idx % 2 === 0) {
        x = M + cw + 16;
      } else {
        x = M;
        y += ch + 36;
      }
    }
  }

  // ======= Peças Trocadas — Antes / Depois =======
  const pecasFotos = itens.filter((i) => i.foto_antiga_url || i.foto_nova_url);
  if (pecasFotos.length) {
    doc.addPage();
    y = M;
    sectionTitle(doc, M, y, "Peças trocadas — antes e depois");
    y += 22;
    const cw = (W - M * 2 - 16) / 2;
    const ch = cw * 0.68;

    for (const i of pecasFotos) {
      if (y + ch + 52 > H - 45) {
        doc.addPage();
        y = M;
      }
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10.5);
      doc.setTextColor(...C.ink);
      doc.text(String(i.nome_item ?? "Item"), M, y);
      y += 12;

      const slots: Array<{ url?: string | null; label: string; sx: number }> = [
        { url: i.foto_antiga_url, label: "Antes", sx: M },
        { url: i.foto_nova_url, label: "Depois", sx: M + cw + 16 },
      ];

      for (const s of slots) {
        doc.setFillColor(...C.bg);
        doc.setDrawColor(...C.border);
        doc.roundedRect(s.sx, y, cw, ch + 22, 6, 6, "FD");
        if (s.url) {
          try {
            const fitted = await loadImageFitted(s.url);
            if (fitted) {
              const box = fitRect(fitted.w, fitted.h, cw - 8, ch - 8);
              doc.addImage(
                fitted.dataUrl,
                fitted.fmt,
                s.sx + (cw - box.w) / 2,
                y + (ch - box.h) / 2,
                box.w,
                box.h,
              );
            } else {
              doc.addImage(s.url, "JPEG", s.sx + 4, y + 4, cw - 8, ch - 8);
            }
          } catch {}
        } else {
          doc.setFont("helvetica", "normal");
          doc.setFontSize(8);
          doc.setTextColor(...C.sub);
          doc.text("Sem foto", s.sx + cw / 2, y + ch / 2, { align: "center" });
        }
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8.5);
        doc.setTextColor(...C.sub);
        doc.text(s.label, s.sx + 10, y + ch + 14);
      }

      y += ch + 38;
    }
  }

  // ======= Rodapé em todas as páginas =======
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...C.border);
    doc.line(M, H - 32, W - M, H - 32);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...C.sub);
    doc.text(`PatioFlow · ${nomeOficina}`, M, H - 18);
    if (trackUrl) doc.text(trackUrl, W / 2, H - 18, { align: "center" });
    doc.text(`Página ${p} de ${pages}`, W - M, H - 18, { align: "right" });
  }

  doc.save(`OS-${String(os.veiculos?.placa ?? os.id.slice(0, 8)).toUpperCase()}.pdf`);
}

export function exportPdvReceiptPdf(params: {
  venda: {
    id: string;
    cliente_nome: string;
    forma_pagamento: string;
    subtotal: number;
    desconto: number;
    total: number;
    observacao?: string | null;
    created_at: string;
    itens: Array<{
      nome_peca: string;
      sku?: string | null;
      quantidade: number;
      preco_unitario: number;
      subtotal: number;
    }>;
  };
  oficinaInfo?: PdfOficinaInfo | null;
}) {
  const { venda, oficinaInfo } = params;
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = 36;

  const brl = (n: number) =>
    new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(n ?? 0));
  const nomeOficina = oficinaInfo?.nome?.trim() || "Oficina Mecânica";
  const subOficina = [oficinaInfo?.cidade, oficinaInfo?.whatsapp].filter(Boolean).join(" · ");

  // Cabeçalho
  doc.setFillColor(...C.headerBg);
  doc.rect(0, 0, W, 88, "F");
  doc.setFillColor(...C.primary);
  doc.rect(0, 85, W, 3, "F");

  drawLogoMark(doc, M, 22, 38);

  doc.setTextColor(148, 163, 184);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.text("PATIOFLOW · COMPROVANTE DE VENDA PDV", M + 50, 32);

  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(16);
  doc.text(nomeOficina, M + 50, 50, { maxWidth: 270 });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(203, 213, 225);
  doc.text(subOficina || "Venda direta de peças no balcão", M + 50, 65);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text(`Venda #${String(venda.id).slice(0, 8).toUpperCase()}`, W - M, 44, { align: "right" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184);
  doc.text(new Date(venda.created_at).toLocaleString("pt-BR"), W - M, 59, { align: "right" });

  let y = 108;
  card(doc, M, y, W - M * 2, 64, "Dados da venda");
  kv(doc, M + 14, y + 48, "Cliente", venda.cliente_nome || "Consumidor final", 220);
  kv(doc, M + 250, y + 48, "Forma de pagamento", venda.forma_pagamento || "PIX", 140);
  kv(doc, M + 405, y + 48, "Itens", String(venda.itens.reduce((s, i) => s + i.quantidade, 0)), 80);
  y += 80;

  sectionTitle(doc, M, y, "Peças vendidas");
  y += 16;

  doc.setFillColor(...C.zebra);
  doc.setDrawColor(...C.border);
  doc.roundedRect(M, y, W - M * 2, 24, 4, 4, "FD");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...C.sub);
  doc.text("PEÇA / SKU", M + 12, y + 15);
  doc.text("QTD", W - M - 185, y + 15, { align: "right" });
  doc.text("UNITÁRIO", W - M - 105, y + 15, { align: "right" });
  doc.text("SUBTOTAL", W - M - 12, y + 15, { align: "right" });
  y += 24;

  for (let idx = 0; idx < venda.itens.length; idx++) {
    const it = venda.itens[idx];
    if (y > H - 110) {
      doc.addPage();
      y = M;
    }
    if (idx % 2 === 1) {
      doc.setFillColor(...C.bg);
      doc.rect(M, y, W - M * 2, 24, "F");
    }
    doc.setDrawColor(...C.border);
    doc.line(M, y + 24, W - M, y + 24);

    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    doc.setTextColor(...C.ink);
    const label = it.sku ? `${it.nome_peca} (${it.sku})` : it.nome_peca;
    doc.text(label, M + 12, y + 15, { maxWidth: W - M * 2 - 220 });
    doc.text(String(it.quantidade), W - M - 185, y + 15, { align: "right" });
    doc.text(brl(it.preco_unitario), W - M - 105, y + 15, { align: "right" });
    doc.setFont("helvetica", "bold");
    doc.text(brl(it.subtotal), W - M - 12, y + 15, { align: "right" });
    y += 24;
  }

  y += 12;
  const sumW = 240;
  const sumX = W - M - sumW;
  const sumH = venda.desconto > 0 ? 70 : 52;
  doc.setFillColor(...C.primarySoft);
  doc.setDrawColor(...C.primary);
  doc.roundedRect(sumX, y, sumW, sumH, 6, 6, "FD");

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...C.sub);
  doc.text("Subtotal", sumX + 12, y + 17);
  doc.text(brl(venda.subtotal), W - M - 12, y + 17, { align: "right" });

  if (venda.desconto > 0) {
    doc.text("Desconto", sumX + 12, y + 32);
    doc.text(`- ${brl(venda.desconto)}`, W - M - 12, y + 32, { align: "right" });
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...C.primary);
  const totalY = venda.desconto > 0 ? y + 54 : y + 38;
  doc.text("Total pago", sumX + 12, totalY);
  doc.text(brl(venda.total), W - M - 12, totalY, { align: "right" });

  if (venda.observacao) {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    doc.setTextColor(...C.sub);
    doc.text(`Obs: ${venda.observacao}`, M, y + 18, { maxWidth: W - M * 2 - sumW - 16 });
  }

  doc.setDrawColor(...C.border);
  doc.line(M, H - 32, W - M, H - 32);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.setTextColor(...C.sub);
  doc.text(`PatioFlow · ${nomeOficina}`, M, H - 18);
  doc.text("Comprovante sem valor fiscal", W - M, H - 18, { align: "right" });

  doc.save(`PDV-${String(venda.id).slice(0, 8).toUpperCase()}.pdf`);
}

// ==================== Helpers ====================

function drawLogoMark(doc: jsPDF, x: number, y: number, size: number) {
  const s = size / 36;
  doc.setFillColor(20, 26, 38);
  doc.setDrawColor(...C.headerBorder);
  doc.roundedRect(x, y, size, size, 7 * s, 7 * s, "FD");

  // Pilar do "P"
  doc.setDrawColor(244, 246, 250);
  doc.setLineWidth(2.6 * s);
  doc.line(x + 10 * s, y + 26 * s, x + 10 * s, y + 10 * s);
  doc.line(x + 10 * s, y + 10 * s, x + 19 * s, y + 10 * s);
  doc.line(x + 19 * s, y + 10 * s, x + 24 * s, y + 14 * s);
  doc.line(x + 24 * s, y + 14 * s, x + 24 * s, y + 18 * s);
  doc.line(x + 24 * s, y + 18 * s, x + 19 * s, y + 21.5 * s);
  doc.line(x + 19 * s, y + 21.5 * s, x + 13.5 * s, y + 21.5 * s);

  // Seta de fluxo em cobalto
  doc.setDrawColor(59, 130, 246);
  doc.line(x + 18.5 * s, y + 26 * s, x + 23.5 * s, y + 22 * s);
  doc.line(x + 23.5 * s, y + 22 * s, x + 27 * s, y + 26 * s);

  // Ponto âmbar
  doc.setFillColor(...C.amber);
  doc.circle(x + 18.5 * s, y + 16 * s, 2.2 * s, "F");
  doc.setLineWidth(0.5);
}

function drawMercosulPlate(doc: jsPDF, x: number, y: number, placa: string) {
  const w = 96;
  const h = 32;
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(148, 163, 184);
  doc.roundedRect(x, y, w, h, 4, 4, "FD");

  // Faixa azul superior Mercosul
  doc.setFillColor(29, 78, 216);
  doc.roundedRect(x, y, w, 9, 4, 4, "F");
  doc.rect(x, y + 5, w, 4, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(5.5);
  doc.setTextColor(255, 255, 255);
  doc.text("BRASIL", x + w / 2, y + 6.5, { align: "center" });

  doc.setFont("courier", "bold");
  doc.setFontSize(13);
  doc.setTextColor(...C.ink);
  doc.text(placa.toUpperCase(), x + w / 2, y + 24, { align: "center" });
}

function card(doc: jsPDF, x: number, y: number, w: number, h: number, title: string) {
  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(...C.border);
  doc.roundedRect(x, y, w, h, 6, 6, "FD");

  doc.setFillColor(...C.bg);
  doc.roundedRect(x, y, w, 22, 6, 6, "F");
  doc.rect(x, y + 16, w, 6, "F");
  doc.setDrawColor(...C.border);
  doc.line(x, y + 22, x + w, y + 22);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  doc.setTextColor(...C.primary);
  doc.text(title.toUpperCase(), x + 14, y + 14);
}

function sectionTitle(doc: jsPDF, x: number, y: number, title: string) {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(...C.ink);
  doc.text(title, x, y);
  doc.setDrawColor(...C.primary);
  doc.setLineWidth(2);
  doc.line(x, y + 4, x + 36, y + 4);
  doc.setLineWidth(0.5);
}

function kv(doc: jsPDF, x: number, y: number, k: string, v: string, maxWidth = 140) {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(...C.sub);
  doc.text(k.toUpperCase(), x, y - 10);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9.5);
  doc.setTextColor(...C.ink);
  doc.text(String(v), x, y + 2, { maxWidth });
}

function fitRect(imgW: number, imgH: number, maxW: number, maxH: number) {
  const ratio = Math.min(maxW / Math.max(1, imgW), maxH / Math.max(1, imgH));
  return { w: imgW * ratio, h: imgH * ratio };
}

async function loadImageFitted(url: string): Promise<{ dataUrl: string; w: number; h: number; fmt: "PNG" | "JPEG" } | null> {
  if (typeof window === "undefined") return null;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      try {
        const w = img.naturalWidth || 800;
        const h = img.naturalHeight || 600;
        const canvas = document.createElement("canvas");
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0, w, h);
        const isPng = url.toLowerCase().includes(".png") || url.startsWith("data:image/png");
        const fmt = isPng ? "PNG" : "JPEG";
        const dataUrl = canvas.toDataURL(isPng ? "image/png" : "image/jpeg", 0.88);
        resolve({ dataUrl, w, h, fmt });
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = url;
  });
}
