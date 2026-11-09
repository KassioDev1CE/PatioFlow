import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { useState } from "react";
import { Paperclip, Upload, ExternalLink, Trash2, Download } from "lucide-react";
import { getOficinaId } from "@/lib/patio";
import { RequireRole } from "@/components/RequireRole";

export const Route = createFileRoute("/_authenticated/clientes/$id/anexos")({
  head: () => ({ meta: [
      { name: "description", content: "Documentos e evidências do cliente da oficina." },
      { property: "og:title", content: "Anexos do cliente — PatioFlow" },
      { property: "og:description", content: "Documentos e evidências do cliente da oficina." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },{ title: "Anexos do cliente — PatioFlow" }] }),
  component: () => (
    <RequireRole allow={["owner", "atendente"]}>
      <AnexosPage />
    </RequireRole>
  ),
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

  async function baixar(name: string) {
    const { data, error } = await supabase.storage
      .from("evidencias-oficina")
      .download(`clientes/${id}/${name}`);
    if (error || !data) return toast.error(error?.message ?? "Falha ao baixar");
    const url = URL.createObjectURL(data);
    const a = document.createElement("a");
    a.href = url; a.download = name.replace(/^\d+-/, "");
    document.body.appendChild(a); a.click(); a.remove();
    URL.revokeObjectURL(url);
  }

  function isImg(name: string) { return /\.(png|jpe?g|webp|gif|avif)$/i.test(name); }
  const [thumbs, setThumbs] = useState<Record<string, string>>({});
  async function ensureThumb(name: string) {
    if (thumbs[name]) return;
    const { data } = await supabase.storage.from("evidencias-oficina")
      .createSignedUrl(`clientes/${id}/${name}`, 60 * 60);
    if (data?.signedUrl) setThumbs((p) => ({ ...p, [name]: data.signedUrl }));
  }

  async function remover(name: string) {
    if (!confirm("Remover anexo?")) return;
    await supabase.storage.from("evidencias-oficina").remove([`clientes/${id}/${name}`]);
    refetch();
  }

  const imagens = anexos.filter((a: any) => isImg(a.name));
  const outros = anexos.filter((a: any) => !isImg(a.name));
  imagens.forEach((a: any) => ensureThumb(a.name));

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
            <div className="space-y-4">
              {imagens.length > 0 && (
                <div>
                  <div className="text-xs uppercase tracking-widest text-muted-foreground mb-2">Galeria ({imagens.length})</div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2">
                    {imagens.map((a: any) => (
                      <figure key={a.name} className="relative group border border-border rounded overflow-hidden">
                        {thumbs[a.name] ? (
                          <img src={thumbs[a.name]} alt={a.name} className="w-full h-28 object-cover cursor-zoom-in"
                               onClick={() => abrir(a.name)} />
                        ) : (
                          <div className="w-full h-28 bg-muted animate-pulse" />
                        )}
                        <div className="absolute inset-x-0 bottom-0 flex justify-between p-1 bg-black/50 opacity-0 group-hover:opacity-100 transition">
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-white" onClick={() => baixar(a.name)}>
                            <Download className="h-4 w-4" />
                          </Button>
                          <Button size="icon" variant="ghost" className="h-7 w-7 text-white" onClick={() => remover(a.name)}>
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </figure>
                    ))}
                  </div>
                </div>
              )}
              {outros.length > 0 && (
                <div>
                  <div className="text-xs uppercase tracking-widest text-muted-foreground mb-2">Documentos ({outros.length})</div>
                  <ul className="divide-y divide-border/40">
                    {outros.map((a: any) => (
                      <li key={a.name} className="flex items-center justify-between py-2 text-sm">
                        <span className="truncate">{a.name.replace(/^\d+-/, "")}</span>
                        <div className="flex gap-1 shrink-0">
                          <Button size="icon" variant="ghost" onClick={() => abrir(a.name)}><ExternalLink className="h-4 w-4" /></Button>
                          <Button size="icon" variant="ghost" onClick={() => baixar(a.name)}><Download className="h-4 w-4" /></Button>
                          <Button size="icon" variant="ghost" onClick={() => remover(a.name)}><Trash2 className="h-4 w-4" /></Button>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}