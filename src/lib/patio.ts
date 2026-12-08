import { supabase } from "@/integrations/supabase/client";

export const OS_STATUSES = [
  "Entrada",
  "Orçamento",
  "Em Execução",
  "Aguardando Peça",
  "Pronto",
  "Finalizado",
] as const;
export type OsStatus = (typeof OS_STATUSES)[number];

export function statusColor(pctLate: number): "ok" | "warn" | "late" {
  if (pctLate >= 1) return "late";
  if (pctLate >= 0.7) return "warn";
  return "ok";
}

export function computePct(statusUpdatedAt: string, limitMinutes: number) {
  const elapsed = (Date.now() - new Date(statusUpdatedAt).getTime()) / 60000;
  return elapsed / Math.max(1, limitMinutes);
}

export async function getOficinaId(): Promise<string> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) throw new Error("Não autenticado");
  const { data, error } = await supabase.from("profiles").select("oficina_id").eq("id", user.id).single();
  if (error) throw error;
  return data.oficina_id;
}

export async function uploadEvidence(file: File, subpath: string): Promise<string> {
  const oficinaId = await getOficinaId();
  const ext = file.name.split(".").pop() || "jpg";
  const path = `${oficinaId}/${subpath}-${crypto.randomUUID()}.${ext}`;
  const { error } = await supabase.storage.from("evidencias-oficina").upload(path, file);
  if (error) throw error;
  const { data } = await supabase.storage.from("evidencias-oficina").createSignedUrl(path, 60 * 60 * 24 * 365);
  return data?.signedUrl ?? path;
}

export function isMissingBackendObject(err: any): boolean {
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

/** Limpa alertas defasados quando uma peça volta a ter saldo positivo ou acima do mínimo. */
export async function limparAlertasAposReposicao(
  oficinaId: string,
  pecaId: string,
  novoEstoque: number,
  estoqueMinimo?: number | null,
): Promise<void> {
  if (novoEstoque <= 0) return;
  let query = supabase
    .from("alertas_estoque")
    .update({ lido: true })
    .eq("oficina_id", oficinaId)
    .eq("peca_id", pecaId)
    .eq("lido", false);

  if (novoEstoque <= Number(estoqueMinimo ?? 0)) {
    query = query.eq("nivel", "zerado");
  }
  await query;
}

/** Devolve quantidades de peças ao estoque e marca alertas defasados como lidos. */
export async function restaurarPecasNoEstoque(
  oficinaId: string,
  itens: Array<{ peca_id?: string | null; quantidade: number }>,
): Promise<void> {
  const pecaIds = Array.from(new Set(itens.map((i) => i.peca_id).filter(Boolean) as string[]));
  if (pecaIds.length === 0) return;

  const { data: pecas, error } = await supabase
    .from("pecas")
    .select("id, estoque_atual, estoque_minimo")
    .in("id", pecaIds);
  if (error) throw error;

  const byId = new Map((pecas ?? []).map((p: any) => [p.id, p]));
  for (const it of itens) {
    if (!it.peca_id) continue;
    const p: any = byId.get(it.peca_id);
    if (!p) continue;
    const novo = Number(p.estoque_atual ?? 0) + Number(it.quantidade ?? 1);
    p.estoque_atual = novo;
    const { error: updErr } = await supabase.from("pecas").update({ estoque_atual: novo }).eq("id", p.id);
    if (updErr) throw updErr;
    await limparAlertasAposReposicao(oficinaId, p.id, novo, p.estoque_minimo);
  }
}

/** Exclui uma OS verificando retorno real do banco (RLS) e devolve peças já baixadas ao estoque. */
export async function deleteOrdemServico(id: string): Promise<void> {
  const { error: rpcErr } = await (supabase as any).rpc("excluir_ordem_servico", { _os_id: id });
  if (!rpcErr) return;
  if (!isMissingBackendObject(rpcErr)) throw rpcErr;

  const oficinaId = await getOficinaId();
  const { data: itensBaixados } = await supabase
    .from("itens_orcamento")
    .select("peca_id, quantidade")
    .eq("os_id", id)
    .eq("baixado_estoque", true)
    .not("peca_id", "is", null);

  const { data, error } = await supabase
    .from("ordens_servico")
    .delete()
    .eq("id", id)
    .select("id");
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error("Sem permissão para excluir esta OS ou registro já removido.");
  }

  if (itensBaixados && itensBaixados.length > 0) {
    await restaurarPecasNoEstoque(oficinaId, itensBaixados);
  }
}

/** Exclui uma peça do estoque verificando retorno real do banco (RLS). */
export async function deletePeca(id: string): Promise<void> {
  const { data, error } = await supabase
    .from("pecas")
    .delete()
    .eq("id", id)
    .select("id");
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error("Sem permissão para excluir esta peça ou registro já removido.");
  }
}