import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { deletePeca, getOficinaId, limparAlertasAposReposicao } from "@/lib/patio";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  Lock,
  Package,
  PackageX,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  Upload,
} from "lucide-react";
import { BarcodeScannerButton, generateSku } from "@/components/BarcodeScanner";
import { useSession } from "@/lib/session";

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

type EstoqueTab = "todas" | "baixo" | "zeradas" | "alertas";

function Estoque() {
  const qc = useQueryClient();
  const { data: me } = useSession();
  const readOnly = me?.role === "mecanico";
  const canDelete = me?.role === "owner";

  const [form, setForm] = useState({
    nome: "",
    sku: "",
    codigo_barras: "",
    preco_venda: "",
    custo: "",
    estoque_atual: "",
    estoque_minimo: "",
  });
  const [busca, setBusca] = useState("");
  const [tab, setTab] = useState<EstoqueTab>("todas");
  const [novaOpen, setNovaOpen] = useState(false);
  const [salvando, setSalvando] = useState(false);
  const [pecaParaExcluir, setPecaParaExcluir] = useState<any | null>(null);
  const [excluindo, setExcluindo] = useState(false);

  const { data: pecas = [] } = useQuery({
    queryKey: ["pecas"],
    queryFn: async () => (await supabase.from("pecas").select("*").order("nome")).data ?? [],
  });

  const { data: alertas = [] } = useQuery({
    queryKey: ["alertas-estoque"],
    queryFn: async () =>
      (
        await supabase
          .from("alertas_estoque")
          .select("*, pecas(nome, sku)")
          .eq("lido", false)
          .order("created_at", { ascending: false })
      ).data ?? [],
  });

  const stats = useMemo(() => {
    let baixo = 0;
    let zeradas = 0;
    let valorTotal = 0;
    for (const p of pecas as any[]) {
      const qtd = Number(p.estoque_atual ?? 0);
      const min = Number(p.estoque_minimo ?? 0);
      valorTotal += qtd * Number(p.preco_venda ?? 0);
      if (qtd <= 0) zeradas++;
      else if (qtd <= min) baixo++;
    }
    return { total: pecas.length, baixo, zeradas, valorTotal };
  }, [pecas]);

  const pecasFiltradas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return (pecas as any[]).filter((p: any) => {
      const qtd = Number(p.estoque_atual ?? 0);
      const min = Number(p.estoque_minimo ?? 0);
      if (tab === "baixo" && !(qtd > 0 && qtd <= min)) return false;
      if (tab === "zeradas" && !(qtd <= 0)) return false;
      if (!q) return true;
      return (
        p.nome?.toLowerCase().includes(q) ||
        p.sku?.toLowerCase().includes(q) ||
        p.codigo_barras?.toLowerCase().includes(q)
      );
    });
  }, [pecas, busca, tab]);

  async function addPeca(e?: React.FormEvent) {
    e?.preventDefault();
    if (readOnly) return toast.error("Somente atendente e dono podem cadastrar peças");
    if (!form.nome.trim()) return toast.error("Nome obrigatório");
    setSalvando(true);
    try {
      const oficina_id = await getOficinaId();
      const sku = form.sku?.trim() || generateSku();
      const { error } = await supabase.from("pecas").insert({
        oficina_id,
        nome: form.nome.trim(),
        sku,
        codigo_barras: form.codigo_barras?.trim() || null,
        preco_venda: +form.preco_venda || 0,
        custo: +form.custo || 0,
        estoque_atual: +form.estoque_atual || 0,
        estoque_minimo: +form.estoque_minimo || 0,
      });
      if (error) return toast.error(error.message);
      setForm({ nome: "", sku: "", codigo_barras: "", preco_venda: "", custo: "", estoque_atual: "", estoque_minimo: "" });
      setNovaOpen(false);
      qc.invalidateQueries({ queryKey: ["pecas"] });
      toast.success(`Peça cadastrada · SKU ${sku}`);
    } finally {
      setSalvando(false);
    }
  }

  async function ajustar(id: string, delta: number) {
    if (readOnly) return toast.error("Você não tem permissão para alterar o estoque");
    const p: any = pecas.find((x: any) => x.id === id);
    if (!p) return;
    const novo = Math.max(0, Number(p.estoque_atual ?? 0) + delta);
    const { error } = await supabase
      .from("pecas")
      .update({ estoque_atual: novo })
      .eq("id", id);
    if (error) return toast.error(error.message);
    if (delta > 0 && p.oficina_id) {
      await limparAlertasAposReposicao(p.oficina_id, id, novo, p.estoque_minimo);
    }
    qc.invalidateQueries({ queryKey: ["pecas"] });
    qc.invalidateQueries({ queryKey: ["alertas-estoque"] });
    qc.invalidateQueries({ queryKey: ["alertas-estoque-count"] });
  }

  async function confirmarExclusaoPeca() {
    if (!pecaParaExcluir) return;
    setExcluindo(true);
    try {
      await deletePeca(pecaParaExcluir.id);
      toast.success(`Peça "${pecaParaExcluir.nome}" excluída do estoque`);
      setPecaParaExcluir(null);
      qc.invalidateQueries({ queryKey: ["pecas"] });
      qc.invalidateQueries({ queryKey: ["alertas-estoque"] });
      qc.invalidateQueries({ queryKey: ["alertas-estoque-count"] });
    } catch (e: any) {
      toast.error(e.message ?? "Falha ao excluir peça");
    } finally {
      setExcluindo(false);
    }
  }

  async function marcarLido(id: string) {
    if (readOnly) return;
    await supabase.from("alertas_estoque").update({ lido: true }).eq("id", id);
    qc.invalidateQueries({ queryKey: ["alertas-estoque"] });
    qc.invalidateQueries({ queryKey: ["alertas-estoque-count"] });
  }

  return (
    <div className="p-4 sm:p-8 max-w-[1400px] mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground/80 mb-1">Peças e insumos</p>
          <h1 className="text-3xl font-bold tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>Estoque</h1>
          {readOnly && (
            <p className="text-xs text-muted-foreground mt-2 flex items-center gap-1">
              <Lock className="h-3 w-3" /> Modo consulta — mecânicos podem apenas visualizar o estoque.
            </p>
          )}
        </div>
        {!readOnly && (
          <div className="flex items-center gap-2 flex-wrap">
            <Button asChild variant="outline" size="sm">
              <Link to="/pdv"><ShoppingCart className="h-4 w-4 mr-1.5" /> Abrir PDV</Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link to="/estoque/importar"><Upload className="h-4 w-4 mr-1.5" /> Importar CSV / NFe</Link>
            </Button>
            <Dialog open={novaOpen} onOpenChange={setNovaOpen}>
              <DialogTrigger asChild>
                <Button size="sm" className="shadow-md">
                  <Plus className="h-4 w-4 mr-1.5" /> Nova peça
                </Button>
              </DialogTrigger>
              <DialogContent className="sm:max-w-2xl">
                <DialogHeader>
                  <DialogTitle>Cadastrar nova peça</DialogTitle>
                  <DialogDescription>
                    Adicione uma peça ou insumo ao catálogo da oficina. Deixe o SKU em branco para gerar automaticamente.
                  </DialogDescription>
                </DialogHeader>
                <form onSubmit={addPeca} className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <Label>Nome da peça *</Label>
                      <Input
                        required
                        value={form.nome}
                        onChange={(e) => setForm({ ...form, nome: e.target.value })}
                        placeholder="Ex: Filtro de óleo Mann W712/95"
                      />
                    </div>
                    <div>
                      <Label>SKU</Label>
                      <Input
                        placeholder="Automático se vazio"
                        value={form.sku}
                        onChange={(e) => setForm({ ...form, sku: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label>Código de barras</Label>
                      <div className="flex gap-2">
                        <Input
                          value={form.codigo_barras}
                          onChange={(e) => setForm({ ...form, codigo_barras: e.target.value })}
                          placeholder="Escanear ou digitar"
                        />
                        <BarcodeScannerButton onDetected={(code) => setForm((f) => ({ ...f, codigo_barras: code }))} label="Ler" />
                      </div>
                    </div>
                    <div>
                      <Label>Custo (R$)</Label>
                      <Input type="number" step="0.01" min="0" value={form.custo} onChange={(e) => setForm({ ...form, custo: e.target.value })} placeholder="0,00" />
                    </div>
                    <div>
                      <Label>Preço de venda (R$)</Label>
                      <Input type="number" step="0.01" min="0" value={form.preco_venda} onChange={(e) => setForm({ ...form, preco_venda: e.target.value })} placeholder="0,00" />
                    </div>
                    <div>
                      <Label>Quantidade inicial</Label>
                      <Input type="number" min="0" value={form.estoque_atual} onChange={(e) => setForm({ ...form, estoque_atual: e.target.value })} placeholder="0" />
                    </div>
                    <div>
                      <Label>Estoque mínimo</Label>
                      <Input type="number" min="0" value={form.estoque_minimo} onChange={(e) => setForm({ ...form, estoque_minimo: e.target.value })} placeholder="0" />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button type="button" variant="outline" onClick={() => setNovaOpen(false)}>Cancelar</Button>
                    <Button type="submit" disabled={salvando}>{salvando ? "Salvando..." : "Cadastrar peça"}</Button>
                  </DialogFooter>
                </form>
              </DialogContent>
            </Dialog>
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 xl:grid-cols-4 gap-px bg-border rounded-lg border border-border overflow-hidden shadow-[var(--shadow-card)]">
        <MetricCell label="Total de peças" value={String(stats.total)} dotClass="bg-primary" hint="Itens cadastrados" />
        <MetricCell
          label="Valor em estoque"
          value={stats.valorTotal.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
          dotClass="bg-status-ok"
          hint="Preço de venda"
        />
        <MetricCell label="Estoque baixo" value={String(stats.baixo)} dotClass="bg-status-warn" hint="Abaixo do mínimo" />
        <MetricCell label="Zeradas" value={String(stats.zeradas)} dotClass="bg-status-late" hint="Sem unidades" highlight={stats.zeradas > 0} />
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as EstoqueTab)} className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="todas">
              <Package className="h-4 w-4" />
              <span>Catálogo</span>
              <Badge variant="secondary" className="ml-0.5 rounded-full px-1.5 h-5 text-[11px]">{stats.total}</Badge>
            </TabsTrigger>
            <TabsTrigger value="baixo">
              <AlertTriangle className="h-4 w-4" />
              <span>Estoque baixo</span>
              <Badge variant="secondary" className="ml-0.5 rounded-full px-1.5 h-5 text-[11px]">{stats.baixo}</Badge>
            </TabsTrigger>
            <TabsTrigger value="zeradas">
              <PackageX className="h-4 w-4" />
              <span>Zeradas</span>
              <Badge variant={stats.zeradas > 0 ? "destructive" : "secondary"} className="ml-0.5 rounded-full px-1.5 h-5 text-[11px]">{stats.zeradas}</Badge>
            </TabsTrigger>
            <TabsTrigger value="alertas">
              <AlertTriangle className="h-4 w-4" />
              <span>Alertas</span>
              {alertas.length > 0 && (
                <Badge variant="destructive" className="ml-0.5 rounded-full px-1.5 h-5 text-[11px]">{alertas.length}</Badge>
              )}
            </TabsTrigger>
          </TabsList>

          {tab !== "alertas" && (
            <div className="flex items-center gap-2">
              <div className="relative flex-1 sm:w-72">
                <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar por nome, SKU ou código..."
                  className="pl-9 bg-card/70"
                />
              </div>
              <BarcodeScannerButton onDetected={(c) => setBusca(c)} label="" />
            </div>
          )}
        </div>

        <TabsContent value="alertas">
          <Card className={alertas.length > 0 ? "border-status-late/40 bg-status-late/5" : ""}>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <AlertTriangle className="h-5 w-5 text-status-late" /> Alertas de reposição ({alertas.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {alertas.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum alerta pendente no momento.</p>
              ) : (
                alertas.map((a: any) => (
                  <div key={a.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-3 rounded-lg border border-border/60 bg-background/40">
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <Badge variant={a.nivel === "zerado" ? "destructive" : "secondary"}>
                        {a.nivel === "zerado" ? "ZERADO" : "BAIXO"}
                      </Badge>
                      <span className="font-medium truncate">{a.pecas?.nome}</span>
                      {a.pecas?.sku && <span className="text-xs text-muted-foreground font-mono">· {a.pecas.sku}</span>}
                      <span className="text-sm text-muted-foreground">Estoque: {a.estoque_atual}</span>
                    </div>
                    {!readOnly && (
                      <Button size="sm" variant="ghost" className="shrink-0" onClick={() => marcarLido(a.id)}>
                        Marcar como lido
                      </Button>
                    )}
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {["todas", "baixo", "zeradas"].map((tabKey) => (
          <TabsContent key={tabKey} value={tabKey}>
            <Card>
              <CardHeader className="pb-3 flex-row items-center justify-between space-y-0">
                <CardTitle className="text-base flex items-center gap-2">
                  <Package className="h-4 w-4 text-primary" />
                  Peças ({pecasFiltradas.length}{busca ? ` / ${pecas.length}` : ""})
                </CardTitle>
              </CardHeader>
              <CardContent>
                {pecasFiltradas.length === 0 ? (
                  <div className="py-8 text-center text-sm text-muted-foreground">
                    Nenhuma peça encontrada nesta visão.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {pecasFiltradas.map((p: any) => {
                      const baixo = p.estoque_atual <= p.estoque_minimo;
                      const zero = p.estoque_atual <= 0;
                      return (
                        <div
                          key={p.id}
                          className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 p-3.5 rounded-lg border border-border bg-background/40 hover:border-border/90 transition-colors"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-sm leading-snug">{p.nome}</span>
                              {p.sku && (
                                <Badge variant="outline" className="text-[11px] font-mono">
                                  {p.sku}
                                </Badge>
                              )}
                              {p.codigo_barras && (
                                <span className="text-xs text-muted-foreground font-mono">⌗ {p.codigo_barras}</span>
                              )}
                            </div>
                            <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-x-2.5 gap-y-1 tabular-nums">
                              <span>Custo R$ {Number(p.custo).toFixed(2)}</span>
                              <span className="text-border">·</span>
                              <span className="text-foreground/90 font-medium">Venda R$ {Number(p.preco_venda).toFixed(2)}</span>
                              <span className="text-border">·</span>
                              <span>Mínimo: {p.estoque_minimo} un</span>
                            </div>
                          </div>

                          <div className="flex items-center justify-between lg:justify-end gap-2 shrink-0">
                            <Badge
                              variant={zero ? "destructive" : baixo ? "secondary" : "outline"}
                              className={
                                !zero && !baixo
                                  ? "border-status-ok/40 bg-status-ok/10 text-status-ok"
                                  : baixo && !zero
                                    ? "border-status-warn/40 bg-status-warn/15 text-status-warn"
                                    : ""
                              }
                            >
                              {p.estoque_atual} un {zero ? "· zerado" : baixo ? "· baixo" : ""}
                            </Badge>

                            {!readOnly && (
                              <div className="flex items-center gap-1">
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-9 w-9 p-0"
                                  title="Diminuir quantidade"
                                  onClick={() => ajustar(p.id, -1)}
                                >
                                  -
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-9 w-9 p-0"
                                  title="Adicionar quantidade"
                                  onClick={() => ajustar(p.id, +1)}
                                >
                                  +
                                </Button>
                                {canDelete && (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    className="h-9 w-9 p-0 text-muted-foreground hover:text-destructive hover:bg-destructive/10 ml-1"
                                    title="Excluir peça do estoque"
                                    onClick={() => setPecaParaExcluir(p)}
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        ))}
      </Tabs>

      <AlertDialog open={!!pecaParaExcluir} onOpenChange={(open) => !open && setPecaParaExcluir(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir "{pecaParaExcluir?.nome}"?</AlertDialogTitle>
            <AlertDialogDescription>
              Esta peça{pecaParaExcluir?.sku ? ` (SKU ${pecaParaExcluir.sku})` : ""} será removida permanentemente do estoque e seus alertas pendentes serão apagados.
              Orçamentos antigos que já usaram esta peça mantêm o histórico do item.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={excluindo}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmarExclusaoPeca}
              disabled={excluindo}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {excluindo ? "Excluindo..." : "Excluir peça"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function MetricCell({
  label,
  value,
  dotClass,
  hint,
  highlight,
}: {
  label: string;
  value: string;
  dotClass: string;
  hint: string;
  highlight?: boolean;
}) {
  return (
    <div className="bg-card px-4 py-3.5 flex flex-col justify-between gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        <span className={`h-2 w-2 rounded-full shrink-0 ${dotClass}`} />
      </div>
      <div>
        <div
          className={`text-xl sm:text-2xl font-bold tracking-tight tabular-nums ${highlight ? "text-status-late" : "text-foreground"}`}
          style={{ fontFamily: "Sora, sans-serif" }}
        >
          {value}
        </div>
        <div className="text-[11px] text-muted-foreground/80 mt-0.5">{hint}</div>
      </div>
    </div>
  );
}
