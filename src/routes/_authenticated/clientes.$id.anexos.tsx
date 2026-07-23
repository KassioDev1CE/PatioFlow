import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { useState } from "react";
import { Paperclip, Upload, ExternalLink, Trash2 } from "lucide-react";
import { getOficinaId } from "@/lib/patio";

export const Route = createFileRoute("/_authenticated/clientes/$id/anexos")({
  head: () => ({ meta: [{ title: "Anexos do cliente — PatioFlow" }] }),
  component: AnexosPage,
});

function AnexosPage() {
  const { id } = Route.useParams();
  const [uploading, setUploading] = useState(false);

  const { data: cliente } = useQuery({
    queryKey: ["cliente", id],
    queryFn: async () => (await supabase.from("clientes").select("nome, whatsapp").eq("id", id).single()).data,
  });

  const { data: anexos = [], refetch } = useQuery({
    queryKey: ["cliente-anexos", id],
    queryFn: async () => {
      const { data } = await supabase.storage
        .from("evidencias-oficina")
        .list(`clientes/${id}`, { limit: 200, sortBy: { column: "created_at", order: "desc" } });
      return data ?? [];
    },
  });

  async function upload(file: File | null) {
    if (!file) return;
    setUploading(true);
    try {
      const oficina_id = await getOficinaId();
      const key = `clientes/${id}/${Date.now()}-${file.name}`;
      const { error } = await supabase.storage
        .from("evidencias-oficina")
        .upload(key, file, { upsert: false, metadata: { oficina_id } as any });
      if (error) throw error;
      toast.success("Anexo enviado");
      refetch();
    } catch (e: any) { toast.error(e.message); } finally { setUploading(false); }
  }

  async function abrir(name: string) {
    const { data } = await supabase.storage.from("evidencias-oficina").createSignedUrl(`clientes/${id}/${name}`, 60);
    if (data?.signedUrl) window.open(data.signedUrl, "_blank");
  }

  async function remover(name: string) {
    if (!confirm("Remover anexo?")) return;
    await supabase.storage.from("evidencias-oficina").remove([`clientes/${id}/${name}`]);
    refetch();
  }

  return (
    <div className="p-4 sm:p-6 max-w-4xl space-y-4">
      <div>
        <Link to="/clientes/$id" params={{ id }} className="text-xs text-muted-foreground hover:text-foreground">← Voltar ao cliente</Link>
        <h1 className="text-3xl font-bold mt-1" style={{ fontFamily: "Sora, sans-serif" }}>Anexos</h1>
        {cliente && <p className="text-muted-foreground">{cliente.nome} · {cliente.whatsapp}</p>}
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle className="flex items-center gap-2"><Paperclip className="h-4 w-4" /> {anexos.length} arquivo(s)</CardTitle>
          <label>
            <Button size="sm" asChild disabled={uploading}>
              <span><Upload className="h-4 w-4 mr-1" /> {uploading ? "Enviando..." : "Adicionar"}</span>
            </Button>
            <Input type="file" className="hidden" onChange={(e) => upload(e.target.files?.[0] ?? null)} />
          </label>
        </CardHeader>
        <CardContent>
          {anexos.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhum anexo. Envie documentos, comprovantes e orçamentos externos.</p>
          ) : (
            <ul className="divide-y divide-border/40">
              {anexos.map((a: any) => (
                <li key={a.name} className="flex items-center justify-between py-2 text-sm">
                  <span className="truncate">{a.name.replace(/^\d+-/, "")}</span>
                  <div className="flex gap-1 shrink-0">
                    <Button size="icon" variant="ghost" onClick={() => abrir(a.name)}><ExternalLink className="h-4 w-4" /></Button>
                    <Button size="icon" variant="ghost" onClick={() => remover(a.name)}><Trash2 className="h-4 w-4" /></Button>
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