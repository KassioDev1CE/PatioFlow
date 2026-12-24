import { RequireRole } from "@/components/RequireRole";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { useState } from "react";
import { Paperclip, Upload, ExternalLink, Trash2, Car, FolderOpen, History } from "lucide-react";
import { getOficinaId } from "@/lib/patio";
import { VehiclePlate } from "@/components/VehiclePlate";

export const Route = createFileRoute("/_authenticated/clientes/$id")({
  head: () => ({ meta: [
      { name: "description", content: "Cadastro e histórico do cliente da oficina." },
      { property: "og:title", content: "Cliente — PatioFlow" },
      { property: "og:description", content: "Cadastro e histórico do cliente da oficina." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },{ title: "Cliente — PatioFlow" }] }),
  component: () => (
    <RequireRole allow={["owner", "atendente"]}>
      <ClienteDetail />
    </RequireRole>
  ),
});

function ClienteDetail() {
  const { id } = Route.useParams();
  const qc = useQueryClient();
  const [uploading, setUploading] = useState(false);

  const { data: cliente } = useQuery({
    queryKey: ["cliente", id],
    queryFn: async () => (await supabase.from("clientes").select("*").eq("id", id).single()).data,
  });

  const { data: veiculos = [] } = useQuery({
    queryKey: ["cliente-veiculos", id],
    queryFn: async () => (await supabase.from("veiculos").select("*, ordens_servico(id, status, created_at, tempo_limite_minutos)").eq("cliente_id", id)).data ?? [],
  });

  const { data: anexos = [], refetch: refetchAnexos } = useQuery({
    queryKey: ["cliente-anexos", id],
    queryFn: async () => {
      const { data } = await supabase.storage.from("evidencias-oficina").list(`clientes/${id}`, { limit: 100, sortBy: { column: "created_at", order: "desc" } });
      return data ?? [];
    },
  });

  async function uploadAnexo(file: File | null) {
    if (!file) return;
    setUploading(true);
    try {
      const oficina_id = await getOficinaId();
      const key = `clientes/${id}/${Date.now()}-${file.name}`;
      const { error } = await supabase.storage.from("evidencias-oficina").upload(key, file, { upsert: false, metadata: { oficina_id } as any });
      if (error) throw error;
      toast.success("Anexo enviado");
      refetchAnexos();
    } catch (e: any) { toast.error(e.message); }
    finally { setUploading(false); }
  }

  async function signedUrl(name: string) {
    const { data } = await supabase.storage.from("evidencias-oficina").createSignedUrl(`clientes/${id}/${name}`, 60);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
  }

  async function removeAnexo(name: string) {
    if (!confirm("Remover anexo?")) return;
    await supabase.storage.from("evidencias-oficina").remove([`clientes/${id}/${name}`]);
    refetchAnexos();
  }

  async function updateCredito(status_credito: string) {
    await supabase.from("clientes").update({ status_credito }).eq("id", id);
    qc.invalidateQueries({ queryKey: ["cliente", id] });
  }

  if (!cliente) return <div className="p-4 sm:p-6">Carregando...</div>;

  return (
    <div className="p-4 sm:p-6 max-w-5xl space-y-4">
      <div>
        <Link to="/clientes" className="text-xs text-muted-foreground hover:text-foreground">← Voltar</Link>
        <h1 className="text-3xl font-bold mt-1" style={{ fontFamily: "Sora, sans-serif" }}>{cliente.nome}</h1>
        <p className="text-muted-foreground">{cliente.whatsapp}</p>
      </div>

      <Card>
        <CardHeader><CardTitle>Dados & Crédito</CardTitle></CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div><Label className="text-xs">Status de crédito</Label><div className="mt-1"><Badge>{cliente.status_credito}</Badge></div></div>
          <div className="flex gap-2 flex-wrap items-end">
            <Button size="sm" variant="outline" onClick={() => updateCredito("Apenas À Vista")}>À Vista</Button>
            <Button size="sm" variant="outline" onClick={() => updateCredito("Liberado para A Prazo")}>Liberar prazo</Button>
            <Button size="sm" variant="destructive" onClick={() => updateCredito("Bloqueado")}>Bloquear</Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Car className="h-4 w-4" /> Veículos & Histórico</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          {veiculos.length === 0 && <p className="text-sm text-muted-foreground">Nenhum veículo.</p>}
          {veiculos.map((v: any) => (
            <div key={v.id} className="border border-border rounded-lg p-3.5 bg-surface-subtle/50">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <VehiclePlate placa={v.placa} />
                  <span className="font-medium text-sm">{v.modelo} {v.ano ? `(${v.ano})` : ""}</span>
                </div>
                <Button asChild size="sm" variant="outline" className="h-7 text-xs gap-1">
                  <Link to="/prontuario/$placa" params={{ placa: String(v.placa).toUpperCase().replace(/[^A-Z0-9]/g, "") }}>
                    <History className="h-3.5 w-3.5" /> Prontuário
                  </Link>
                </Button>
              </div>
              {(v.ordens_servico ?? []).length === 0 ? (
                <p className="text-xs text-muted-foreground mt-1">Sem OS registradas.</p>
              ) : (
                <ul className="mt-2 space-y-1">
                  {v.ordens_servico.map((o: any) => (
                    <li key={o.id} className="flex items-center justify-between text-sm">
                      <Link to="/os/$id" params={{ id: o.id }} className="hover:underline">
                        {new Date(o.created_at).toLocaleDateString("pt-BR")} — {o.status}
                      </Link>
                      <Badge variant="secondary" className="text-[10px]">{o.status}</Badge>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="flex items-center gap-2"><Paperclip className="h-4 w-4" /> Anexos</CardTitle>
          <div className="flex items-center gap-2">
            <Link to="/clientes/$id/anexos" params={{ id }}>
              <Button size="sm" variant="outline"><FolderOpen className="h-4 w-4 mr-1" /> Ver todos</Button>
            </Link>
            <label>
            <Button size="sm" asChild disabled={uploading}>
              <span><Upload className="h-4 w-4 mr-1" /> {uploading ? "Enviando..." : "Adicionar"}</span>
            </Button>
            <Input type="file" className="hidden" onChange={(e) => uploadAnexo(e.target.files?.[0] ?? null)} />
            </label>
          </div>
        </CardHeader>
        <CardContent>
          {anexos.length === 0 ? (
            <p className="text-sm text-muted-foreground">Sem anexos. Documentos, orçamentos externos e comprovantes aparecem aqui.</p>
          ) : (
            <ul className="space-y-1">
              {anexos.map((a: any) => (
                <li key={a.name} className="flex items-center justify-between text-sm border-b border-border/40 py-2 last:border-0">
                  <span className="truncate">{a.name.replace(/^\d+-/, "")}</span>
                  <div className="flex gap-1 shrink-0">
                    <Button size="icon" variant="ghost" onClick={() => signedUrl(a.name)}><ExternalLink className="h-4 w-4" /></Button>
                    <Button size="icon" variant="ghost" onClick={() => removeAnexo(a.name)}><Trash2 className="h-4 w-4" /></Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}