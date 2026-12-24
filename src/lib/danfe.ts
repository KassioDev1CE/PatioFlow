import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import {
  formatChaveAcesso,
  formatCpfCnpj,
  getFormaPagamentoLabel,
  type NotaFiscalRecord,
} from "@/lib/nfe";

function brl(n: number): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(n ?? 0));
}

function drawFakeCode128Bars(doc: jsPDF, x: number, y: number, w: number, h: number, seed: string) {
  let cursor = x;
  let i = 0;
  doc.setFillColor(15, 23, 42);
  while (cursor < x + w - 2) {
    const ch = seed.charCodeAt(i % seed.length) + i * 7;
    const barW = (ch % 3) * 0.7 + 0.7;
    const gapW = ((ch >> 2) % 3) * 0.65 + 0.65;
    if (cursor + barW <= x + w) {
      doc.rect(cursor, y, barW, h, "F");
    }
    cursor += barW + gapW;
    i++;
  }
}

export async function exportDanfePdf(nota: NotaFiscalRecord): Promise<void> {
  const isNfce = nota.modelo === "65";
  const doc = new jsPDF({
    unit: "pt",
    format: isNfce ? [226, 620] : "a4",
  });

  const W = doc.internal.pageSize.getWidth();
  const H = doc.internal.pageSize.getHeight();
  const M = isNfce ? 12 : 28;
  const emit = nota.emitente_json ?? {};
  const dest = nota.destinatario_json ?? { nome: "CONSUMIDOR FINAL", documento: "" };
  const isSemValorFiscal = nota.status !== "autorizada" || nota.ambiente === "homologacao";
  const numeroFmt = String(nota.numero).padStart(9, "0").replace(/(\d{3})(\d{3})(\d{3})/, "$1.$2.$3");
  const serieFmt = String(nota.serie).padStart(3, "0");

  if (isNfce) {
    let y = 18;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    doc.setTextColor(15, 23, 42);
    doc.text(emit.nome_fantasia || emit.razao_social || "OFICINA MECÂNICA", W / 2, y, {
      align: "center",
      maxWidth: W - M * 2,
    });
    y += 12;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.5);
    doc.text(`CNPJ: ${formatCpfCnpj(emit.cnpj) || "—"} · IE: ${emit.inscricao_estadual || "ISENTO"}`, W / 2, y, {
      align: "center",
    });
    y += 9;
    doc.text(`${emit.logradouro || ""} ${emit.numero || ""}, ${emit.municipio || ""}-${emit.uf || ""}`, W / 2, y, {
      align: "center",
      maxWidth: W - M * 2,
    });
    y += 12;

    doc.setDrawColor(148, 163, 184);
    doc.line(M, y, W - M, y);
    y += 10;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    doc.text("DANFE NFC-e — Documento Auxiliar", W / 2, y, { align: "center" });
    y += 9;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.5);
    doc.text("da Nota Fiscal de Consumidor Eletrônica", W / 2, y, { align: "center" });
    y += 10;

    if (isSemValorFiscal) {
      doc.setFillColor(254, 243, 199);
      doc.rect(M, y, W - M * 2, 18, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(6);
      doc.setTextColor(146, 64, 14);
      const aviso =
        nota.status !== "autorizada"
          ? "RASCUNHO · NÃO TRANSMITIDA À SEFAZ"
          : "HOMOLOGAÇÃO · SEM VALOR FISCAL";
      doc.text(aviso, W / 2, y + 11, { align: "center" });
      doc.setTextColor(15, 23, 42);
      y += 24;
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(6.5);
    doc.text("QTD  DESCRIÇÃO", M, y);
    doc.text("TOTAL", W - M, y, { align: "right" });
    y += 4;
    doc.line(M, y, W - M, y);
    y += 9;

    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.5);
    for (const it of nota.itens_json) {
      const totalItem = it.quantidade * it.valor_unitario - (it.desconto || 0);
      doc.text(`${it.quantidade}x ${it.descricao}`.slice(0, 32), M, y);
      doc.text(brl(totalItem), W - M, y, { align: "right" });
      y += 9;
    }

    doc.line(M, y, W - M, y);
    y += 10;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text("VALOR TOTAL", M, y);
    doc.text(brl(nota.total), W - M, y, { align: "right" });
    y += 11;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.5);
    doc.text(`Pagamento: ${getFormaPagamentoLabel(nota.forma_pagamento_sefaz)}`, M, y);
    y += 14;

    doc.text(`NFC-e nº ${numeroFmt}  Série ${serieFmt}`, W / 2, y, { align: "center" });
    y += 9;
    doc.text(new Date(nota.created_at).toLocaleString("pt-BR"), W / 2, y, { align: "center" });
    y += 11;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(6);
    doc.text("CHAVE DE ACESSO", W / 2, y, { align: "center" });
    y += 8;
    doc.setFont("courier", "bold");
    doc.setFontSize(5.5);
    doc.text(formatChaveAcesso(nota.chave_acesso), W / 2, y, { align: "center", maxWidth: W - M * 2 });
    y += 12;

    try {
      const qrPayload = `https://www.sefaz.rs.gov.br/NFCE/NFCE-COM.aspx?p=${nota.chave_acesso}|2|${nota.ambiente === "producao" ? "1" : "2"}|1`;
      const qr = await QRCode.toDataURL(qrPayload, { margin: 1, width: 240 });
      doc.addImage(qr, "PNG", W / 2 - 42, y, 84, 84);
      y += 94;
    } catch {
      // Continua geração do DANFE caso o QR Code não possa ser renderizado
    }

    doc.setFont("helvetica", "normal");
    doc.setFontSize(6);
    doc.text(
      dest.documento ? `Consumidor: ${formatCpfCnpj(dest.documento)} · ${dest.nome}` : "CONSUMIDOR NÃO IDENTIFICADO",
      W / 2,
      y,
      { align: "center", maxWidth: W - M * 2 },
    );
    y += 10;
    if (nota.protocolo) {
      doc.text(`Protocolo: ${nota.protocolo}`, W / 2, y, { align: "center" });
    }

    doc.save(`DANFE-NFCe-${nota.numero}.pdf`);
    return;
  }

  // ==================== DANFE Modelo 55 (A4) ====================
  const border = [30, 41, 59] as [number, number, number];
  const muted = [100, 116, 139] as [number, number, number];

  // Faixa de aviso quando rascunho / homologação
  let y = 26;
  if (isSemValorFiscal) {
    doc.setFillColor(254, 243, 199);
    doc.setDrawColor(217, 119, 6);
    doc.rect(M, y, W - M * 2, 22, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    doc.setTextColor(146, 64, 14);
    const label =
      nota.status !== "autorizada"
        ? "PRÉ-DANFE (RASCUNHO XML 4.00) — NÃO TRANSMITIDA À SEFAZ — SEM VALOR FISCAL"
        : "AMBIENTE DE HOMOLOGAÇÃO — SEM VALOR FISCAL";
    doc.text(label, W / 2, y + 14, { align: "center" });
    y += 28;
  }

  // Cabeçalho principal (3 blocos oficiais DANFE)
  const headerH = 92;
  const col1W = 215;
  const col2W = 92;
  const col3W = W - M * 2 - col1W - col2W;

  doc.setDrawColor(...border);
  doc.setLineWidth(0.8);
  doc.rect(M, y, col1W, headerH);
  doc.rect(M + col1W, y, col2W, headerH);
  doc.rect(M + col1W + col2W, y, col3W, headerH);

  // Bloco 1: Emitente
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(15, 23, 42);
  doc.text(emit.razao_social || emit.nome_fantasia || "EMITENTE", M + 8, y + 18, { maxWidth: col1W - 16 });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7.5);
  doc.setTextColor(...muted);
  doc.text(
    [
      `${emit.logradouro || ""}, ${emit.numero || "S/N"} ${emit.complemento || ""}`.trim(),
      `${emit.bairro || ""} — ${emit.municipio || ""}/${emit.uf || ""} · CEP ${emit.cep || "—"}`,
      emit.telefone ? `Fone: ${emit.telefone}` : "",
    ]
      .filter(Boolean)
      .join("\n"),
    M + 8,
    y + 42,
    { maxWidth: col1W - 16 },
  );

  // Bloco 2: DANFE central
  const cx = M + col1W + col2W / 2;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  doc.setTextColor(15, 23, 42);
  doc.text("DANFE", cx, y + 18, { align: "center" });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.text("Documento Auxiliar da\nNota Fiscal Eletrônica", cx, y + 29, { align: "center" });
  doc.setFontSize(7);
  doc.text("0 - ENTRADA\n1 - SAÍDA  [ 1 ]", cx, y + 51, { align: "center" });
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  doc.text(`Nº ${numeroFmt}`, cx, y + 73, { align: "center" });
  doc.setFontSize(7.5);
  doc.text(`SÉRIE ${serieFmt}`, cx, y + 84, { align: "center" });

  // Bloco 3: Código de barras + Chave de Acesso
  const bx = M + col1W + col2W + 8;
  drawFakeCode128Bars(doc, bx, y + 8, col3W - 16, 30, nota.chave_acesso);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(6);
  doc.setTextColor(...muted);
  doc.text("CHAVE DE ACESSO", bx, y + 48);
  doc.setFont("courier", "bold");
  doc.setFontSize(7);
  doc.setTextColor(15, 23, 42);
  doc.text(formatChaveAcesso(nota.chave_acesso), bx, y + 58, { maxWidth: col3W - 16 });
  doc.setFont("helvetica", "normal");
  doc.setFontSize(6);
  doc.setTextColor(...muted);
  doc.text("Consulta de autenticidade no portal nacional da NF-e\nwww.nfe.fazenda.gov.br/portal", bx, y + 76);

  y += headerH;

  // Natureza da operação & Protocolo
  doc.rect(M, y, col1W + col2W, 24);
  doc.rect(M + col1W + col2W, y, col3W, 24);
  field(doc, M + 6, y, "NATUREZA DA OPERAÇÃO", nota.natureza_operacao);
  field(
    doc,
    M + col1W + col2W + 6,
    y,
    "PROTOCOLO DE AUTORIZAÇÃO DE USO",
    nota.protocolo || (nota.status === "rascunho" ? "AGUARDANDO TRANSMISSÃO (sped-nfe)" : nota.motivo_status || "—"),
  );
  y += 24;

  // IE / CNPJ
  const half = (W - M * 2) / 3;
  doc.rect(M, y, half, 24);
  doc.rect(M + half, y, half, 24);
  doc.rect(M + half * 2, y, half, 24);
  field(doc, M + 6, y, "INSCRIÇÃO ESTADUAL", emit.inscricao_estadual || "ISENTO");
  field(doc, M + half + 6, y, "INSC. MUNICIPAL", emit.inscricao_municipal || "—");
  field(doc, M + half * 2 + 6, y, "CNPJ", formatCpfCnpj(emit.cnpj) || "—");
  y += 32;

  // Destinatário
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(15, 23, 42);
  doc.text("DESTINATÁRIO / REMETENTE", M, y - 3);
  const wName = (W - M * 2) * 0.56;
  const wDoc = (W - M * 2) * 0.24;
  const wDate = (W - M * 2) * 0.20;
  doc.rect(M, y, wName, 24);
  doc.rect(M + wName, y, wDoc, 24);
  doc.rect(M + wName + wDoc, y, wDate, 24);
  field(doc, M + 6, y, "NOME / RAZÃO SOCIAL", dest.nome || "CONSUMIDOR FINAL");
  field(doc, M + wName + 6, y, "CNPJ / CPF", formatCpfCnpj(dest.documento) || "NÃO INFORMADO");
  field(doc, M + wName + wDoc + 6, y, "DATA EMISSÃO", new Date(nota.created_at).toLocaleDateString("pt-BR"));
  y += 24;

  const wEnd = (W - M * 2) * 0.52;
  const wBairro = (W - M * 2) * 0.28;
  const wCep = (W - M * 2) * 0.20;
  doc.rect(M, y, wEnd, 24);
  doc.rect(M + wEnd, y, wBairro, 24);
  doc.rect(M + wEnd + wBairro, y, wCep, 24);
  field(doc, M + 6, y, "ENDEREÇO", [dest.logradouro, dest.numero].filter(Boolean).join(", ") || "—");
  field(doc, M + wEnd + 6, y, "BAIRRO / DISTRITO", dest.bairro || "—");
  field(doc, M + wEnd + wBairro + 6, y, "CEP", dest.cep || "—");
  y += 24;

  const wMun = (W - M * 2) * 0.45;
  const wFone = (W - M * 2) * 0.25;
  const wUf = (W - M * 2) * 0.1;
  const wIeDest = (W - M * 2) * 0.2;
  doc.rect(M, y, wMun, 24);
  doc.rect(M + wMun, y, wFone, 24);
  doc.rect(M + wMun + wFone, y, wUf, 24);
  doc.rect(M + wMun + wFone + wUf, y, wIeDest, 24);
  field(doc, M + 6, y, "MUNICÍPIO", dest.municipio || emit.municipio || "—");
  field(doc, M + wMun + 6, y, "FONE / WHATSAPP", dest.telefone || "—");
  field(doc, M + wMun + wFone + 6, y, "UF", dest.uf || emit.uf || "—");
  field(doc, M + wMun + wFone + wUf + 6, y, "INSC. ESTADUAL", dest.inscricao_estadual || "ISENTO");
  y += 32;

  // Totais
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(15, 23, 42);
  doc.text("CÁLCULO DO IMPOSTO / TOTAIS", M, y - 3);
  const tw = (W - M * 2) / 4;
  doc.rect(M, y, tw, 24);
  doc.rect(M + tw, y, tw, 24);
  doc.rect(M + tw * 2, y, tw, 24);
  doc.rect(M + tw * 3, y, tw, 24);
  field(doc, M + 6, y, "VALOR DOS PRODUTOS", brl(nota.subtotal));
  field(doc, M + tw + 6, y, "VALOR DO DESCONTO", brl(nota.desconto));
  field(doc, M + tw * 2 + 6, y, "FORMA PAGAMENTO", getFormaPagamentoLabel(nota.forma_pagamento_sefaz));
  field(doc, M + tw * 3 + 6, y, "VALOR TOTAL DA NOTA", brl(nota.total));
  y += 34;

  // Itens da NF-e
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(15, 23, 42);
  doc.text("DADOS DOS PRODUTOS / SERVIÇOS", M, y - 3);

  doc.setFillColor(241, 245, 249);
  doc.rect(M, y, W - M * 2, 18, "FD");
  doc.setFontSize(6.5);
  doc.setTextColor(51, 65, 85);
  doc.text("CÓD.", M + 4, y + 11);
  doc.text("DESCRIÇÃO DO PRODUTO / SERVIÇO", M + 46, y + 11);
  doc.text("NCM", W - M - 235, y + 11);
  doc.text("CSOSN", W - M - 185, y + 11);
  doc.text("CFOP", W - M - 150, y + 11);
  doc.text("UN", W - M - 122, y + 11);
  doc.text("QTD", W - M - 96, y + 11, { align: "right" });
  doc.text("V. UNIT", W - M - 52, y + 11, { align: "right" });
  doc.text("V. TOTAL", W - M - 4, y + 11, { align: "right" });
  y += 18;

  for (const it of nota.itens_json) {
    if (y > H - 110) {
      doc.addPage();
      y = 32;
    }
    const vTot = it.quantidade * it.valor_unitario - (it.desconto || 0);
    doc.rect(M, y, W - M * 2, 18);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(6.8);
    doc.setTextColor(15, 23, 42);
    doc.text(String(it.codigo || "—").slice(0, 8), M + 4, y + 11);
    doc.text(String(it.descricao || "—").slice(0, 48), M + 46, y + 11, { maxWidth: W - M * 2 - 290 });
    doc.text(String(it.ncm || "—"), W - M - 235, y + 11);
    doc.text(String(it.csosn || it.cst || "—"), W - M - 185, y + 11);
    doc.text(String(it.cfop || "—"), W - M - 150, y + 11);
    doc.text(String(it.unidade || "UN"), W - M - 122, y + 11);
    doc.text(String(it.quantidade), W - M - 96, y + 11, { align: "right" });
    doc.text(brl(it.valor_unitario), W - M - 52, y + 11, { align: "right" });
    doc.setFont("helvetica", "bold");
    doc.text(brl(vTot), W - M - 4, y + 11, { align: "right" });
    y += 18;
  }

  y += 16;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.setTextColor(15, 23, 42);
  doc.text("DADOS ADICIONAIS / INFORMAÇÕES COMPLEMENTARES", M, y - 3);
  doc.rect(M, y, W - M * 2, 54);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(7);
  doc.setTextColor(51, 65, 85);
  const obsLines = doc.splitTextToSize(
    [
      nota.observacao,
      `Origem: ${nota.origem_tipo.toUpperCase()}${nota.origem_id ? ` #${String(nota.origem_id).slice(0, 8).toUpperCase()}` : ""}`,
      "XML layout SEFAZ 4.00 gerado pelo PatioFlow e compatível com nfephp-org/sped-nfe.",
    ]
      .filter(Boolean)
      .join(" | "),
    W - M * 2 - 12,
  );
  doc.text(obsLines, M + 6, y + 13);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(6.5);
  doc.setTextColor(...muted);
  doc.text(
    `PatioFlow Fiscal · ${emit.razao_social || "Oficina"} · ${nota.ambiente.toUpperCase()}`,
    M,
    H - 16,
  );
  doc.text("Integração nfephp-org/sped-nfe", W - M, H - 16, { align: "right" });

  doc.save(`DANFE-NFe-${nota.numero}.pdf`);
}

function field(doc: jsPDF, x: number, y: number, label: string, value: string) {
  doc.setFont("helvetica", "bold");
  doc.setFontSize(5.5);
  doc.setTextColor(100, 116, 139);
  doc.text(label, x, y + 8);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  doc.setTextColor(15, 23, 42);
  doc.text(String(value || "—"), x, y + 19, { maxWidth: 185 });
}
