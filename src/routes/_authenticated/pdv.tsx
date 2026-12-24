import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { RequireRole } from "@/components/RequireRole";
import { BarcodeScannerButton } from "@/components/BarcodeScanner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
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
  CheckCircle2,
  FileDown,
  FileText,
  History,
  Minus,
  Package,
  Pencil,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  User,
} from "lucide-react";
import {
  editarVendaPdv,
  excluirVendaPdv,
  listarVendasPdv,
  registrarVendaPdv,
  type PdvAlert,
  type PdvCartItem,
  type PdvSaleRecord,
} from "@/lib/pdv";
import { exportPdvReceiptPdf } from "@/lib/pdf";
import { useSession } from "@/lib/session";

export const Route = createFileRoute("/_authenticated/pdv")({
  head: () => ({
    meta: [
      { title: "PDV — PatioFlow" },
      { name: "description", content: "Ponto de venda de peças no balcão com baixa automática no estoque." },
      { property: "og:title", content: "PDV — PatioFlow" },
      { property: "og:description", content: "Ponto de venda de peças no balcão com baixa automática no estoque." },
      { property: "og:type", content: "website" },
    ],
  }),
  component: () => (
    <RequireRole allow={["owner", "atendente"]}>
      <PdvPage />
    </RequireRole>
  ),
});

type CatalogFilter = "todas" | "disponiveis" | "baixo";

const FORMAS_PAGAMENTO = [
  "PIX",
  "Dinheiro",
  "Cartão Débito",
  "Cartão Crédito",
  "Transferência",
];

function PdvPage() {
  const qc = useQueryClient();
  const { data: me } = useSession();

  const [busca, setBusca] = useState("");
  const [filtroCatalogo, setFiltroCatalogo] = useState<CatalogFilter>("disponiveis");
  const [cart, setCart] = useState<PdvCartItem[]>([]);
  const [clientePickerOpen, setClientePickerOpen] = useState(false);
  const [clienteId, setClienteId] = useState<string | null>(null);
  const [clienteNome, setClienteNome] = useState("");
  const [formaPagamento, setFormaPagamento] = useState("PIX");
  const [desconto, setDesconto] = useState("");
  const [observacao, setObservacao] = useState("");
  const [finalizando, setFinalizando] = useState(false);
  const [vendaConcluida, setVendaConcluida] = useState<{
    venda: PdvSaleRecord;
    alertas: PdvAlert[];
    persistedInCloud: boolean;
  } | null>(null);
  const [vendaParaEditar, setVendaParaEditar] = useState<PdvSaleRecord | null>(null);
  const [vendaParaExcluir, setVendaParaExcluir] = useState<PdvSaleRecord | null>(null);
  const [excluindoVenda, setExcluindoVenda] = useState(false);

  const { data: pecas = [] } = useQuery({
    queryKey: ["pecas"],
    queryFn: async () => (await supabase.from("pecas").select("*").order("nome")).data ?? [],
  });

  const { data: clientes = [] } = useQuery({
    queryKey: ["clientes"],
    queryFn: async () => (await supabase.from("clientes").select("id, nome, whatsapp").order("nome")).data ?? [],
  });

  const { data: oficinaInfo } = useQuery({
    queryKey: ["oficina-info", me?.oficinaId],
    enabled: !!me?.oficinaId,
    queryFn: async () => {
      const { data } = await supabase
        .from("oficinas")
        .select("nome, cidade, whatsapp")
        .eq("id", me!.oficinaId!)
        .maybeSingle();
      return data;
    },
  });

  const { data: historicoData } = useQuery({
    queryKey: ["pdv-vendas", me?.oficinaId],
    enabled: !!me,
    queryFn: listarVendasPdv,
  });

  const pecasMap = useMemo(() => new Map((pecas as any[]).map((p) => [p.id, p])), [pecas]);
  const cartQtyMap = useMemo(() => new Map(cart.map((c) => [c.peca_id, c.quantidade])), [cart]);

  const pecasFiltradas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return (pecas as any[]).filter((p) => {
      const qtd = Number(p.estoque_atual ?? 0);
      const min = Number(p.estoque_minimo ?? 0);
      if (filtroCatalogo === "disponiveis" && qtd <= 0) return false;
      if (filtroCatalogo === "baixo" && !(qtd > 0 && qtd <= min)) return false;
      if (!q) return true;
      return (
        p.nome?.toLowerCase().includes(q) ||
        p.sku?.toLowerCase().includes(q) ||
        p.codigo_barras?.toLowerCase().includes(q)
      );
    });
  }, [pecas, busca, filtroCatalogo]);

  function addToCart(p: any) {
    const estoque = Number(p.estoque_atual ?? 0);
    if (estoque <= 0) {
      return toast.error(`"${p.nome}" está sem estoque disponível`);
    }
    setCart((prev) => {
      const existing = prev.find((i) => i.peca_id === p.id);
      if (existing) {
        if (existing.quantidade >= estoque) {
          toast.error(`Limite de estoque atingido para "${p.nome}" (${estoque} un)`);
          return prev;
        }
        return prev.map((i) => (i.peca_id === p.id ? { ...i, quantidade: i.quantidade + 1 } : i));
      }
      return [
        ...prev,
        {
          peca_id: p.id,
          nome: p.nome,
          sku: p.sku,
          quantidade: 1,
          preco_unitario: Number(p.preco_venda ?? 0),
        },
      ];
    });
  }

  function updateQty(pecaId: string, delta: number) {
    const estoque = Number((pecasMap.get(pecaId) as any)?.estoque_atual ?? 0);
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.peca_id !== pecaId) return item;
          const next = item.quantidade + delta;
          if (next <= 0) return null;
          if (next > estoque) {
            toast.error(`Máximo disponível em estoque: ${estoque} un`);
            return item;
          }
          return { ...item, quantidade: next };
        })
        .filter(Boolean) as PdvCartItem[],
    );
  }

  function removeFromCart(pecaId: string) {
    setCart((prev) => prev.filter((i) => i.peca_id !== pecaId));
  }

  function onScanBarcode(code: string) {
    const found = (pecas as any[]).find((p) => p.codigo_barras === code || p.sku === code);
    if (!found) {
      setBusca(code);
      return toast.error(`Nenhuma peça encontrada com código ${code}`);
    }
    addToCart(found);
    toast.success(`Adicionado: ${found.nome}`);
  }

  const subtotal = useMemo(
    () => cart.reduce((sum, i) => sum + Number(i.preco_unitario) * i.quantidade, 0),
    [cart],
  );
  const descontoNum = Math.min(subtotal, Math.max(0, Number(desconto) || 0));
  const total = Math.max(0, subtotal - descontoNum);

  async function finalizarVenda() {
    if (cart.length === 0) return toast.error("Adicione ao menos uma peça ao carrinho");
    setFinalizando(true);
    try {
      const res = await registrarVendaPdv({
        clienteId,
        clienteNome: clienteNome.trim() || "Consumidor final",
        formaPagamento,
        desconto: descontoNum,
        observacao,
        itens: cart,
      });

      setCart([]);
      setClienteId(null);
      setClienteNome("");
      setDesconto("");
      setObservacao("");
      setVendaConcluida(res);

      qc.invalidateQueries({ queryKey: ["pecas"] });
      qc.invalidateQueries({ queryKey: ["alertas-estoque"] });
      qc.invalidateQueries({ queryKey: ["alertas-estoque-count"] });
      qc.invalidateQueries({ queryKey: ["pdv-vendas"] });

      toast.success(`Venda registrada · ${total.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}`);
      if (res.alertas.length > 0) {
        toast.warning(`${res.alertas.length} alerta(s) de estoque baixo/zerado gerado(s)`);
      }
    } catch (e: any) {
      toast.error(e.message ?? "Não foi possível concluir a venda");
    } finally {
      setFinalizando(false);
    }
  }

  async function confirmarExclusaoVenda() {
    if (!vendaParaExcluir) return;
    setExcluindoVenda(true);
    try {
      await excluirVendaPdv(vendaParaExcluir);
      toast.success("Venda excluída e peças devolvidas ao estoque");
      setVendaParaExcluir(null);
      qc.invalidateQueries({ queryKey: ["pdv-vendas"] });
      qc.invalidateQueries({ queryKey: ["pecas"] });
      qc.invalidateQueries({ queryKey: ["alertas-estoque"] });
      qc.invalidateQueries({ queryKey: ["alertas-estoque-count"] });
    } catch (e: any) {
      toast.error(e.message ?? "Não foi possível excluir a venda");
    } finally {
      setExcluindoVenda(false);
    }
  }

  const vendas = historicoData?.vendas ?? [];
  const statsHoje = useMemo(() => {
    const hoje = new Date().toISOString().slice(0, 10);
    const vendasHoje = vendas.filter((v) => String(v.created_at).slice(0, 10) === hoje);
    const faturamentoTotal = vendas.reduce((s, v) => s + Number(v.total ?? 0), 0);
    const pecasVendidas = vendas.reduce(
      (s, v) => s + v.itens.reduce((si, it) => si + Number(it.quantidade ?? 0), 0),
      0,
    );
    return {
      qtdHoje: vendasHoje.length,
      faturamentoTotal,
      pecasVendidas,
    };
  }, [vendas]);

  const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  return (
    <div className="p-4 sm:p-8 max-w-[1500px] mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground/80 mb-1">Venda direta de peças</p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>
            PDV · Frente de Caixa
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Venda peças avulsas no balcão com baixa automática de estoque e alertas de reposição.
          </p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link to="/estoque">
            <Package className="h-4 w-4 mr-1.5" /> Gerenciar Estoque
          </Link>
        </Button>
      </div>

      <Tabs defaultValue="caixa" className="space-y-4">
        <TabsList variant="underline">
          <TabsTrigger value="caixa">
            <ShoppingCart className="h-4 w-4" />
            <span>Frente de Caixa</span>
            {cart.length > 0 && (
              <Badge variant="default" className="ml-0.5 rounded-full px-1.5 h-5 text-[11px] tabular-nums">
                {cart.reduce((s, i) => s + i.quantidade, 0)}
              </Badge>
            )}
          </TabsTrigger>
          <TabsTrigger value="historico">
            <History className="h-4 w-4" />
            <span>Histórico de Vendas</span>
            <Badge variant="secondary" className="ml-0.5 rounded-full px-1.5 h-5 text-[11px] tabular-nums">
              {vendas.length}
            </Badge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="caixa">
          <div className="grid gap-6 lg:grid-cols-[1.3fr_0.9fr] items-start">
            {/* Catálogo de peças */}
            <Card>
              <CardHeader className="pb-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <CardTitle className="text-base flex items-center gap-2">
                    <Package className="h-4 w-4 text-primary" /> Peças no estoque
                  </CardTitle>
                  <div className="inline-flex rounded-md border border-border bg-surface-subtle p-0.5">
                    {(
                      [
                        { key: "disponiveis", label: "Disponíveis" },
                        { key: "baixo", label: "Estoque baixo" },
                        { key: "todas", label: "Todas" },
                      ] as const
                    ).map((f) => (
                      <Button
                        key={f.key}
                        type="button"
                        size="sm"
                        variant={filtroCatalogo === f.key ? "secondary" : "ghost"}
                        className="h-7 px-2.5 text-xs"
                        onClick={() => setFiltroCatalogo(f.key)}
                      >
                        {f.label}
                      </Button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      value={busca}
                      onChange={(e) => setBusca(e.target.value)}
                      placeholder="Buscar peça por nome, SKU ou código de barras..."
                      className="pl-9"
                    />
                  </div>
                  <BarcodeScannerButton onDetected={onScanBarcode} label="Bipar" />
                </div>
              </CardHeader>
              <CardContent>
                {pecasFiltradas.length === 0 ? (
                  <div className="py-10 text-center text-sm text-muted-foreground">
                    Nenhuma peça encontrada com os filtros atuais.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
                    {pecasFiltradas.map((p: any) => {
                      const qtd = Number(p.estoque_atual ?? 0);
                      const min = Number(p.estoque_minimo ?? 0);
                      const zero = qtd <= 0;
                      const baixo = !zero && qtd <= min;
                      const noCarrinho = cartQtyMap.get(p.id) ?? 0;
                      const esgotadoNoCarrinho = noCarrinho >= qtd;

                      return (
                        <div
                          key={p.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 rounded-lg border border-border bg-surface-subtle/40 hover:border-border/90 transition-colors"
                        >
                          <div className="min-w-0 space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-semibold text-sm leading-snug">{p.nome}</span>
                              {p.sku && (
                                <Badge variant="outline" className="text-[11px] font-mono">
                                  {p.sku}
                                </Badge>
                              )}
                            </div>
                            <div className="flex items-center gap-2.5 text-xs text-muted-foreground tabular-nums flex-wrap">
                              <span className="font-semibold text-foreground">{brl(Number(p.preco_venda ?? 0))}</span>
                              <span>·</span>
                              <Badge
                                variant={zero ? "destructive" : baixo ? "secondary" : "outline"}
                                className={
                                  !zero && !baixo
                                    ? "border-status-ok/40 bg-status-ok/10 text-status-ok text-[11px]"
                                    : baixo
                                      ? "border-status-warn/40 bg-status-warn/15 text-status-warn text-[11px]"
                                      : "text-[11px]"
                                }
                              >
                                {qtd} un {zero ? "· zerado" : baixo ? "· baixo" : "disponíveis"}
                              </Badge>
                            </div>
                          </div>

                          <Button
                            type="button"
                            size="sm"
                            variant={noCarrinho > 0 ? "secondary" : "default"}
                            disabled={zero || esgotadoNoCarrinho}
                            onClick={() => addToCart(p)}
                            className="shrink-0 h-8"
                          >
                            <Plus className="h-3.5 w-3.5 mr-1" />
                            {zero ? "Sem estoque" : noCarrinho > 0 ? `+1 (${noCarrinho} no carrinho)` : "Adicionar"}
                          </Button>
                        </div>
                      );
                    })}
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Carrinho e fechamento */}
            <Card className="lg:sticky lg:top-20">
              <CardHeader className="pb-3 border-b border-border flex-row items-center justify-between space-y-0">
                <CardTitle className="text-base flex items-center gap-2">
                  <ShoppingCart className="h-4 w-4 text-primary" /> Carrinho da venda
                </CardTitle>
                {cart.length > 0 && (
                  <Button type="button" size="sm" variant="ghost" className="h-7 text-xs text-muted-foreground" onClick={() => setCart([])}>
                    Limpar
                  </Button>
                )}
              </CardHeader>
              <CardContent className="p-4 space-y-4">
                {/* Cliente */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs">Cliente</Label>
                    <Popover open={clientePickerOpen} onOpenChange={setClientePickerOpen}>
                      <PopoverTrigger asChild>
                        <Button type="button" size="sm" variant="ghost" className="h-6 px-2 text-xs text-primary">
                          <User className="h-3 w-3 mr-1" /> {clienteId ? "Trocar cliente" : "Selecionar cadastrado"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="p-0 w-[min(90vw,21rem)]" align="end">
                        <Command>
                          <CommandInput placeholder="Buscar cliente..." />
                          <CommandList>
                            <CommandEmpty>Nenhum cliente encontrado.</CommandEmpty>
                            <CommandGroup>
                              <CommandItem
                                value="__avulso__"
                                onSelect={() => {
                                  setClienteId(null);
                                  setClienteNome("");
                                  setClientePickerOpen(false);
                                }}
                              >
                                <span className="text-muted-foreground">Consumidor final (balcão)</span>
                              </CommandItem>
                              {(clientes as any[]).map((c) => (
                                <CommandItem
                                  key={c.id}
                                  value={`${c.nome} ${c.whatsapp}`}
                                  onSelect={() => {
                                    setClienteId(c.id);
                                    setClienteNome(c.nome ?? "");
                                    setClientePickerOpen(false);
                                  }}
                                >
                                  <div className="flex flex-col min-w-0">
                                    <span className="font-medium truncate">{c.nome}</span>
                                    <span className="text-xs text-muted-foreground">{c.whatsapp}</span>
                                  </div>
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                  </div>
                  <Input
                    value={clienteNome}
                    onChange={(e) => {
                      setClienteId(null);
                      setClienteNome(e.target.value);
                    }}
                    placeholder="Consumidor final (opcional)"
                  />
                </div>

                {/* Itens no carrinho */}
                {cart.length === 0 ? (
                  <div className="py-8 text-center border border-dashed border-border rounded-lg text-xs text-muted-foreground">
                    Selecione peças ao lado ou leia o código de barras para iniciar a venda.
                  </div>
                ) : (
                  <div className="divide-y divide-border rounded-lg border border-border overflow-hidden">
                    {cart.map((item) => (
                      <div key={item.peca_id} className="p-3 bg-surface-subtle/40 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="font-medium text-sm truncate">{item.nome}</div>
                            <div className="text-xs text-muted-foreground tabular-nums">
                              {brl(item.preco_unitario)} un
                              {item.sku ? ` · ${item.sku}` : ""}
                            </div>
                          </div>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive shrink-0"
                            onClick={() => removeFromCart(item.peca_id)}
                            title="Remover item"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </Button>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              type="button"
                              size="icon"
                              variant="outline"
                              className="h-7 w-7"
                              onClick={() => updateQty(item.peca_id, -1)}
                            >
                              <Minus className="h-3 w-3" />
                            </Button>
                            <span className="w-8 text-center text-sm font-mono font-semibold tabular-nums">
                              {item.quantidade}
                            </span>
                            <Button
                              type="button"
                              size="icon"
                              variant="outline"
                              className="h-7 w-7"
                              onClick={() => updateQty(item.peca_id, 1)}
                            >
                              <Plus className="h-3 w-3" />
                            </Button>
                          </div>
                          <span className="font-semibold text-sm tabular-nums">
                            {brl(item.preco_unitario * item.quantidade)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Pagamento e desconto */}
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs">Forma de pagamento</Label>
                    <Select value={formaPagamento} onValueChange={setFormaPagamento}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {FORMAS_PAGAMENTO.map((fp) => (
                          <SelectItem key={fp} value={fp}>{fp}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs">Desconto (R$)</Label>
                    <Input
                      type="number"
                      min="0"
                      step="0.01"
                      value={desconto}
                      onChange={(e) => setDesconto(e.target.value)}
                      placeholder="0,00"
                      className="tabular-nums"
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs">Observação (opcional)</Label>
                  <Input
                    value={observacao}
                    onChange={(e) => setObservacao(e.target.value)}
                    placeholder="Ex: Garantia de 90 dias, nota balcão..."
                  />
                </div>

                {/* Totais */}
                <div className="rounded-lg border border-border bg-surface-subtle p-3.5 space-y-1.5">
                  <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
                    <span>Subtotal</span>
                    <span>{brl(subtotal)}</span>
                  </div>
                  {descontoNum > 0 && (
                    <div className="flex justify-between text-xs text-status-ok tabular-nums">
                      <span>Desconto</span>
                      <span>- {brl(descontoNum)}</span>
                    </div>
                  )}
                  <div className="pt-1.5 border-t border-border flex items-baseline justify-between">
                    <span className="text-sm font-semibold">Total a receber</span>
                    <span className="text-2xl font-bold text-primary tabular-nums" style={{ fontFamily: "Sora, sans-serif" }}>
                      {brl(total)}
                    </span>
                  </div>
                </div>

                <Button
                  type="button"
                  disabled={cart.length === 0 || finalizando}
                  onClick={finalizarVenda}
                  className="w-full h-11 font-semibold"
                >
                  <CheckCircle2 className="h-4 w-4 mr-1.5" />
                  {finalizando ? "Registrando venda..." : "Finalizar Venda"}
                </Button>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="historico" className="space-y-4">
          {historicoData && !historicoData.cloudReady && (
            <div className="rounded-lg border border-status-warn/40 bg-status-warn/10 px-4 py-3 text-xs text-foreground flex items-start gap-2.5">
              <AlertTriangle className="h-4 w-4 text-status-warn shrink-0 mt-0.5" />
              <div>
                <strong>Histórico em modo local neste navegador:</strong> a baixa automática no estoque e os alertas de estoque baixo/zerado já estão gravando normalmente no Supabase. Para sincronizar o histórico de vendas entre aparelhos, aplique a migração{" "}
                <code className="font-mono">supabase/migrations/20261208180000_pdv_vendas.sql</code> no banco.
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-border rounded-lg border border-border overflow-hidden shadow-[var(--shadow-card)]">
            <div className="bg-card px-4 py-3.5">
              <div className="text-xs font-medium text-muted-foreground">Vendas hoje</div>
              <div className="text-2xl font-bold tabular-nums mt-1" style={{ fontFamily: "Sora, sans-serif" }}>
                {statsHoje.qtdHoje}
              </div>
            </div>
            <div className="bg-card px-4 py-3.5">
              <div className="text-xs font-medium text-muted-foreground">Faturamento registrado</div>
              <div className="text-2xl font-bold tabular-nums mt-1" style={{ fontFamily: "Sora, sans-serif" }}>
                {brl(statsHoje.faturamentoTotal)}
              </div>
            </div>
            <div className="bg-card px-4 py-3.5">
              <div className="text-xs font-medium text-muted-foreground">Peças vendidas no balcão</div>
              <div className="text-2xl font-bold tabular-nums mt-1" style={{ fontFamily: "Sora, sans-serif" }}>
                {statsHoje.pecasVendidas}
              </div>
            </div>
          </div>

          <Card>
            <CardHeader><CardTitle className="text-base">Vendas recentes ({vendas.length})</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {vendas.length === 0 ? (
                <p className="text-sm text-muted-foreground py-6 text-center">Nenhuma venda registrada no PDV ainda.</p>
              ) : (
                vendas.map((v) => (
                  <div key={v.id} className="rounded-lg border border-border bg-surface-subtle/40 p-4 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="font-semibold text-sm flex items-center gap-2 flex-wrap">
                          <span>{v.cliente_nome}</span>
                          <Badge variant="outline" className="text-[11px]">{v.forma_pagamento}</Badge>
                        </div>
                        <div className="text-xs text-muted-foreground tabular-nums">
                          #{String(v.id).slice(0, 8).toUpperCase()} · {new Date(v.created_at).toLocaleString("pt-BR")}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="text-lg font-bold text-primary tabular-nums mr-1" style={{ fontFamily: "Sora, sans-serif" }}>
                          {brl(v.total)}
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => exportPdvReceiptPdf({ venda: v, oficinaInfo })}
                        >
                          <FileDown className="h-3.5 w-3.5 mr-1" /> PDF
                        </Button>
                        <Button asChild type="button" size="sm" variant="outline">
                          <Link to="/notas-fiscais" search={{ venda: v.id }}>
                            <FileText className="h-3.5 w-3.5 mr-1" /> Emitir NF
                          </Link>
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => setVendaParaEditar(v)}
                          title="Editar venda"
                        >
                          <Pencil className="h-3.5 w-3.5 mr-1" /> Editar
                        </Button>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          onClick={() => setVendaParaExcluir(v)}
                          title="Excluir venda e devolver peças ao estoque"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground flex flex-wrap gap-x-3 gap-y-1 pt-2 border-t border-border/60">
                      {v.itens.map((it, idx) => (
                        <span key={idx}>
                          {it.quantidade}x {it.nome_peca} ({brl(it.subtotal)})
                        </span>
                      ))}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Modal de venda concluída */}
      <Dialog open={!!vendaConcluida} onOpenChange={(open) => !open && setVendaConcluida(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-status-ok" /> Venda finalizada
            </DialogTitle>
            <DialogDescription>
              As peças já foram baixadas automaticamente do estoque.
            </DialogDescription>
          </DialogHeader>
          {vendaConcluida && (
            <div className="space-y-3 text-sm">
              <div className="rounded-lg border border-border bg-surface-subtle p-3 space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Cliente</span>
                  <span className="font-medium">{vendaConcluida.venda.cliente_nome}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Pagamento</span>
                  <span className="font-medium">{vendaConcluida.venda.forma_pagamento}</span>
                </div>
                <div className="flex justify-between pt-1 border-t border-border">
                  <span className="font-semibold">Total</span>
                  <span className="font-bold text-primary tabular-nums">{brl(vendaConcluida.venda.total)}</span>
                </div>
              </div>

              {vendaConcluida.alertas.length > 0 && (
                <div className="rounded-lg border border-status-late/40 bg-status-late/10 p-3 space-y-1.5">
                  <div className="text-xs font-semibold text-status-late flex items-center gap-1.5">
                    <AlertTriangle className="h-3.5 w-3.5" /> Alertas de estoque gerados
                  </div>
                  {vendaConcluida.alertas.map((a) => (
                    <div key={a.peca_id} className="text-xs flex justify-between gap-2">
                      <span className="truncate">{a.nome}</span>
                      <Badge variant={a.nivel === "zerado" ? "destructive" : "secondary"} className="text-[10px]">
                        {a.nivel === "zerado" ? "ZERADO (0 un)" : `BAIXO (${a.estoque_atual} un)`}
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
          <DialogFooter className="gap-2 sm:gap-0">
            {vendaConcluida && (
              <Button
                type="button"
                variant="outline"
                onClick={() => exportPdvReceiptPdf({ venda: vendaConcluida.venda, oficinaInfo })}
              >
                <FileDown className="h-4 w-4 mr-1.5" /> Baixar Comprovante PDF
              </Button>
            )}
            {vendaConcluida && (
              <Button asChild type="button" variant="outline">
                <Link to="/notas-fiscais" search={{ venda: vendaConcluida.venda.id }}>
                  <FileText className="h-4 w-4 mr-1.5" /> Emitir NF-e / NFC-e
                </Link>
              </Button>
            )}
            <Button type="button" onClick={() => setVendaConcluida(null)}>
              Nova venda
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {vendaParaEditar && (
        <EditarVendaDialog
          venda={vendaParaEditar}
          pecas={pecas as any[]}
          clientes={clientes as any[]}
          onClose={() => setVendaParaEditar(null)}
          onSaved={(alertas) => {
            setVendaParaEditar(null);
            qc.invalidateQueries({ queryKey: ["pdv-vendas"] });
            qc.invalidateQueries({ queryKey: ["pecas"] });
            qc.invalidateQueries({ queryKey: ["alertas-estoque"] });
            qc.invalidateQueries({ queryKey: ["alertas-estoque-count"] });
            toast.success("Venda atualizada e estoque ajustado");
            if (alertas.length > 0) {
              toast.warning(`${alertas.length} alerta(s) de estoque baixo/zerado gerado(s)`);
            }
          }}
        />
      )}

      <AlertDialog open={!!vendaParaExcluir} onOpenChange={(open) => !open && setVendaParaExcluir(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Excluir venda #{vendaParaExcluir ? String(vendaParaExcluir.id).slice(0, 8).toUpperCase() : ""}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              A venda de <strong>{vendaParaExcluir?.cliente_nome ?? "Consumidor final"}</strong> no valor de{" "}
              <strong>{brl(Number(vendaParaExcluir?.total ?? 0))}</strong> será removida e todas as peças vendidas serão devolvidas automaticamente ao estoque.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={excluindoVenda}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmarExclusaoVenda}
              disabled={excluindoVenda}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {excluindoVenda ? "Excluindo..." : "Excluir e devolver ao estoque"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

function EditarVendaDialog({
  venda,
  pecas,
  clientes,
  onClose,
  onSaved,
}: {
  venda: PdvSaleRecord;
  pecas: any[];
  clientes: any[];
  onClose: () => void;
  onSaved: (alertas: PdvAlert[]) => void;
}) {
  const [clienteId, setClienteId] = useState<string | null>(venda.cliente_id ?? null);
  const [clienteNome, setClienteNome] = useState(venda.cliente_nome ?? "Consumidor final");
  const [formaPagamento, setFormaPagamento] = useState(venda.forma_pagamento ?? "PIX");
  const [desconto, setDesconto] = useState(String(venda.desconto ?? 0));
  const [observacao, setObservacao] = useState(venda.observacao ?? "");
  const [itens, setItens] = useState<PdvCartItem[]>(() =>
    venda.itens
      .filter((it) => !!it.peca_id)
      .map((it) => ({
        peca_id: it.peca_id!,
        nome: it.nome_peca,
        sku: it.sku,
        quantidade: Number(it.quantidade),
        preco_unitario: Number(it.preco_unitario),
      })),
  );
  const [addOpen, setAddOpen] = useState(false);
  const [clienteOpen, setClienteOpen] = useState(false);
  const [salvando, setSalvando] = useState(false);

  const pecasMap = useMemo(() => new Map(pecas.map((p) => [p.id, p])), [pecas]);
  const origQtyMap = useMemo(() => {
    const m = new Map<string, number>();
    for (const it of venda.itens) {
      if (it.peca_id) m.set(it.peca_id, (m.get(it.peca_id) ?? 0) + Number(it.quantidade));
    }
    return m;
  }, [venda.itens]);

  function maxPermitido(pecaId: string) {
    const atual = Number((pecasMap.get(pecaId) as any)?.estoque_atual ?? 0);
    return atual + (origQtyMap.get(pecaId) ?? 0);
  }

  function alterarQtd(pecaId: string, delta: number) {
    const max = maxPermitido(pecaId);
    setItens((prev) =>
      prev
        .map((it) => {
          if (it.peca_id !== pecaId) return it;
          const next = it.quantidade + delta;
          if (next <= 0) return null;
          if (next > max) {
            toast.error(`Saldo máximo disponível para "${it.nome}": ${max} un`);
            return it;
          }
          return { ...it, quantidade: next };
        })
        .filter(Boolean) as PdvCartItem[],
    );
  }

  function adicionarPeca(p: any) {
    const max = maxPermitido(p.id);
    const ja = itens.find((i) => i.peca_id === p.id)?.quantidade ?? 0;
    if (ja >= max) {
      return toast.error(`Sem saldo disponível para "${p.nome}"`);
    }
    setItens((prev) => {
      const existing = prev.find((i) => i.peca_id === p.id);
      if (existing) {
        return prev.map((i) => (i.peca_id === p.id ? { ...i, quantidade: i.quantidade + 1 } : i));
      }
      return [
        ...prev,
        {
          peca_id: p.id,
          nome: p.nome,
          sku: p.sku,
          quantidade: 1,
          preco_unitario: Number(p.preco_venda ?? 0),
        },
      ];
    });
    setAddOpen(false);
  }

  const subtotal = itens.reduce((s, i) => s + i.preco_unitario * i.quantidade, 0);
  const descNum = Math.min(subtotal, Math.max(0, Number(desconto) || 0));
  const total = Math.max(0, subtotal - descNum);
  const brl = (v: number) => v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (itens.length === 0) return toast.error("A venda precisa ter ao menos uma peça");
    setSalvando(true);
    try {
      const res = await editarVendaPdv({
        vendaOriginal: venda,
        clienteId,
        clienteNome,
        formaPagamento,
        desconto: descNum,
        observacao,
        itens,
      });
      onSaved(res.alertas);
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao atualizar venda");
    } finally {
      setSalvando(false);
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Editar venda #{String(venda.id).slice(0, 8).toUpperCase()}</DialogTitle>
          <DialogDescription>
            Ajuste cliente, pagamento, desconto ou peças. O estoque será recalculado automaticamente.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={salvar} className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <Label className="text-xs">Cliente</Label>
              <Popover open={clienteOpen} onOpenChange={setClienteOpen}>
                <PopoverTrigger asChild>
                  <Button type="button" size="sm" variant="ghost" className="h-6 px-2 text-xs text-primary">
                    <User className="h-3 w-3 mr-1" /> Selecionar cadastrado
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="p-0 w-[min(90vw,20rem)]" align="end">
                  <Command>
                    <CommandInput placeholder="Buscar cliente..." />
                    <CommandList>
                      <CommandEmpty>Nenhum cliente encontrado.</CommandEmpty>
                      <CommandGroup>
                        <CommandItem
                          value="__avulso__"
                          onSelect={() => {
                            setClienteId(null);
                            setClienteNome("Consumidor final");
                            setClienteOpen(false);
                          }}
                        >
                          Consumidor final
                        </CommandItem>
                        {clientes.map((c) => (
                          <CommandItem
                            key={c.id}
                            value={`${c.nome} ${c.whatsapp}`}
                            onSelect={() => {
                              setClienteId(c.id);
                              setClienteNome(c.nome ?? "");
                              setClienteOpen(false);
                            }}
                          >
                            {c.nome} · {c.whatsapp}
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>
            <Input
              value={clienteNome}
              onChange={(e) => {
                setClienteId(null);
                setClienteNome(e.target.value);
              }}
              placeholder="Consumidor final"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label className="text-xs">Forma de pagamento</Label>
              <Select value={formaPagamento} onValueChange={setFormaPagamento}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {FORMAS_PAGAMENTO.map((fp) => (
                    <SelectItem key={fp} value={fp}>{fp}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label className="text-xs">Desconto (R$)</Label>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={desconto}
                onChange={(e) => setDesconto(e.target.value)}
                className="tabular-nums"
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label className="text-xs">Peças da venda ({itens.length})</Label>
              <Popover open={addOpen} onOpenChange={setAddOpen}>
                <PopoverTrigger asChild>
                  <Button type="button" size="sm" variant="outline" className="h-7 text-xs">
                    <Plus className="h-3.5 w-3.5 mr-1" /> Adicionar peça
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="p-0 w-[min(90vw,22rem)]" align="end">
                  <Command>
                    <CommandInput placeholder="Buscar peça por nome ou SKU..." />
                    <CommandList>
                      <CommandEmpty>Nenhuma peça disponível.</CommandEmpty>
                      <CommandGroup>
                        {pecas
                          .filter((p) => maxPermitido(p.id) > (itens.find((i) => i.peca_id === p.id)?.quantidade ?? 0))
                          .map((p) => (
                            <CommandItem
                              key={p.id}
                              value={`${p.nome} ${p.sku ?? ""} ${p.codigo_barras ?? ""}`}
                              onSelect={() => adicionarPeca(p)}
                            >
                              <div className="flex flex-col min-w-0 flex-1">
                                <span className="truncate font-medium">{p.nome}</span>
                                <span className="text-[11px] text-muted-foreground">
                                  {brl(Number(p.preco_venda ?? 0))} · saldo {maxPermitido(p.id)} un
                                </span>
                              </div>
                            </CommandItem>
                          ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </div>

            {itens.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center border border-dashed border-border rounded-md">
                Nenhuma peça selecionada. Adicione ao menos uma peça.
              </p>
            ) : (
              <div className="divide-y divide-border rounded-lg border border-border overflow-hidden">
                {itens.map((it) => (
                  <div key={it.peca_id} className="p-2.5 flex items-center justify-between gap-2 bg-surface-subtle/40">
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium truncate">{it.nome}</div>
                      <div className="text-xs text-muted-foreground tabular-nums">
                        {brl(it.preco_unitario)} un · máx {maxPermitido(it.peca_id)} un
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button type="button" size="icon" variant="outline" className="h-7 w-7" onClick={() => alterarQtd(it.peca_id, -1)}>
                        <Minus className="h-3 w-3" />
                      </Button>
                      <span className="w-7 text-center text-sm font-mono font-semibold tabular-nums">{it.quantidade}</span>
                      <Button type="button" size="icon" variant="outline" className="h-7 w-7" onClick={() => alterarQtd(it.peca_id, 1)}>
                        <Plus className="h-3 w-3" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        onClick={() => setItens((prev) => prev.filter((x) => x.peca_id !== it.peca_id))}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs">Observação</Label>
            <Input value={observacao} onChange={(e) => setObservacao(e.target.value)} placeholder="Opcional..." />
          </div>

          <div className="rounded-lg border border-border bg-surface-subtle p-3 flex items-center justify-between">
            <span className="text-sm font-medium text-muted-foreground">Novo total</span>
            <span className="text-xl font-bold text-primary tabular-nums" style={{ fontFamily: "Sora, sans-serif" }}>
              {brl(total)}
            </span>
          </div>

          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose} disabled={salvando}>
              Cancelar
            </Button>
            <Button type="submit" disabled={salvando || itens.length === 0}>
              {salvando ? "Salvando..." : "Salvar alterações"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
