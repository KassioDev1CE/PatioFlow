export type TimelineEvent = { at: string; label: string; detail?: string; kind: "os" | "item" | "financ" };

export function buildTimeline(os: any, itens: any[], financeiro: any | null): TimelineEvent[] {
  const evs: TimelineEvent[] = [];
  if (os?.created_at) evs.push({ at: os.created_at, label: "OS aberta", kind: "os" });
  if (os?.status_updated_at && os.status_updated_at !== os.created_at)
    evs.push({ at: os.status_updated_at, label: `Status: ${os.status}`, kind: "os" });
  for (const i of itens ?? []) {
    if (i.created_at) evs.push({ at: i.created_at, label: `Item adicionado: ${i.nome_item}`, detail: `R$ ${Number(i.valor).toFixed(2)} · ${i.status_item}`, kind: "item" });
  }
  if (financeiro?.created_at) evs.push({ at: financeiro.created_at, label: "Cobrança gerada", detail: `R$ ${Number(financeiro.valor_total).toFixed(2)} · ${financeiro.status_pagamento}`, kind: "financ" });
  return evs.sort((a, b) => +new Date(a.at) - +new Date(b.at));
}
