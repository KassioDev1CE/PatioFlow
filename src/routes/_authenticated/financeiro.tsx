import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { AlertCircle, CheckCircle2, Clock, MessageCircle, Search, Wallet, ArrowUpRight } from "lucide-react";
import { VehiclePlate } from "@/components/VehiclePlate";
import { toast } from "sonner";
import { waLink, msgCobranca } from "@/lib/messaging";
import { RequireRole } from "@/components/RequireRole";
import { useMemo, useState } from "react";

export const Route = createFileRoute("/_authenticated/financeiro")({
  head: () => ({
    meta: [
      { name: "description", content: "Contas a receber e pagamentos dos clientes da oficina." },
      { property: "og:title", content: "Financeiro — PatioFlow" },
      { property: "og:description", content: "Contas a receber e pagamentos dos clientes da oficina." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Financeiro — PatioFlow" },
    ],
  }),
  component: () => (
    <RequireRole allow={["owner", "atendente"]}>
      <Financeiro />
    </RequireRole>
  ),
});

function Financeiro() {
  const qc = useQueryClient();
  const [busca, setBusca] = useState("");

  const { data: contas = [] } = useQuery({
    queryKey: ["financeiro-all"],
    queryFn: async () =>
      (
        await supabase
          .from("financeiro_receber")
          .select("*, ordens_servico(veiculos(placa, clientes(nome, whatsapp)))")
          .order("created_at", { ascending: false })
      ).data ?? [],
  });

  async function decidir(id: string, decisao: "Aprovada" | "Recusada") {
    const { error } = await supabase.from("financeiro_receber").update({ solicitacao_prazo: decisao }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success(decisao === "Aprovada" ? "Prazo aprovado" : "Prazo recusado");
    qc.invalidateQueries({ queryKey: ["financeiro-all"] });
  }

  const filtradas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    if (!q) return contas as any[];
    return (contas as any[]).filter((c: any) => {
      const nome = c.ordens_servico?.veiculos?.clientes?.nome?.toLowerCase() ?? "";
      const placa = c.ordens_servico?.veiculos?.placa?.toLowerCase() ?? "";
      return nome.includes(q) || placa.includes(q);
    });
  }, [contas, busca]);

  const pendentes = filtradas.filter((c: any) => c.solicitacao_prazo === "Aguardando Aprovação");
  const abertas = filtradas.filter((c: any) => c.status_pagamento !== "Pago");
  const pagas = filtradas.filter((c: any) => c.status_pagamento === "Pago");

  const totalRecebido = (contas as any[])
    .filter((c: any) => c.status_pagamento === "Pago")
    .reduce((s, c) => s + Number(c.valor_total), 0);
  const totalAReceber = (contas as any[])
    .filter((c: any) => c.status_pagamento !== "Pago")
    .reduce((s, c) => s + Number(c.valor_total), 0);
  const totalPendentes = (contas as any[]).filter((c: any) => c.solicitacao_prazo === "Aguardando Aprovação").length;

  const ContaRow = ({ c, showDecisao }: { c: any; showDecisao?: boolean }) => (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 border border-border bg-background/40 rounded-lg">
      <div className="flex items-center gap-3 min-w-0">
        <VehiclePlate placa={c.ordens_servico?.veiculos?.placa} />
        <div className="min-w-0">
          <div className="font-semibold truncate text-sm">
            {c.ordens_servico?.veiculos?.clientes?.nome ?? "Cliente"}
          </div>
          <div className="text-xs text-muted-foreground mt-0.5 tabular-nums">
            R$ {Number(c.valor_total).toFixed(2)}
            {c.data_vencimento ? ` · vence ${c.data_vencimento}` : ""}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2 flex-wrap shrink-0">
        <Badge variant={c.status_pagamento === "Pago" ? "default" : "secondary"}>{c.status_pagamento}</Badge>
        <Badge variant="outline">{c.solicitacao_prazo}</Badge>
        {showDecisao && (
          <>
            <Button size="sm" onClick={() => decidir(c.id, "Aprovada")}>Aprovar</Button>
            <Button size="sm" variant="destructive" onClick={() => decidir(c.id, "Recusada")}>Recusar</Button>
          </>
        )}
        {c.status_pagamento !== "Pago" && (
          <a
            href={waLink(
              c.ordens_servico?.veiculos?.clientes?.whatsapp,
              msgCobranca({
                cliente: c.ordens_servico?.veiculos?.clientes?.nome ?? "",
                placa: c.ordens_servico?.veiculos?.placa ?? "",
                total: Number(c.valor_total),
                vencimento: c.data_vencimento,
              }),
            )}
            target="_blank"
            rel="noopener noreferrer"
          >
            <Button size="sm" variant="outline" title="Cobrar via WhatsApp">
              <MessageCircle className="h-4 w-4" />
            </Button>
          </a>
        )}
        <Button asChild size="sm" variant="outline">
          <Link to="/os/$id" params={{ id: c.os_id }}>
            Ver OS <ArrowUpRight className="h-3.5 w-3.5 ml-1" />
          </Link>
        </Button>
      </div>
    </div>
  );

  return (
    <div className="p-4 sm:p-8 max-w-6xl mx-auto space-y-6">
      <div>
        <p className="text-xs uppercase tracking-widest text-muted-foreground/80 mb-1">Contas a receber</p>
        <h1 className="text-3xl font-bold tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>Financeiro</h1>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-px bg-border rounded-lg border border-border overflow-hidden shadow-[var(--shadow-card)]">
        <div className="bg-card px-4 py-3.5 flex flex-col justify-between gap-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Total recebido</span>
            <span className="h-2 w-2 rounded-full bg-status-ok" />
          </div>
          <div className="text-2xl font-bold tracking-tight tabular-nums" style={{ fontFamily: "Sora, sans-serif" }}>
            {totalRecebido.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
          </div>
        </div>
        <div className="bg-card px-4 py-3.5 flex flex-col justify-between gap-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">A receber</span>
            <span className="h-2 w-2 rounded-full bg-primary" />
          </div>
          <div className="text-2xl font-bold tracking-tight tabular-nums" style={{ fontFamily: "Sora, sans-serif" }}>
            {totalAReceber.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
          </div>
        </div>
        <div className="bg-card px-4 py-3.5 flex flex-col justify-between gap-1">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-muted-foreground">Aprovações de prazo</span>
            <span className="h-2 w-2 rounded-full bg-status-warn" />
          </div>
          <div className="text-2xl font-bold tracking-tight tabular-nums" style={{ fontFamily: "Sora, sans-serif" }}>
            {totalPendentes}
          </div>
        </div>
      </div>

      <Tabs defaultValue={totalPendentes > 0 ? "pendentes" : "abertas"} className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="pendentes">
              <AlertCircle className="h-4 w-4" />
              <span>Pendentes de prazo</span>
              <Badge variant={pendentes.length > 0 ? "secondary" : "outline"} className="ml-0.5 rounded-full px-1.5 h-5 text-[11px]">
                {pendentes.length}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="abertas">
              <Clock className="h-4 w-4" />
              <span>Em aberto</span>
              <Badge variant="secondary" className="ml-0.5 rounded-full px-1.5 h-5 text-[11px]">{abertas.length}</Badge>
            </TabsTrigger>
            <TabsTrigger value="pagas">
              <CheckCircle2 className="h-4 w-4" />
              <span>Pagas</span>
              <Badge variant="secondary" className="ml-0.5 rounded-full px-1.5 h-5 text-[11px]">{pagas.length}</Badge>
            </TabsTrigger>
            <TabsTrigger value="todas">
              <Wallet className="h-4 w-4" />
              <span>Todas</span>
              <Badge variant="secondary" className="ml-0.5 rounded-full px-1.5 h-5 text-[11px]">{filtradas.length}</Badge>
            </TabsTrigger>
          </TabsList>

          <div className="relative w-full lg:w-72">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar cliente ou placa..."
              className="pl-9 bg-card/70"
            />
          </div>
        </div>

        <TabsContent value="pendentes">
          <Card>
            <CardHeader><CardTitle className="text-base">Solicitações a prazo aguardando decisão</CardTitle></CardHeader>
            <CardContent className="space-y-2.5">
              {pendentes.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma pendência.</p>}
              {pendentes.map((c: any) => <ContaRow key={c.id} c={c} showDecisao />)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="abertas">
          <Card>
            <CardHeader><CardTitle className="text-base">Contas em aberto</CardTitle></CardHeader>
            <CardContent className="space-y-2.5">
              {abertas.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma conta em aberto.</p>}
              {abertas.map((c: any) => <ContaRow key={c.id} c={c} />)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="pagas">
          <Card>
            <CardHeader><CardTitle className="text-base">Pagamentos confirmados</CardTitle></CardHeader>
            <CardContent className="space-y-2.5">
              {pagas.length === 0 && <p className="text-sm text-muted-foreground">Nenhum pagamento registrado.</p>}
              {pagas.map((c: any) => <ContaRow key={c.id} c={c} />)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="todas">
          <Card>
            <CardHeader><CardTitle className="text-base">Todas as contas ({filtradas.length})</CardTitle></CardHeader>
            <CardContent className="space-y-2.5">
              {filtradas.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma conta ainda.</p>}
              {filtradas.map((c: any) => <ContaRow key={c.id} c={c} showDecisao={c.solicitacao_prazo === "Aguardando Aprovação"} />)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
