import { supabase } from "@/integrations/supabase/client";
import { getOficinaId, isMissingBackendObject } from "@/lib/patio";

export function normalizePlaca(placa?: string | null): string {
  return String(placa ?? "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
}

export function isValidPlaca(placa?: string | null): boolean {
  return /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(normalizePlaca(placa));
}

export interface VeiculoMetaLocal {
  marca?: string;
  cor?: string;
}

export interface OwnershipTransferRecord {
  id: string;
  placa: string;
  cliente_anterior_id?: string | null;
  cliente_anterior_nome?: string | null;
  cliente_novo_id?: string | null;
  cliente_novo_nome: string;
  quilometragem_transferencia?: number | null;
  observacao?: string | null;
  created_at: string;
  source?: "cloud" | "local";
}

export interface VeiculoFicha {
  id: string;
  placa: string;
  marca: string;
  modelo: string;
  ano: number | null;
  cor: string;
  quilometragem: number | null;
  cliente_id: string;
  cliente_nome: string;
  cliente_whatsapp: string;
  created_at: string;
}

export interface ProntuarioOsItem {
  id: string;
  nome_item: string;
  valor: number;
  quantidade: number;
  status_item: string;
  peca_id?: string | null;
  foto_antiga_url?: string | null;
  foto_nova_url?: string | null;
}

export interface ProntuarioOsEntry {
  id: string;
  status: string;
  created_at: string;
  status_updated_at: string;
  sintomas: string | null;
  avarias_texto: string | null;
  resumo_ia: string | null;
  quilometragem_os: number | null;
  cliente_nome_na_epoca: string;
  cliente_id_na_epoca: string | null;
  itens: ProntuarioOsItem[];
  total_aprovado: number;
  total_orcado: number;
  servicos_count: number;
  pecas_count: number;
}

export interface VeiculoProntuario {
  placa: string;
  veiculo: VeiculoFicha | null;
  ordens: ProntuarioOsEntry[];
  transferencias: OwnershipTransferRecord[];
  total_passagens: number;
  total_investido: number;
  ultima_passagem: string | null;
  maior_km: number | null;
}

// ==================== Fallback local para colunas/tabelas pré-migration ====================

function metaKey(oficinaId: string) {
  return `patioflow-veiculos-meta-${oficinaId}`;
}
function osSnapKey(oficinaId: string) {
  return `patioflow-os-veiculo-snap-${oficinaId}`;
}
function transferKey(oficinaId: string) {
  return `patioflow-veiculos-transfers-${oficinaId}`;
}

function readJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignora falha de quota/acesso ao localStorage
  }
}

function isMissingColumnError(err: any): boolean {
  const code = String(err?.code ?? "");
  const msg = String(err?.message ?? "").toLowerCase();
  return code === "42703" || code === "PGRST204" || (msg.includes("column") && msg.includes("does not exist"));
}

export async function saveVeiculoMetaLocal(oficinaId: string, placa: string, meta: VeiculoMetaLocal) {
  const p = normalizePlaca(placa);
  const all = readJson<Record<string, VeiculoMetaLocal>>(metaKey(oficinaId), {});
  all[p] = {
    marca: meta.marca?.trim() || all[p]?.marca || "",
    cor: meta.cor?.trim() || all[p]?.cor || "",
  };
  writeJson(metaKey(oficinaId), all);
}

export function getVeiculoMetaLocal(oficinaId: string, placa: string): VeiculoMetaLocal {
  const all = readJson<Record<string, VeiculoMetaLocal>>(metaKey(oficinaId), {});
  return all[normalizePlaca(placa)] ?? {};
}

export function saveOsSnapshotLocal(
  oficinaId: string,
  osId: string,
  snap: { km?: number | null; cliente_id?: string | null; cliente_nome?: string | null },
) {
  const all = readJson<Record<string, { km?: number | null; cliente_id?: string | null; cliente_nome?: string | null }>>(
    osSnapKey(oficinaId),
    {},
  );
  all[osId] = snap;
  writeJson(osSnapKey(oficinaId), all);
}

function getOsSnapshotLocal(oficinaId: string, osId: string) {
  const all = readJson<Record<string, { km?: number | null; cliente_id?: string | null; cliente_nome?: string | null }>>(
    osSnapKey(oficinaId),
    {},
  );
  return all[osId] ?? null;
}

export async function registrarTransferenciaProprietario(params: {
  oficinaId: string;
  veiculoId: string;
  placa: string;
  clienteAnteriorId: string;
  clienteAnteriorNome: string;
  clienteNovoId: string;
  clienteNovoNome: string;
  km?: number | null;
  observacao?: string | null;
}) {
  const placaNorm = normalizePlaca(params.placa);
  const { data: userRes } = await supabase.auth.getUser();

  const { error } = await (supabase as any).from("veiculo_proprietarios_historico").insert({
    oficina_id: params.oficinaId,
    veiculo_id: params.veiculoId,
    placa: placaNorm,
    cliente_anterior_id: params.clienteAnteriorId,
    cliente_anterior_nome: params.clienteAnteriorNome,
    cliente_novo_id: params.clienteNovoId,
    cliente_novo_nome: params.clienteNovoNome,
    quilometragem_transferencia: params.km ?? null,
    observacao: params.observacao ?? "Transferência registrada na abertura de OS",
    registrado_por: userRes.user?.id ?? null,
  });

  if (error) {
    if (isMissingBackendObject(error)) {
      const prev = readJson<OwnershipTransferRecord[]>(transferKey(params.oficinaId), []);
      const rec: OwnershipTransferRecord = {
        id: crypto.randomUUID(),
        placa: placaNorm,
        cliente_anterior_id: params.clienteAnteriorId,
        cliente_anterior_nome: params.clienteAnteriorNome,
        cliente_novo_id: params.clienteNovoId,
        cliente_novo_nome: params.clienteNovoNome,
        quilometragem_transferencia: params.km ?? null,
        observacao: params.observacao ?? "Transferência registrada na abertura de OS",
        created_at: new Date().toISOString(),
        source: "local",
      };
      writeJson(transferKey(params.oficinaId), [rec, ...prev].slice(0, 300));
      return;
    }
    throw error;
  }
}

export async function upsertVeiculoComMeta(params: {
  oficinaId: string;
  clienteId: string;
  placa: string;
  marca?: string;
  modelo: string;
  ano?: number | null;
  cor?: string;
  km?: number | null;
}): Promise<{ id: string }> {
  const placaNorm = normalizePlaca(params.placa);
  await saveVeiculoMetaLocal(params.oficinaId, placaNorm, { marca: params.marca, cor: params.cor });

  const fullPayload = {
    oficina_id: params.oficinaId,
    cliente_id: params.clienteId,
    placa: placaNorm,
    marca: params.marca?.trim() || null,
    modelo: params.modelo.trim(),
    ano: params.ano ?? null,
    cor: params.cor?.trim() || null,
    quilometragem: params.km ?? null,
  };

  const { data, error } = await (supabase as any)
    .from("veiculos")
    .upsert(fullPayload, { onConflict: "oficina_id,placa" })
    .select("id")
    .single();

  if (!error && data) return { id: data.id };

  if (isMissingColumnError(error)) {
    const { data: fallbackData, error: fbErr } = await supabase
      .from("veiculos")
      .upsert(
        {
          oficina_id: params.oficinaId,
          cliente_id: params.clienteId,
          placa: placaNorm,
          modelo: params.modelo.trim(),
          ano: params.ano ?? null,
          quilometragem: params.km ?? null,
        },
        { onConflict: "oficina_id,placa" },
      )
      .select("id")
      .single();
    if (fbErr) throw fbErr;
    return { id: fallbackData.id };
  }

  throw error;
}

export async function insertOsComSnapshot(params: {
  oficinaId: string;
  veiculoId: string;
  sintomas: string | null;
  tempoLimiteMinutos: number;
  km?: number | null;
  clienteId: string;
  clienteNome: string;
}): Promise<{ id: string }> {
  const { data, error } = await (supabase as any)
    .from("ordens_servico")
    .insert({
      oficina_id: params.oficinaId,
      veiculo_id: params.veiculoId,
      sintomas: params.sintomas,
      tempo_limite_minutos: params.tempoLimiteMinutos,
      quilometragem_os: params.km ?? null,
      cliente_id_na_epoca: params.clienteId,
      cliente_nome_na_epoca: params.clienteNome,
    })
    .select("id")
    .single();

  if (!error && data) {
    saveOsSnapshotLocal(params.oficinaId, data.id, {
      km: params.km ?? null,
      cliente_id: params.clienteId,
      cliente_nome: params.clienteNome,
    });
    return { id: data.id };
  }

  if (isMissingColumnError(error)) {
    const { data: fb, error: fbErr } = await supabase
      .from("ordens_servico")
      .insert({
        oficina_id: params.oficinaId,
        veiculo_id: params.veiculoId,
        sintomas: params.sintomas,
        tempo_limite_minutos: params.tempoLimiteMinutos,
      })
      .select("id")
      .single();
    if (fbErr) throw fbErr;
    saveOsSnapshotLocal(params.oficinaId, fb.id, {
      km: params.km ?? null,
      cliente_id: params.clienteId,
      cliente_nome: params.clienteNome,
    });
    return { id: fb.id };
  }

  throw error;
}

/** Busca o veículo e todo o seu prontuário pela PLACA (independente do dono atual). */
export async function buscarProntuarioPorPlaca(rawPlaca: string): Promise<VeiculoProntuario> {
  const placa = normalizePlaca(rawPlaca);
  if (!placa) {
    return {
      placa: "",
      veiculo: null,
      ordens: [],
      transferencias: [],
      total_passagens: 0,
      total_investido: 0,
      ultima_passagem: null,
      maior_km: null,
    };
  }

  const oficinaId = await getOficinaId();
  const localMeta = getVeiculoMetaLocal(oficinaId, placa);

  const { data: veiculosRows, error: vErr } = await supabase
    .from("veiculos")
    .select("*, clientes(id, nome, whatsapp)")
    .eq("oficina_id", oficinaId)
    .ilike("placa", placa)
    .order("created_at", { ascending: false });

  if (vErr) throw vErr;

  const rows = (veiculosRows ?? []) as any[];
  const mainRow = rows[0] ?? null;

  const veiculo: VeiculoFicha | null = mainRow
    ? {
        id: mainRow.id,
        placa: normalizePlaca(mainRow.placa),
        marca: mainRow.marca || localMeta.marca || "",
        modelo: mainRow.modelo || "",
        ano: mainRow.ano ? Number(mainRow.ano) : null,
        cor: mainRow.cor || localMeta.cor || "",
        quilometragem: mainRow.quilometragem != null ? Number(mainRow.quilometragem) : null,
        cliente_id: mainRow.cliente_id,
        cliente_nome: mainRow.clientes?.nome ?? "Cliente",
        cliente_whatsapp: mainRow.clientes?.whatsapp ?? "",
        created_at: mainRow.created_at,
      }
    : null;

  // Agrega TODAS as OS de TODOS os registros que tenham esta mesma placa
  const veiculoIds = rows.map((r) => r.id);
  const donoPorVeiculoId = new Map<string, { id: string; nome: string }>();
  for (const r of rows) {
    donoPorVeiculoId.set(r.id, { id: r.cliente_id, nome: r.clientes?.nome ?? "Cliente" });
  }

  let ordens: ProntuarioOsEntry[] = [];
  if (veiculoIds.length > 0) {
    const { data: osRows, error: osErr } = await supabase
      .from("ordens_servico")
      .select("*, itens_orcamento(id, nome_item, valor, quantidade, status_item, peca_id, foto_antiga_url, foto_nova_url)")
      .in("veiculo_id", veiculoIds)
      .order("created_at", { ascending: false });

    if (osErr) throw osErr;

    ordens = ((osRows ?? []) as any[]).map((o) => {
      const snap = getOsSnapshotLocal(oficinaId, o.id);
      const donoFallback = donoPorVeiculoId.get(o.veiculo_id);
      const itens: ProntuarioOsItem[] = (o.itens_orcamento ?? []).map((it: any) => ({
        id: it.id,
        nome_item: it.nome_item,
        valor: Number(it.valor ?? 0),
        quantidade: Number(it.quantidade ?? 1),
        status_item: it.status_item,
        peca_id: it.peca_id,
        foto_antiga_url: it.foto_antiga_url,
        foto_nova_url: it.foto_nova_url,
      }));
      const aprovados = itens.filter((i) => i.status_item === "Aprovado");
      const total_aprovado = aprovados.reduce((s, i) => s + i.valor, 0);
      const total_orcado = itens.reduce((s, i) => s + i.valor, 0);
      const pecas_count = itens.filter((i) => Boolean(i.peca_id || i.foto_antiga_url || i.foto_nova_url)).length;
      const servicos_count = itens.length - pecas_count;

      return {
        id: o.id,
        status: o.status,
        created_at: o.created_at,
        status_updated_at: o.status_updated_at,
        sintomas: o.sintomas,
        avarias_texto: o.avarias_texto,
        resumo_ia: o.resumo_ia,
        quilometragem_os: o.quilometragem_os ?? snap?.km ?? null,
        cliente_nome_na_epoca: o.cliente_nome_na_epoca ?? snap?.cliente_nome ?? donoFallback?.nome ?? "Cliente",
        cliente_id_na_epoca: o.cliente_id_na_epoca ?? snap?.cliente_id ?? donoFallback?.id ?? null,
        itens,
        total_aprovado,
        total_orcado,
        servicos_count,
        pecas_count,
      };
    });
  }

  // Histórico de transferências de proprietário
  let transferencias: OwnershipTransferRecord[] = [];
  const { data: trRows, error: trErr } = await (supabase as any)
    .from("veiculo_proprietarios_historico")
    .select("*")
    .eq("oficina_id", oficinaId)
    .ilike("placa", placa)
    .order("created_at", { ascending: false });

  if (trErr) {
    if (isMissingBackendObject(trErr)) {
      transferencias = readJson<OwnershipTransferRecord[]>(transferKey(oficinaId), []).filter(
        (t) => normalizePlaca(t.placa) === placa,
      );
    } else {
      throw trErr;
    }
  } else {
    transferencias = (trRows ?? []).map((t: any) => ({ ...t, source: "cloud" }));
  }

  const total_investido = ordens.reduce((s, o) => s + o.total_aprovado, 0);
  const kmValues = [
    ...(veiculo?.quilometragem != null ? [veiculo.quilometragem] : []),
    ...ordens.map((o) => o.quilometragem_os).filter((k): k is number => k != null),
  ];
  const maior_km = kmValues.length > 0 ? Math.max(...kmValues) : null;

  return {
    placa,
    veiculo,
    ordens,
    transferencias,
    total_passagens: ordens.length,
    total_investido,
    ultima_passagem: ordens[0]?.created_at ?? null,
    maior_km,
  };
}

export async function listarVeiculosComResumo() {
  const oficinaId = await getOficinaId();
  const { data, error } = await supabase
    .from("veiculos")
    .select("*, clientes(id, nome), ordens_servico(id, created_at, status)")
    .eq("oficina_id", oficinaId)
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) throw error;

  const metaAll = readJson<Record<string, VeiculoMetaLocal>>(metaKey(oficinaId), {});

  // Agrupa por placa normalizada (quem tem ficha é o carro!)
  const map = new Map<
    string,
    {
      placa: string;
      marca: string;
      modelo: string;
      ano: number | null;
      cor: string;
      quilometragem: number | null;
      cliente_nome: string;
      passagens: number;
      ultima_passagem: string | null;
    }
  >();

  for (const r of (data ?? []) as any[]) {
    const p = normalizePlaca(r.placa);
    const meta = metaAll[p] ?? {};
    const osList = (r.ordens_servico ?? []) as any[];
    const ultima = osList
      .map((o) => o.created_at)
      .sort()
      .reverse()[0] ?? null;

    const existing = map.get(p);
    if (!existing) {
      map.set(p, {
        placa: p,
        marca: r.marca || meta.marca || "",
        modelo: r.modelo || "",
        ano: r.ano ? Number(r.ano) : null,
        cor: r.cor || meta.cor || "",
        quilometragem: r.quilometragem != null ? Number(r.quilometragem) : null,
        cliente_nome: r.clientes?.nome ?? "Cliente",
        passagens: osList.length,
        ultima_passagem: ultima,
      });
    } else {
      existing.passagens += osList.length;
      if (ultima && (!existing.ultima_passagem || ultima > existing.ultima_passagem)) {
        existing.ultima_passagem = ultima;
      }
      if (r.quilometragem != null && (!existing.quilometragem || r.quilometragem > existing.quilometragem)) {
        existing.quilometragem = Number(r.quilometragem);
      }
    }
  }

  return Array.from(map.values()).sort((a, b) =>
    (b.ultima_passagem ?? "").localeCompare(a.ultima_passagem ?? ""),
  );
}
