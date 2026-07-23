import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { OS_STATUSES, computePct, statusColor } from "@/lib/patio";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, Car } from "lucide-react";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [{ title: "Pátio — PatioFlow" }] }),
  component: Dashboard,
});

function Dashboard() {
  const { data: osList = [], isLoading } = useQuery({
    queryKey: ["os-list"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ordens_servico")
        .select("id, status, tempo_limite_minutos, status_updated_at, sintomas, veiculos(placa, modelo, clientes(nome))")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    refetchInterval: 30000,
  });

  return (
    <div className="p-6">
      <div className="mb-6">
        <h1 className="text-3xl font-bold" style={{ fontFamily: "Space Grotesk, sans-serif" }}>
          Painel do Pátio
        </h1>
        <p className="text-muted-foreground text-sm">Semáforo em tempo real — vermelho = precisa de atenção.</p>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">Carregando...</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {OS_STATUSES.map((status) => {
            const items = osList.filter((o: any) => o.status === status);
            return (
              <div key={status} className="space-y-2">
                <div className="flex items-center justify-between px-1">
                  <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{status}</h2>
                  <Badge variant="secondary">{items.length}</Badge>
                </div>
                <div className="space-y-2 min-h-[100px]">
                  {items.map((o: any) => {
                    const pct = computePct(o.status_updated_at, o.tempo_limite_minutos);
                    const color = statusColor(pct);
                    const bar = color === "late" ? "bg-status-late" : color === "warn" ? "bg-status-warn" : "bg-status-ok";
                    return (
                      <Link key={o.id} to="/os/$id" params={{ id: o.id }}>
                        <Card className="p-3 hover:shadow-md transition-shadow cursor-pointer">
                          <div className={`h-1.5 -mx-3 -mt-3 mb-2 rounded-t ${bar}`} />
                          <div className="flex items-center gap-2 text-sm font-semibold">
                            <Car className="h-4 w-4" />
                            {o.veiculos?.placa}
                          </div>
                          <div className="text-xs text-muted-foreground truncate">{o.veiculos?.modelo}</div>
                          <div className="text-xs text-muted-foreground truncate">{o.veiculos?.clientes?.nome}</div>
                          <div className="mt-2 flex items-center gap-1 text-xs text-muted-foreground">
                            <Clock className="h-3 w-3" /> {Math.round(pct * 100)}% do limite
                          </div>
                        </Card>
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}