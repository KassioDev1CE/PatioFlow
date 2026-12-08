import { supabase } from "@/integrations/supabase/client";
import { getOficinaId } from "@/lib/patio";

export interface PdvCartItem {
  peca_id: string;
  nome: string;
  sku?: string | null;
  quantidade: number;
  preco_unitario: number;
}

export interface PdvAlert {
  peca_id: string;
  nome: string;
  nivel: "baixo" | "zerado";
  estoque_atual: number;
}

export interface PdvSaleRecord {
  id: string;
  cliente_id?: string | null;
  cliente_nome: string;
  forma_pagamento: string;
  subtotal: number;
  desconto: number;
  total: number;
  observacao?: string | null;
  created_at: string;
  itens: Array<{
    peca_id?: string | null;
    nome_peca: string;
    sku?: string | null;
    quantidade: number;
    preco_unitario: number;
    subtotal: number;
  }>;
  source?: "cloud" | "local";
}

function isMissingBackendObject(err: any): boolean {
  const code = String(err?.code ?? "");
  const msg = String(err?.message ?? "").toLowerCase();
  return (
    code === "PGRST202" ||
    code === "PGRST205" ||
    code === "42883" ||
    code === "42P01" ||
    msg.includes("could not find the function") ||
    msg.includes("could not find the table") ||
    msg.includes("does not exist")
  );
}

function localKey(oficinaId: string) {
  return `patioflow-pdv-sales-${oficinaId}`;
}

export function loadLocalPdvSales(oficinaId: string): PdvSaleRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(localKey(oficinaId));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalPdvSale(oficinaId: string, sale: PdvSaleRecord) {
  if (typeof window === "undefined") return;
  try {
    const prev = loadLocalPdvSales(oficinaId);
    window.localStorage.setItem(localKey(oficinaId), JSON.stringify([sale, ...prev].slice(0, 100)));
  } catch {}
}

export async function listarVendasPdv(): Promise<{ cloudReady: boolean; vendas: PdvSaleRecord[] }> {
  const oficinaId = await getOficinaId();
  const { data, error } = await (supabase as any)
    .from("vendas_pdv")
    .select("*, vendas_pdv_itens(*)")
    .eq("oficina_id", oficinaId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    if (isMissingBackendObject(error)) {
      return { cloudReady: false, vendas: loadLocalPdvSales(oficinaId) };
    }
    throw error;
  }

  const vendas: PdvSaleRecord[] = (data ?? []).map((row: any) => ({
    id: row.id,
    cliente_id: row.cliente_id,
    cliente_nome: row.cliente_nome,
    forma_pagamento: row.forma_pagamento,
    subtotal: Number(row.subtotal ?? 0),
    desconto: Number(row.desconto ?? 0),
    total: Number(row.total ?? 0),
    observacao: row.observacao,
    created_at: row.created_at,
    itens: (row.vendas_pdv_itens ?? []).map((it: any) => ({
      peca_id: it.peca_id,
      nome_peca: it.nome_peca,
      sku: it.sku,
      quantidade: Number(it.quantidade ?? 1),
      preco_unitario: Number(it.preco_unitario ?? 0),
      subtotal: Number(it.subtotal ?? 0),
    })),
    source: "cloud",
  }));

  return { cloudReady: true, vendas };
}

export async function registrarVendaPdv(params: {
  clienteId?: string | null;
  clienteNome?: string;
  formaPagamento: string;
  desconto: number;
  observacao?: string;
  itens: PdvCartItem[];
}): Promise<{ venda: PdvSaleRecord; alertas: PdvAlert[]; persistedInCloud: boolean }> {
  const { clienteId, clienteNome, formaPagamento, desconto, observacao, itens } = params;
  if (!itens.length) throw new Error("Adicione ao menos uma peça ao carrinho.");

  const payloadItens = itens.map((it) => ({
    peca_id: it.peca_id,
    quantidade: it.quantidade,
    preco_unitario: it.preco_unitario,
  }));

  const { data: rpcRes, error: rpcErr } = await (supabase as any).rpc("registrar_venda_pdv", {
    _cliente_id: clienteId || null,
    _cliente_nome: clienteNome?.trim() || "Consumidor final",
    _forma_pagamento: formaPagamento,
    _desconto: Math.max(0, desconto || 0),
    _observacao: observacao?.trim() || null,
    _itens: payloadItens,
  });

  if (!rpcErr && rpcRes) {
    const venda: PdvSaleRecord = {
      id: String(rpcRes.venda_id),
      cliente_id: clienteId ?? null,
      cliente_nome: clienteNome?.trim() || "Consumidor final",
      forma_pagamento: formaPagamento,
      subtotal: Number(rpcRes.subtotal ?? 0),
      desconto: Number(rpcRes.desconto ?? 0),
      total: Number(rpcRes.total ?? 0),
      observacao: observacao?.trim() || null,
      created_at: new Date().toISOString(),
      itens: itens.map((it) => ({
        peca_id: it.peca_id,
        nome_peca: it.nome,
        sku: it.sku,
        quantidade: it.quantidade,
        preco_unitario: it.preco_unitario,
        subtotal: it.preco_unitario * it.quantidade,
      })),
      source: "cloud",
    };
    return {
      venda,
      alertas: (rpcRes.alertas ?? []) as PdvAlert[],
      persistedInCloud: true,
    };
  }

  if (rpcErr && !isMissingBackendObject(rpcErr)) {
    throw rpcErr;
  }

  // Fallback seguro direto nas tabelas existentes (pecas + alertas_estoque)
  // caso a migração SQL do PDV ainda não tenha sido aplicada no Supabase.
  const oficinaId = await getOficinaId();
  const ids = itens.map((i) => i.peca_id);
  const { data: atuais, error: fetchErr } = await supabase
    .from("pecas")
    .select("id, nome, sku, preco_venda, estoque_atual, estoque_minimo")
    .in("id", ids);

  if (fetchErr) throw fetchErr;

  const byId = new Map((atuais ?? []).map((p: any) => [p.id, p]));
  for (const it of itens) {
    const p: any = byId.get(it.peca_id);
    if (!p) throw new Error(`Peça "${it.nome}" não encontrada no estoque.`);
    if (Number(p.estoque_atual) < it.quantidade) {
      throw new Error(
        `Estoque insuficiente para "${p.nome}": disponível ${p.estoque_atual}, solicitado ${it.quantidade}.`,
      );
    }
  }

  const alertas: PdvAlert[] = [];
  let subtotal = 0;

  for (const it of itens) {
    const p: any = byId.get(it.peca_id)!;
    const novoEstoque = Math.max(0, Number(p.estoque_atual) - it.quantidade);
    const { error: updErr } = await supabase
      .from("pecas")
      .update({ estoque_atual: novoEstoque })
      .eq("id", p.id);
    if (updErr) throw updErr;

    subtotal += Number(it.preco_unitario) * it.quantidade;

    if (novoEstoque <= 0) {
      await supabase.from("alertas_estoque").insert({
        oficina_id: oficinaId,
        peca_id: p.id,
        nivel: "zerado",
        estoque_atual: novoEstoque,
      });
      alertas.push({ peca_id: p.id, nome: p.nome, nivel: "zerado", estoque_atual: novoEstoque });
    } else if (novoEstoque <= Number(p.estoque_minimo ?? 0)) {
      await supabase.from("alertas_estoque").insert({
        oficina_id: oficinaId,
        peca_id: p.id,
        nivel: "baixo",
        estoque_atual: novoEstoque,
      });
      alertas.push({ peca_id: p.id, nome: p.nome, nivel: "baixo", estoque_atual: novoEstoque });
    }
  }

  const desc = Math.min(subtotal, Math.max(0, desconto || 0));
  const venda: PdvSaleRecord = {
    id: crypto.randomUUID(),
    cliente_id: clienteId ?? null,
    cliente_nome: clienteNome?.trim() || "Consumidor final",
    forma_pagamento: formaPagamento,
    subtotal,
    desconto: desc,
    total: Math.max(0, subtotal - desc),
    observacao: observacao?.trim() || null,
    created_at: new Date().toISOString(),
    itens: itens.map((it) => ({
      peca_id: it.peca_id,
      nome_peca: it.nome,
      sku: it.sku,
      quantidade: it.quantidade,
      preco_unitario: it.preco_unitario,
      subtotal: it.preco_unitario * it.quantidade,
    })),
    source: "local",
  };
  saveLocalPdvSale(oficinaId, venda);

  return { venda, alertas, persistedInCloud: false };
}
