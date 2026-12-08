import { RequireRole } from "@/components/RequireRole";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Download, Filter } from "lucide-react";
import { useMemo, useState } from "react";

export const Route = createFileRoute("/_authenticated/relatorios")({
  head: () => ({
    meta: [
      { property: "og:title", content: "Relatórios — PatioFlow" },
      { property: "og:description", content: "Faturamento, OS finalizadas, ticket médio e exportação CSV." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Relatórios — PatioFlow" },
      { name: "description", content: "Faturamento, OS finalizadas, ticket médio e exportação CSV." },
    ],
  }),
  component: () => (
    <RequireRole allow={["owner", "atendente"]}>
      <Relatorios />
    </RequireRole>
  ),
});

function Relatorios() {
  const [de, setDe] = useState("");
  const [ate, setAte] = useState("");
  const [statusPg, setStatusPg] = useState("__all__");

  const { data: contas = [] } = useQuery({
    queryKey: ["rel-financeiro"],
    queryFn: async () =>
      (await supabase.from("financeiro_receber").select("valor_total, status_pagamento, created_at, os_id")).data ?? [],
  });
  const { data: os = [] } = useQuery({
    queryKey: ["rel-os"],
    queryFn: async () => (await supabase.from("ordens_servico").select("id, status, created_at, veiculos(placa, modelo)").order("created_at", { ascending: false })).data ?? [],
  });

  const contasFiltradas = useMemo(() => (contas as any[]).filter((c: any) => {
    const d = new Date(c.created_at);
    if (de && d < new Date(de)) return false;
    if (ate && d > new Date(ate + "T23:59:59")) return false;
    if (statusPg !== "__all__" && c.status_pagamento !== statusPg) return false;
    return true;
  }), [contas, de, ate, statusPg]);

  const pagas = contasFiltradas.filter((c: any) => c.status_pagamento === "Pago");
  const receita = pagas.reduce((s: number, c: any) => s + Number(c.valor_total), 0);
  const aReceber = contasFiltradas.filter((c: any) => c.status_pagamento !== "Pago")
    .reduce((s: number, c: any) => s + Number(c.valor_total), 0);
  const ticket = pagas.length ? receita / pagas.length : 0;
  const finalizadas = (os as any[]).filter((o: any) => o.status === "Finalizado").length;

  const meses: Record<string, number> = {};
  for (const c of pagas) {
    const d = new Date(c.created_at);
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    meses[k] = (meses[k] ?? 0) + Number(c.valor_total);
  }
  const linhas = Object.entries(meses).sort().slice(-6);
  const max = Math.max(1, ...linhas.map(([, v]) => v));

  function exportCsv(kind: "financeiro" | "os") {
    const rows = kind === "financeiro"
      ? [["Data", "OS", "Valor", "Status"], ...contasFiltradas.map((c: any) => [
          new Date(c.created_at).toLocaleDateString("pt-BR"),
          String(c.os_id).slice(0, 8), Number(c.valor_total).toFixed(2), c.status_pagamento,
        ])]
      : [["Data", "Placa", "Modelo", "Status"], ...(os as any[]).map((o: any) => [
          new Date(o.created_at).toLocaleDateString("pt-BR"),
          o.veiculos?.placa ?? "", o.veiculos?.modelo ?? "", o.status,
        ])];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `patioflow-${kind}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  }

  return (
    <div className="p-4 sm:p-8 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground/80 mb-1">Analytics</p>
          <h1 className="text-3xl font-bold" style={{ fontFamily: "Sora, sans-serif" }}>Relatórios</h1>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => exportCsv("financeiro")}><Download className="h-4 w-4 mr-1" /> CSV Financeiro</Button>
          <Button variant="outline" size="sm" onClick={() => exportCsv("os")}><Download className="h-4 w-4 mr-1" /> CSV OS</Button>
        </div>
      </div>

      <Card>
        <CardHeader className="pb-3"><CardTitle className="text-sm flex items-center gap-2"><Filter className="h-4 w-4" /> Filtros avançados</CardTitle></CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-4">
            <div><Label className="text-xs">De</Label><Input type="date" value={de} onChange={(e) => setDe(e.target.value)} /></div>
            <div><Label className="text-xs">Até</Label><Input type="date" value={ate} onChange={(e) => setAte(e.target.value)} /></div>
            <div className="sm:col-span-2">
              <Label className="text-xs">Status do pagamento</Label>
              <Select value={statusPg} onValueChange={setStatusPg}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__all__">Todos</SelectItem>
                  <SelectItem value="Pago">Pago</SelectItem>
                  <SelectItem value="Pendente">Pendente</SelectItem>
                  <SelectItem value="A Prazo">A Prazo</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-border rounded-lg border border-border overflow-hidden shadow-[var(--shadow-card)]">
        <KPI titulo="Receita paga" valor={receita.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} dotClass="bg-status-ok" />
        <KPI titulo="A receber" valor={aReceber.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} dotClass="bg-primary" />
        <KPI titulo="OS finalizadas" valor={String(finalizadas)} dotClass="bg-status-ok" />
        <KPI titulo="Ticket médio" valor={ticket.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })} dotClass="bg-status-warn" />
      </div>

      <Card>
        <CardHeader><CardTitle className="text-base">Faturamento por mês</CardTitle></CardHeader>
        <CardContent>
          {linhas.length === 0 && <p className="text-sm text-muted-foreground">Sem dados no período selecionado.</p>}
          <div className="space-y-2.5">
            {linhas.map(([mes, v]) => (
              <div key={mes} className="flex items-center gap-3">
                <span className="w-20 text-xs font-mono text-muted-foreground tabular-nums">{mes}</span>
                <div className="flex-1 h-5 bg-muted rounded-sm overflow-hidden">
                  <div className="h-full bg-primary" style={{ width: `${(v / max) * 100}%` }} />
                </div>
                <span className="w-28 text-sm text-right font-semibold tabular-nums">
                  {v.toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}
                </span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function KPI({ titulo, valor, dotClass }: { titulo: string; valor: string; dotClass: string }) {
  return (
    <div className="bg-card px-4 py-3.5 flex flex-col justify-between gap-1.5">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-muted-foreground">{titulo}</span>
        <span className={`h-2 w-2 rounded-full shrink-0 ${dotClass}`} />
      </div>
      <div className="text-xl sm:text-2xl font-bold tracking-tight tabular-nums" style={{ fontFamily: "Sora, sans-serif" }}>
        {valor}
      </div>
    </div>
  );
}
