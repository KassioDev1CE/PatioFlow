import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { OS_STATUSES, computePct, statusColor } from "@/lib/patio";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Clock, Car, Activity, AlertTriangle, CheckCircle2 } from "lucide-react";
import { useSession, saudacao } from "@/lib/session";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [
      { name: "description", content: "Ordens de serviço e andamento do pátio da oficina." },
      { property: "og:title", content: "Pátio — PatioFlow" },
      { property: "og:description", content: "Ordens de serviço e andamento do pátio da oficina." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },{ title: "Pátio — PatioFlow" }] }),
  component: Dashboard,
});

function Dashboard() {
  const { data: me } = useSession();
  const isMecanico = me?.role === "mecanico";
  const { data: osList = [], isLoading } = useQuery({
    queryKey: ["os-list", me?.userId, me?.role],
    queryFn: async () => {
      let q = supabase
        .from("ordens_servico")
        .select("id, status, tempo_limite_minutos, status_updated_at, sintomas, veiculos(placa, modelo, clientes(nome))")
        .order("created_at", { ascending: false });
      if (isMecanico && me?.userId) q = q.eq("mecanico_id", me.userId);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
    refetchInterval: 30000,
    enabled: !!me,
  });

  const total = osList.length;
  let late = 0, warn = 0, ok = 0;
  for (const o of osList as any[]) {
    const pct = computePct(o.status_updated_at, o.tempo_limite_minutos);
    const c = statusColor(pct);
    if (c === "late") late++; else if (c === "warn") warn++; else ok++;
  }

  return (
    <div className="p-4 sm:p-8 max-w-[1600px] mx-auto">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground/80 mb-1">
            {saudacao()}{me?.nome ? `, ${me.nome.split(" ")[0]}` : ""}
          </p>
          <h1 className="text-3xl font-bold tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>
            {isMecanico ? "Suas ordens de serviço" : me?.role === "owner" ? "Acompanhe sua oficina" : "Painel do Pátio"}
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            {isMecanico
              ? `Você tem ${total} OS atribuída${total === 1 ? "" : "s"} — foco no que está no vermelho primeiro.`
              : "Semáforo em tempo real — vermelho precisa de atenção imediata."}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-6">
        <Kpi icon={Activity} label="OS ativas" value={total} tint="primary" />
        <Kpi icon={CheckCircle2} label="No prazo" value={ok} tint="ok" />
        <Kpi icon={Clock} label="Atenção" value={warn} tint="warn" />
        <Kpi icon={AlertTriangle} label="Atrasadas" value={late} tint="late" />
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">Carregando...</p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
          {OS_STATUSES.map((status) => {
            const items = osList.filter((o: any) => o.status === status);
            return (
              <div key={status} className="rounded-xl border border-border/60 bg-card/40 backdrop-blur-sm p-3">
                <div className="flex items-center justify-between mb-3 px-1">
                  <h2 className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">{status}</h2>
                  <Badge variant="secondary" className="rounded-full px-2 h-5 text-xs">{items.length}</Badge>
                </div>
                <div className="space-y-2 min-h-[120px]">
                  {items.map((o: any) => {
                    const pct = computePct(o.status_updated_at, o.tempo_limite_minutos);
                    const color = statusColor(pct);
                    const bar = color === "late" ? "bg-status-late" : color === "warn" ? "bg-status-warn" : "bg-status-ok";
                    return (
                      <Link key={o.id} to="/os/$id" params={{ id: o.id }}>
                        <Card className="p-3 hover:border-primary/50 hover:-translate-y-0.5 transition-all cursor-pointer border-border/60 bg-card">
                          <div className={`h-1 -mx-3 -mt-3 mb-2.5 rounded-t ${bar}`} />
                          <div className="flex items-center gap-2 text-sm font-semibold tracking-tight">
                            <Car className="h-3.5 w-3.5 text-muted-foreground" />
                            {o.veiculos?.placa}
                          </div>
                          <div className="text-xs text-muted-foreground truncate mt-0.5">{o.veiculos?.modelo}</div>
                          <div className="text-xs text-muted-foreground/70 truncate">{o.veiculos?.clientes?.nome}</div>
                          <div className="mt-2 pt-2 border-t border-border/50 flex items-center justify-between text-[11px] text-muted-foreground">
                            <span className="flex items-center gap-1"><Clock className="h-3 w-3" /> Tempo</span>
                            <span className={color === "late" ? "text-status-late font-semibold" : color === "warn" ? "text-status-warn font-semibold" : ""}>
                              {Math.round(pct * 100)}%
                            </span>
                          </div>
                        </Card>
                      </Link>
                    );
                  })}
                  {items.length === 0 && (
                    <div className="text-[11px] text-muted-foreground/40 text-center py-4 border border-dashed border-border/40 rounded-lg">
                      vazio
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function Kpi({ icon: Icon, label, value, tint }: { icon: any; label: string; value: number; tint: "primary" | "ok" | "warn" | "late" }) {
  const tintClass = {
    primary: "text-primary bg-primary/10",
    ok: "text-status-ok bg-status-ok/10",
    warn: "text-status-warn bg-status-warn/10",
    late: "text-status-late bg-status-late/10",
  }[tint];
  return (
    <Card className="p-4 flex items-center gap-3 border-border/60 bg-card/60 backdrop-blur">
      <div className={`h-10 w-10 rounded-lg flex items-center justify-center ${tintClass}`}>
        <Icon className="h-5 w-5" />
      </div>
      <div>
        <div className="text-[11px] uppercase tracking-widest text-muted-foreground">{label}</div>
        <div className="text-2xl font-bold tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>{value}</div>
      </div>
    </Card>
  );
}