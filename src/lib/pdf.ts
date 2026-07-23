import { jsPDF } from "jspdf";

export function exportOsPdf(params: {
  os: any; itens: any[]; fotos: any[]; financeiro: any | null; oficina?: string;
}) {
  const { os, itens, fotos, financeiro, oficina } = params;
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  let y = 40;

  doc.setFont("helvetica", "bold"); doc.setFontSize(18);
  doc.text("Ordem de Servico", 40, y); y += 24;
  doc.setFont("helvetica", "normal"); doc.setFontSize(10);
  if (oficina) { doc.text(oficina, 40, y); y += 14; }
  doc.text(`OS #${String(os.id).slice(0, 8)}`, 40, y); y += 14;
  doc.text(`Aberta em: ${new Date(os.created_at).toLocaleString("pt-BR")}`, 40, y); y += 14;
  doc.text(`Status: ${os.status}`, 40, y); y += 20;

  doc.setFont("helvetica", "bold"); doc.text("Veiculo & Cliente", 40, y); y += 14;
  doc.setFont("helvetica", "normal");
  const v = os.veiculos;
  doc.text(`Placa: ${v?.placa ?? "-"}   Modelo: ${v?.modelo ?? "-"}   Ano: ${v?.ano ?? "-"}`, 40, y); y += 14;
  doc.text(`Cliente: ${v?.clientes?.nome ?? "-"}   WhatsApp: ${v?.clientes?.whatsapp ?? "-"}`, 40, y); y += 20;

  if (os.sintomas || os.avarias_texto) {
    doc.setFont("helvetica", "bold"); doc.text("Vistoria", 40, y); y += 14;
    doc.setFont("helvetica", "normal");
    if (os.sintomas) { doc.text(doc.splitTextToSize(`Sintomas: ${os.sintomas}`, W - 80), 40, y); y += 28; }
    if (os.avarias_texto) { doc.text(doc.splitTextToSize(`Avarias: ${os.avarias_texto}`, W - 80), 40, y); y += 28; }
  }

  doc.setFont("helvetica", "bold"); doc.text("Itens do orcamento", 40, y); y += 14;
  doc.setFont("helvetica", "normal");
  let total = 0, totalAprov = 0;
  for (const i of itens) {
    if (y > 760) { doc.addPage(); y = 40; }
    const v = Number(i.valor);
    total += v; if (i.status_item === "Aprovado") totalAprov += v;
    doc.text(`- ${i.nome_item} (${i.status_item})`, 40, y);
    doc.text(`R$ ${v.toFixed(2)}`, W - 40, y, { align: "right" });
    y += 14;
  }
  y += 6;
  doc.setFont("helvetica", "bold");
  doc.text(`Total aprovado: R$ ${totalAprov.toFixed(2)}`, W - 40, y, { align: "right" }); y += 18;

  if (financeiro) {
    doc.text("Financeiro", 40, y); y += 14; doc.setFont("helvetica", "normal");
    doc.text(`Status: ${financeiro.status_pagamento}  |  Prazo: ${financeiro.solicitacao_prazo}` + (financeiro.data_vencimento ? `  |  Venc: ${financeiro.data_vencimento}` : ""), 40, y);
    y += 20;
  }

  if (fotos.length) {
    doc.addPage(); y = 40;
    doc.setFont("helvetica", "bold"); doc.setFontSize(14);
    doc.text("Evidencias da vistoria", 40, y); y += 20;
    // grid 2xN
    const cw = (W - 80 - 20) / 2;
    let x = 40;
    for (let idx = 0; idx < fotos.length; idx++) {
      const f = fotos[idx];
      try { doc.addImage(f.url, "JPEG", x, y, cw, cw * 0.75); } catch {}
      doc.setFont("helvetica", "normal"); doc.setFontSize(9);
      doc.text(f.lado ?? "", x, y + cw * 0.75 + 10);
      if (idx % 2 === 0) { x = 40 + cw + 20; }
      else { x = 40; y += cw * 0.75 + 30; if (y > 700) { doc.addPage(); y = 40; } }
    }
  }

  const pecasFotos = itens.filter((i) => i.foto_antiga_url || i.foto_nova_url);
  if (pecasFotos.length) {
    doc.addPage(); y = 40;
    doc.setFont("helvetica", "bold"); doc.setFontSize(14);
    doc.text("Pecas trocadas — antes/depois", 40, y); y += 20;
    for (const i of pecasFotos) {
      if (y > 620) { doc.addPage(); y = 40; }
      doc.setFontSize(11); doc.text(i.nome_item, 40, y); y += 14;
      const cw = (W - 80 - 20) / 2;
      try { if (i.foto_antiga_url) doc.addImage(i.foto_antiga_url, "JPEG", 40, y, cw, cw * 0.75); } catch {}
      try { if (i.foto_nova_url) doc.addImage(i.foto_nova_url, "JPEG", 40 + cw + 20, y, cw, cw * 0.75); } catch {}
      doc.setFontSize(9);
      doc.text("Antes", 40, y + cw * 0.75 + 10);
      doc.text("Depois", 40 + cw + 20, y + cw * 0.75 + 10);
      y += cw * 0.75 + 26;
    }
  }

  doc.save(`OS-${String(os.id).slice(0, 8)}.pdf`);
}
