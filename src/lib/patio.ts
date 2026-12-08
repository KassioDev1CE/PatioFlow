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

/** Exclui uma OS verificando retorno real do banco (RLS). */
export async function deleteOrdemServico(id: string): Promise<void> {
  const { data, error } = await supabase
    .from("ordens_servico")
    .delete()
    .eq("id", id)
    .select("id");
  if (error) throw error;
  if (!data || data.length === 0) {
    throw new Error("Sem permissão para excluir esta OS ou registro já removido.");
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