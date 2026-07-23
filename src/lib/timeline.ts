export type TimelineEvent = {
  at: string;
  label: string;
  detail?: string;
  kind: "os" | "item" | "financ" | "whatsapp";
  itemId?: string;
};

export function buildTimeline(os: any, itens: any[], financeiro: any | null): TimelineEvent[] {
  const evs: TimelineEvent[] = [];
  if (os?.created_at) evs.push({ at: os.created_at, label: "OS aberta", kind: "os" });
  if (os?.status_updated_at && os.status_updated_at !== os.created_at)
    evs.push({ at: os.status_updated_at, label: `Status: ${os.status}`, kind: "os" });
  if (os?.whatsapp_enviado_em)
    evs.push({ at: os.whatsapp_enviado_em, label: "Notificação WhatsApp enviada", kind: "whatsapp" });
  if (os?.assinatura_em)
    evs.push({ at: os.assinatura_em, label: "Orçamento assinado pelo cliente", kind: "os" });
  for (const i of itens ?? []) {
    if (i.created_at) evs.push({ at: i.created_at, label: `Item adicionado: ${i.nome_item}`, detail: `R$ ${Number(i.valor).toFixed(2)}`, kind: "item", itemId: i.id });
    if (i.updated_at && i.updated_at !== i.created_at && i.status_item && i.status_item !== "Aguardando Aprovação")
      evs.push({ at: i.updated_at, label: `${i.nome_item} · ${i.status_item}`, kind: "item", itemId: i.id });
    if (i.foto_antiga_url) evs.push({ at: i.updated_at ?? i.created_at, label: `Foto "antes" · ${i.nome_item}`, kind: "item", itemId: i.id });
    if (i.foto_nova_url) evs.push({ at: i.updated_at ?? i.created_at, label: `Foto "depois" · ${i.nome_item}`, kind: "item", itemId: i.id });
  }
  if (financeiro?.created_at) evs.push({ at: financeiro.created_at, label: "Cobrança gerada", detail: `R$ ${Number(financeiro.valor_total).toFixed(2)} · ${financeiro.status_pagamento}`, kind: "financ" });
  return evs.sort((a, b) => +new Date(a.at) - +new Date(b.at));
}

export function buildItemTimeline(item: any): TimelineEvent[] {
  const evs: TimelineEvent[] = [];
  if (!item) return evs;
  if (item.created_at) evs.push({ at: item.created_at, label: "Item adicionado", detail: `R$ ${Number(item.valor).toFixed(2)}`, kind: "item" });
  if (item.foto_antiga_url) evs.push({ at: item.updated_at ?? item.created_at, label: "Foto 'antes' registrada", kind: "item" });
  if (item.foto_nova_url) evs.push({ at: item.updated_at ?? item.created_at, label: "Foto 'depois' registrada", kind: "item" });
  if (item.updated_at && item.status_item && item.status_item !== "Aguardando Aprovação")
    evs.push({ at: item.updated_at, label: `Status: ${item.status_item}`, kind: "item" });
  return evs.sort((a, b) => +new Date(a.at) - +new Date(b.at));
}
