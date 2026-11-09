import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { AlertCircle, MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { waLink, msgCobranca } from "@/lib/messaging";
import { RequireRole } from "@/components/RequireRole";

export const Route = createFileRoute("/_authenticated/financeiro")({
  head: () => ({ meta: [
      { name: "description", content: "Contas a receber e pagamentos dos clientes da oficina." },
      { property: "og:title", content: "Financeiro — PatioFlow" },
      { property: "og:description", content: "Contas a receber e pagamentos dos clientes da oficina." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },{ title: "Financeiro — PatioFlow" }] }),
  component: () => (
    <RequireRole allow={["owner", "atendente"]}>
      <Financeiro />
    </RequireRole>
  ),
});

function Financeiro() {
  const qc = useQueryClient();
  const { data: contas = [] } = useQuery({
    queryKey: ["financeiro-all"],
    queryFn: async () => (await supabase
      .from("financeiro_receber")
      .select("*, ordens_servico(veiculos(placa, clientes(nome, whatsapp)))")
      .order("created_at", { ascending: false })).data ?? [],
  });

  async function decidir(id: string, decisao: "Aprovada" | "Recusada") {
    const { error } = await supabase.from("financeiro_receber").update({ solicitacao_prazo: decisao }).eq("id", id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["financeiro-all"] });
  }

  const pendentes = contas.filter((c: any) => c.solicitacao_prazo === "Aguardando Aprovação");
  const outras = contas.filter((c: any) => c.solicitacao_prazo !== "Aguardando Aprovação");

  return (
    <div className="p-6 max-w-5xl space-y-6">
      <h1 className="text-3xl font-bold" style={{ fontFamily: "Sora, sans-serif" }}>Financeiro</h1>

      <Card>
        <CardHeader className="flex-row items-center gap-2 space-y-0">
          <AlertCircle className="h-5 w-5" style={{ color: "var(--status-warn)" }} />
          <CardTitle>Aprovações A Prazo pendentes ({pendentes.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {pendentes.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma pendência.</p>}
          {pendentes.map((c: any) => (
            <div key={c.id} className="flex items-center justify-between p-3 border border-border rounded-lg">
              <div>
                <div className="font-medium">{c.ordens_servico?.veiculos?.clientes?.nome} · {c.ordens_servico?.veiculos?.placa}</div>
                <div className="text-sm text-muted-foreground">R$ {Number(c.valor_total).toFixed(2)} · vence {c.data_vencimento ?? "—"}</div>
              </div>
              <div className="flex gap-2">
                <Button size="sm" onClick={() => decidir(c.id, "Aprovada")}>Aprovar</Button>
                <Button size="sm" variant="destructive" onClick={() => decidir(c.id, "Recusada")}>Recusar</Button>
                <Link to="/os/$id" params={{ id: c.os_id }}>
                  <Button size="sm" variant="outline">Ver OS</Button>
                </Link>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Contas ({outras.length})</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {outras.map((c: any) => (
            <div key={c.id} className="flex items-center justify-between p-3 border border-border rounded-lg">
              <div>
                <div className="font-medium">{c.ordens_servico?.veiculos?.clientes?.nome} · {c.ordens_servico?.veiculos?.placa}</div>
                <div className="text-sm text-muted-foreground">R$ {Number(c.valor_total).toFixed(2)}</div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant={c.status_pagamento === "Pago" ? "default" : "secondary"}>{c.status_pagamento}</Badge>
                <Badge variant="outline">{c.solicitacao_prazo}</Badge>
                {c.status_pagamento !== "Pago" && (
                  <a
                    href={waLink(
                      c.ordens_servico?.veiculos?.clientes?.whatsapp,
                      msgCobranca({
                        cliente: c.ordens_servico?.veiculos?.clientes?.nome ?? "",
                        placa: c.ordens_servico?.veiculos?.placa ?? "",
                        total: Number(c.valor_total),
                        vencimento: c.data_vencimento,
                      })
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <Button size="sm" variant="outline"><MessageCircle className="h-4 w-4" /></Button>
                  </a>
                )}
                <Link to="/os/$id" params={{ id: c.os_id }}>
                  <Button size="sm" variant="outline">Ver OS</Button>
                </Link>
              </div>
            </div>
          ))}
          {outras.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma conta ainda.</p>}
        </CardContent>
      </Card>
    </div>
  );
}