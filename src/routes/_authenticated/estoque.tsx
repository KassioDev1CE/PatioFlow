import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getOficinaId } from "@/lib/patio";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useState } from "react";
import { AlertTriangle, Package, Plus, Search, Upload } from "lucide-react";
import { BarcodeScannerButton, generateSku } from "@/components/BarcodeScanner";
import { useSession } from "@/lib/session";
import { Lock } from "lucide-react";

export const Route = createFileRoute("/_authenticated/estoque")({
  head: () => ({
    meta: [
      { property: "og:title", content: "Estoque — PatioFlow" },
      { property: "og:description", content: "Controle de peças e alertas de estoque baixo." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Estoque — PatioFlow" },
      { name: "description", content: "Controle de peças e alertas de estoque baixo." },
    ],
  }),
  component: Estoque,
});

function Estoque() {
  const qc = useQueryClient();
  const { data: me } = useSession();
  const readOnly = me?.role === "mecanico";
  const [form, setForm] = useState({ nome: "", sku: "", codigo_barras: "", preco_venda: "", custo: "", estoque_atual: "", estoque_minimo: "" });
  const [busca, setBusca] = useState("");

  const { data: pecas = [] } = useQuery({
    queryKey: ["pecas"],
    queryFn: async () => (await supabase.from("pecas").select("*").order("nome")).data ?? [],
  });

  const pecasFiltradas = (pecas as any[]).filter((p: any) => {
    if (!busca.trim()) return true;
    const q = busca.toLowerCase();
    return (
      p.nome?.toLowerCase().includes(q) ||
      p.sku?.toLowerCase().includes(q) ||
      p.codigo_barras?.toLowerCase().includes(q)
    );
  });

  const { data: alertas = [] } = useQuery({
    queryKey: ["alertas-estoque"],
    queryFn: async () =>
      (await supabase.from("alertas_estoque").select("*, pecas(nome, sku)").eq("lido", false).order("created_at", { ascending: false })).data ?? [],
  });

  async function addPeca() {
    if (readOnly) return toast.error("Somente atendente e dono podem cadastrar peças");
    if (!form.nome) return toast.error("Nome obrigatório");
    const oficina_id = await getOficinaId();
    const sku = form.sku?.trim() || generateSku();
    const { error } = await supabase.from("pecas").insert({
      oficina_id,
      nome: form.nome,
      sku,
      codigo_barras: form.codigo_barras?.trim() || null,
      preco_venda: +form.preco_venda || 0,
      custo: +form.custo || 0,
      estoque_atual: +form.estoque_atual || 0,
      estoque_minimo: +form.estoque_minimo || 0,
    });
    if (error) return toast.error(error.message);
    setForm({ nome: "", sku: "", codigo_barras: "", preco_venda: "", custo: "", estoque_atual: "", estoque_minimo: "" });
    qc.invalidateQueries({ queryKey: ["pecas"] });
    toast.success(`Peça cadastrada · SKU ${sku}`);
  }

  async function ajustar(id: string, delta: number) {
    if (readOnly) return toast.error("Você não tem permissão para alterar o estoque");
    const p = pecas.find((x: any) => x.id === id);
    if (!p) return;
    await supabase.from("pecas").update({ estoque_atual: Math.max(0, (p as any).estoque_atual + delta) }).eq("id", id);
    qc.invalidateQueries({ queryKey: ["pecas"] });
  }

  async function marcarLido(id: string) {
    if (readOnly) return;
    await supabase.from("alertas_estoque").update({ lido: true }).eq("id", id);
    qc.invalidateQueries({ queryKey: ["alertas-estoque"] });
  }

  return (
    <div className="p-4 sm:p-8 max-w-[1400px] mx-auto space-y-6">
      <div>
        <p className="text-xs uppercase tracking-widest text-muted-foreground/80 mb-1">Peças e insumos</p>
        <h1 className="text-3xl font-bold tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>Estoque</h1>
        {readOnly && (
          <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
            <Lock className="h-3 w-3" /> Modo consulta — mecânicos podem apenas visualizar o estoque.
          </p>
        )}
        {!readOnly && (
          <div className="mt-3">
            <Button asChild variant="outline" size="sm">
              <Link to="/estoque/importar"><Upload className="h-4 w-4 mr-2" /> Importar CSV / NFe</Link>
            </Button>
          </div>
        )}
      </div>

      {alertas.length > 0 && (
        <Card className="border-status-late/40 bg-status-late/5">
          <CardHeader><CardTitle className="flex items-center gap-2 text-status-late"><AlertTriangle className="h-5 w-5" /> Alertas de estoque</CardTitle></CardHeader>
          <CardContent className="space-y-2">
            {alertas.map((a: any) => (
              <div key={a.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-3 rounded border border-border/60 bg-background/40">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <Badge variant={a.nivel === "zerado" ? "destructive" : "secondary"}>{a.nivel === "zerado" ? "ZERADO" : "BAIXO"}</Badge>
                  <span className="font-medium truncate">{a.pecas?.nome}</span>
                  <span className="text-sm text-muted-foreground">Estoque: {a.estoque_atual}</span>
                </div>
                <Button size="sm" variant="ghost" className="shrink-0" onClick={() => marcarLido(a.id)}>Marcar como lido</Button>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {!readOnly && (
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Plus className="h-4 w-4" /> Nova peça</CardTitle></CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-6">
            <div className="md:col-span-2"><Label>Nome</Label><Input value={form.nome} onChange={(e) => setForm({ ...form, nome: e.target.value })} /></div>
            <div><Label>SKU</Label><Input placeholder="auto" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} /></div>
            <div className="md:col-span-2">
              <Label>Código de barras</Label>
              <div className="flex gap-2">
                <Input value={form.codigo_barras} onChange={(e) => setForm({ ...form, codigo_barras: e.target.value })} placeholder="Escanear ou digitar" />
                <BarcodeScannerButton onDetected={(code) => setForm((f) => ({ ...f, codigo_barras: code }))} label="Ler" />
              </div>
            </div>
            <div><Label>Custo</Label><Input type="number" step="0.01" value={form.custo} onChange={(e) => setForm({ ...form, custo: e.target.value })} /></div>
            <div><Label>Preço</Label><Input type="number" step="0.01" value={form.preco_venda} onChange={(e) => setForm({ ...form, preco_venda: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-2">
              <div><Label>Qtd</Label><Input type="number" value={form.estoque_atual} onChange={(e) => setForm({ ...form, estoque_atual: e.target.value })} /></div>
              <div><Label>Mín</Label><Input type="number" value={form.estoque_minimo} onChange={(e) => setForm({ ...form, estoque_minimo: e.target.value })} /></div>
            </div>
          </div>
          <Button className="mt-4" onClick={addPeca}>Cadastrar peça</Button>
        </CardContent>
      </Card>
      )}

      <Card>
        <CardHeader className="space-y-3">
          <CardTitle className="flex items-center gap-2"><Package className="h-4 w-4" /> Peças cadastradas ({pecasFiltradas.length}{busca ? ` / ${pecas.length}` : ""})</CardTitle>
          <div className="flex items-center gap-2">
            <div className="relative flex-1 min-w-0">
              <Search className="h-4 w-4 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Buscar por nome, SKU ou código..."
                className="pl-8"
              />
            </div>
            <BarcodeScannerButton onDetected={(c) => setBusca(c)} label="" />
          </div>
        </CardHeader>
        <CardContent>
          {pecasFiltradas.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma peça cadastrada.</p>
          ) : (
            <div className="space-y-2">
              {pecasFiltradas.map((p: any) => {
                const baixo = p.estoque_atual <= p.estoque_minimo;
                const zero = p.estoque_atual <= 0;
                return (
                  <div key={p.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 p-3 rounded border border-border/60">
                    <div className="min-w-0">
                      <div className="font-medium truncate">{p.nome} {p.sku && <span className="text-xs text-muted-foreground">· {p.sku}</span>}{p.codigo_barras && <span className="text-xs text-muted-foreground ml-1">· ⌗ {p.codigo_barras}</span>}</div>
                      <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-2 gap-y-1 mt-0.5">
                        <span>Custo R$ {Number(p.custo).toFixed(2)} · Preço R$ {Number(p.preco_venda).toFixed(2)}</span>
                        <Badge variant={zero ? "destructive" : baixo ? "secondary" : "outline"}>
                          {p.estoque_atual} un {baixo && !zero ? "· baixo" : zero ? "· zerado" : ""}
                        </Badge>
                        <span>mín {p.estoque_minimo}</span>
                      </div>
                    </div>
                    {!readOnly && (
                      <div className="flex gap-1 shrink-0">
                        <Button size="sm" variant="outline" className="h-9 w-9 p-0" onClick={() => ajustar(p.id, -1)}>-</Button>
                        <Button size="sm" variant="outline" className="h-9 w-9 p-0" onClick={() => ajustar(p.id, +1)}>+</Button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}