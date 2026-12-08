import { supabase } from "@/integrations/supabase/client";
import { getOficinaId, isMissingBackendObject, restaurarPecasNoEstoque } from "@/lib/patio";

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

function writeLocalPdvSales(oficinaId: string, sales: PdvSaleRecord[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(localKey(oficinaId), JSON.stringify(sales.slice(0, 100)));
  } catch {}
}

function saveLocalPdvSale(oficinaId: string, sale: PdvSaleRecord) {
  const prev = loadLocalPdvSales(oficinaId);
  writeLocalPdvSales(oficinaId, [sale, ...prev]);
}

async function registrarAlertaEstoqueSeNecessario(
  oficinaId: string,
  peca: { id: string; nome: string; estoque_minimo?: number | null },
  novoEstoque: number,
  alertas: PdvAlert[],
) {
  const min = Number(peca.estoque_minimo ?? 0);
  if (novoEstoque <= 0) {
    await supabase.from("alertas_estoque").insert({
      oficina_id: oficinaId,
      peca_id: peca.id,
      nivel: "zerado",
      estoque_atual: novoEstoque,
    });
    alertas.push({ peca_id: peca.id, nome: peca.nome, nivel: "zerado", estoque_atual: novoEstoque });
  } else if (novoEstoque <= min) {
    await supabase.from("alertas_estoque").insert({
      oficina_id: oficinaId,
      peca_id: peca.id,
      nivel: "baixo",
      estoque_atual: novoEstoque,
    });
    alertas.push({ peca_id: peca.id, nome: peca.nome, nivel: "baixo", estoque_atual: novoEstoque });
  } else {
    await supabase
      .from("alertas_estoque")
      .update({ lido: true })
      .eq("oficina_id", oficinaId)
      .eq("peca_id", peca.id)
      .eq("lido", false);
  }
}

async function baixarItensDoEstoqueFallback(oficinaId: string, itens: PdvCartItem[]) {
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
    p.estoque_atual = novoEstoque;

    subtotal += Number(it.preco_unitario) * it.quantidade;
    await registrarAlertaEstoqueSeNecessario(oficinaId, p, novoEstoque, alertas);
  }

  return { subtotal, alertas };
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

  const oficinaId = await getOficinaId();
  const { subtotal, alertas } = await baixarItensDoEstoqueFallback(oficinaId, itens);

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

export async function excluirVendaPdv(venda: PdvSaleRecord): Promise<void> {
  const oficinaId = await getOficinaId();

  if (venda.source !== "local") {
    const { error: rpcErr } = await (supabase as any).rpc("excluir_venda_pdv", {
      _venda_id: venda.id,
    });
    if (!rpcErr) return;
    if (!isMissingBackendObject(rpcErr)) throw rpcErr;

    // Fallback se a migração 20261208182000 ainda não rodou no banco:
    // exclui venda (owner tem DELETE em vendas_pdv) e devolve peças ao estoque.
    const { data: deleted, error: delErr } = await (supabase as any)
      .from("vendas_pdv")
      .delete()
      .eq("id", venda.id)
      .select("id");
    if (delErr) throw delErr;
    if (!deleted || deleted.length === 0) {
      throw new Error("Sem permissão para excluir esta venda ou registro já removido.");
    }
    await restaurarPecasNoEstoque(oficinaId, venda.itens);
    return;
  }

  await restaurarPecasNoEstoque(oficinaId, venda.itens);
  const rest = loadLocalPdvSales(oficinaId).filter((s) => s.id !== venda.id);
  writeLocalPdvSales(oficinaId, rest);
}

export async function editarVendaPdv(params: {
  vendaOriginal: PdvSaleRecord;
  clienteId?: string | null;
  clienteNome?: string;
  formaPagamento: string;
  desconto: number;
  observacao?: string;
  itens: PdvCartItem[];
}): Promise<{ venda: PdvSaleRecord; alertas: PdvAlert[] }> {
  const { vendaOriginal, clienteId, clienteNome, formaPagamento, desconto, observacao, itens } = params;
  if (!itens.length) throw new Error("A venda precisa ter ao menos uma peça.");

  const payloadItens = itens.map((it) => ({
    peca_id: it.peca_id,
    quantidade: it.quantidade,
    preco_unitario: it.preco_unitario,
  }));

  if (vendaOriginal.source !== "local") {
    const { data: rpcRes, error: rpcErr } = await (supabase as any).rpc("editar_venda_pdv", {
      _venda_id: vendaOriginal.id,
      _cliente_id: clienteId || null,
      _cliente_nome: clienteNome?.trim() || "Consumidor final",
      _forma_pagamento: formaPagamento,
      _desconto: Math.max(0, desconto || 0),
      _observacao: observacao?.trim() || null,
      _itens: payloadItens,
    });

    if (!rpcErr && rpcRes) {
      return {
        venda: {
          ...vendaOriginal,
          cliente_id: clienteId ?? null,
          cliente_nome: clienteNome?.trim() || "Consumidor final",
          forma_pagamento: formaPagamento,
          subtotal: Number(rpcRes.subtotal ?? 0),
          desconto: Number(rpcRes.desconto ?? 0),
          total: Number(rpcRes.total ?? 0),
          observacao: observacao?.trim() || null,
          itens: itens.map((it) => ({
            peca_id: it.peca_id,
            nome_peca: it.nome,
            sku: it.sku,
            quantidade: it.quantidade,
            preco_unitario: it.preco_unitario,
            subtotal: it.preco_unitario * it.quantidade,
          })),
          source: "cloud",
        },
        alertas: (rpcRes.alertas ?? []) as PdvAlert[],
      };
    }

    if (rpcErr && !isMissingBackendObject(rpcErr)) {
      throw rpcErr;
    }

    // Fallback se editar_venda_pdv ainda não existir no banco:
    // estorna + recria via registrar_venda_pdv quando o usuário tiver permissão DELETE.
    await excluirVendaPdv(vendaOriginal);
    try {
      const { venda, alertas } = await registrarVendaPdv({
        clienteId,
        clienteNome,
        formaPagamento,
        desconto,
        observacao,
        itens,
      });
      return { venda, alertas };
    } catch (err) {
      throw err;
    }
  }

  const oficinaId = await getOficinaId();
  await restaurarPecasNoEstoque(oficinaId, vendaOriginal.itens);
  const { subtotal, alertas } = await baixarItensDoEstoqueFallback(oficinaId, itens);
  const desc = Math.min(subtotal, Math.max(0, desconto || 0));
  const updated: PdvSaleRecord = {
    ...vendaOriginal,
    cliente_id: clienteId ?? null,
    cliente_nome: clienteNome?.trim() || "Consumidor final",
    forma_pagamento: formaPagamento,
    subtotal,
    desconto: desc,
    total: Math.max(0, subtotal - desc),
    observacao: observacao?.trim() || null,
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
  const nextList = loadLocalPdvSales(oficinaId).map((s) => (s.id === updated.id ? updated : s));
  writeLocalPdvSales(oficinaId, nextList);
  return { venda: updated, alertas };
}
