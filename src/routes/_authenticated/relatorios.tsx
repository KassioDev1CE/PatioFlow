import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const Route = createFileRoute("/_authenticated/relatorios")({
  head: () => ({
    meta: [
      { title: "Relatórios — PatioFlow" },
      { name: "description", content: "Faturamento, OS finalizadas e ticket médio da oficina." },
    ],
  }),
  component: Relatorios,
});

function Relatorios() {
  const { data: contas = [] } = useQuery({
    queryKey: ["rel-financeiro"],
    queryFn: async () =>
      (await supabase.from("financeiro_receber").select("valor_total, status_pagamento, created_at")).data ?? [],
  });
  const { data: os = [] } = useQuery({
    queryKey: ["rel-os"],
    queryFn: async () => (await supabase.from("ordens_servico").select("status, created_at")).data ?? [],
  });

  const pagas = contas.filter((c: any) => c.status_pagamento === "Pago");
  const receita = pagas.reduce((s: number, c: any) => s + Number(c.valor_total), 0);
  const aReceber = contas.filter((c: any) => c.status_pagamento !== "Pago")
    .reduce((s: number, c: any) => s + Number(c.valor_total), 0);
  const ticket = pagas.length ? receita / pagas.length : 0;
  const finalizadas = os.filter((o: any) => o.status === "Finalizado").length;

  // Faturamento por mês (últimos 6)
  const meses: Record<string, number> = {};
  for (const c of pagas) {
    const d = new Date(c.created_at);
    const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    meses[k] = (meses[k] ?? 0) + Number(c.valor_total);
  }
  const linhas = Object.entries(meses).sort().slice(-6);
  const max = Math.max(1, ...linhas.map(([, v]) => v));

  return (
    <div className="p-6 max-w-5xl space-y-6">
      <h1 className="text-3xl font-bold" style={{ fontFamily: "Space Grotesk, sans-serif" }}>Relatórios</h1>

      <div className="grid gap-4 md:grid-cols-4">
        <KPI titulo="Receita paga" valor={`R$ ${receita.toFixed(2)}`} />
        <KPI titulo="A receber" valor={`R$ ${aReceber.toFixed(2)}`} />
        <KPI titulo="OS finalizadas" valor={String(finalizadas)} />
        <KPI titulo="Ticket médio" valor={`R$ ${ticket.toFixed(2)}`} />
      </div>

      <Card>
        <CardHeader><CardTitle>Faturamento por mês</CardTitle></CardHeader>
        <CardContent>
          {linhas.length === 0 && <p className="text-sm text-muted-foreground">Sem dados ainda.</p>}
          <div className="space-y-2">
            {linhas.map(([mes, v]) => (
              <div key={mes} className="flex items-center gap-3">
                <span className="w-20 text-sm text-muted-foreground">{mes}</span>
                <div className="flex-1 h-6 bg-muted rounded overflow-hidden">
                  <div className="h-full bg-primary" style={{ width: `${(v / max) * 100}%` }} />
                </div>
                <span className="w-28 text-sm text-right">R$ {v.toFixed(2)}</span>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

function KPI({ titulo, valor }: { titulo: string; valor: string }) {
  return (
    <Card>
      <CardHeader className="pb-2"><CardTitle className="text-sm text-muted-foreground font-normal">{titulo}</CardTitle></CardHeader>
      <CardContent>
        <div className="text-2xl font-bold" style={{ fontFamily: "Space Grotesk, sans-serif" }}>{valor}</div>
      </CardContent>
    </Card>
  );
}
