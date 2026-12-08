import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { OS_STATUSES, computePct, statusColor, deleteOrdemServico } from "@/lib/patio";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { VehiclePlate } from "@/components/VehiclePlate";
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
import {
  Clock,
  Search,
  Trash2,
  Plus,
  LayoutGrid,
  List,
  ArrowUpRight,
} from "lucide-react";
import { useSession, saudacao } from "@/lib/session";
import { useMemo, useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { name: "description", content: "Ordens de serviço e andamento do pátio da oficina." },
      { property: "og:title", content: "Pátio — PatioFlow" },
      { property: "og:description", content: "Ordens de serviço e andamento do pátio da oficina." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Pátio — PatioFlow" },
    ],
  }),
  component: Dashboard,
});

type FiltroOs = "todas" | "abertas" | "atrasadas" | "finalizadas";
type ModoVisao = "kanban" | "lista";

const STAGE_DOT: Record<string, string> = {
  Entrada: "bg-slate-400",
  Orçamento: "bg-blue-500",
  "Em Execução": "bg-amber-400",
  "Aguardando Peça": "bg-orange-500",
  Pronto: "bg-emerald-400",
  Finalizado: "bg-zinc-500",
};

function Dashboard() {
  const qc = useQueryClient();
  const { data: me } = useSession();
  const isMecanico = me?.role === "mecanico";
  const canCreate = me?.role === "owner" || me?.role === "atendente";
  const canDelete = me?.role === "owner";

  const [busca, setBusca] = useState("");
  const [filtro, setFiltro] = useState<FiltroOs>("todas");
  const [modo, setModo] = useState<ModoVisao>("kanban");
  const [osParaExcluir, setOsParaExcluir] = useState<any | null>(null);
  const [excluindo, setExcluindo] = useState(false);

  const { data: osList = [], isLoading } = useQuery({
    queryKey: ["os-list", me?.userId, me?.role],
    queryFn: async () => {
      let q = supabase
        .from("ordens_servico")
        .select("id, status, tempo_limite_minutos, status_updated_at, sintomas, created_at, veiculos(placa, modelo, clientes(nome))")
        .order("created_at", { ascending: false });
      if (isMecanico && me?.userId) q = q.eq("mecanico_id", me.userId);
      const { data, error } = await q;
      if (error) throw error;
      return data;
    },
    refetchInterval: 30000,
    enabled: !!me,
  });

  const stats = useMemo(() => {
    let late = 0, warn = 0, ok = 0, abertas = 0, finalizadas = 0;
    for (const o of osList as any[]) {
      const pct = computePct(o.status_updated_at, o.tempo_limite_minutos);
      const c = statusColor(pct);
      if (c === "late") late++; else if (c === "warn") warn++; else ok++;
      if (o.status === "Finalizado") finalizadas++; else abertas++;
    }
    return { total: osList.length, late, warn, ok, abertas, finalizadas };
  }, [osList]);

  const osFiltradas = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return (osList as any[]).filter((o) => {
      if (filtro === "abertas" && o.status === "Finalizado") return false;
      if (filtro === "finalizadas" && o.status !== "Finalizado") return false;
      if (filtro === "atrasadas") {
        const pct = computePct(o.status_updated_at, o.tempo_limite_minutos);
        if (statusColor(pct) !== "late") return false;
      }
      if (!q) return true;
      return (
        o.veiculos?.placa?.toLowerCase().includes(q) ||
        o.veiculos?.modelo?.toLowerCase().includes(q) ||
        o.veiculos?.clientes?.nome?.toLowerCase().includes(q) ||
        o.sintomas?.toLowerCase().includes(q)
      );
    });
  }, [osList, busca, filtro]);

  async function confirmarExclusao() {
    if (!osParaExcluir) return;
    setExcluindo(true);
    try {
      await deleteOrdemServico(osParaExcluir.id);
      toast.success(`OS ${osParaExcluir.veiculos?.placa ?? ""} excluída`);
      setOsParaExcluir(null);
      qc.invalidateQueries({ queryKey: ["os-list"] });
      qc.invalidateQueries({ queryKey: ["pecas"] });
      qc.invalidateQueries({ queryKey: ["alertas-estoque"] });
      qc.invalidateQueries({ queryKey: ["alertas-estoque-count"] });
      qc.invalidateQueries({ queryKey: ["financeiro-all"] });
      qc.invalidateQueries({ queryKey: ["rel-os"] });
      qc.invalidateQueries({ queryKey: ["rel-financeiro"] });
    } catch (e: any) {
      toast.error(e.message ?? "Falha ao excluir OS");
    } finally {
      setExcluindo(false);
    }
  }

  return (
    <div className="p-4 sm:p-8 max-w-[1600px] mx-auto space-y-6">
      {/* Page header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-muted-foreground mb-1">
            {saudacao()}{me?.nome ? `, ${me.nome.split(" ")[0]}` : ""}
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>
            {isMecanico ? "Suas ordens de serviço" : "Controle do Pátio"}
          </h1>
          <p className="text-muted-foreground text-sm mt-1">
            {isMecanico
              ? `Você tem ${stats.total} OS atribuída${stats.total === 1 ? "" : "s"} — priorize as marcadas em vermelho.`
              : "Acompanhamento de SLA por etapa de serviço em tempo real."}
          </p>
        </div>
        {canCreate && (
          <Button asChild size="sm" className="h-9">
            <Link to="/os/nova">
              <Plus className="h-4 w-4 mr-1.5" /> Abrir Nova OS
            </Link>
          </Button>
        )}
      </div>

      {/* Unified executive metric bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-border rounded-lg border border-border overflow-hidden shadow-[var(--shadow-card)]">
        <MetricCell label="OS no pátio" value={stats.total} dotClass="bg-primary" hint="Total registrado" />
        <MetricCell label="No prazo" value={stats.ok} dotClass="bg-status-ok" hint="Dentro do SLA" />
        <MetricCell label="Em atenção" value={stats.warn} dotClass="bg-status-warn" hint="Acima de 70% do tempo" />
        <MetricCell label="Atrasadas" value={stats.late} dotClass="bg-status-late" hint="Prioridade imediata" highlight={stats.late > 0} />
      </div>

      {/* Filter tabs + Search + View switch */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <Tabs value={filtro} onValueChange={(v) => setFiltro(v as FiltroOs)} className="w-full lg:w-auto">
          <TabsList variant="underline" className="w-full lg:w-auto">
            <TabsTrigger value="todas">
              <span>Todas</span>
              <span className="text-xs text-muted-foreground tabular-nums">({stats.total})</span>
            </TabsTrigger>
            <TabsTrigger value="abertas">
              <span>Em aberto</span>
              <span className="text-xs text-muted-foreground tabular-nums">({stats.abertas})</span>
            </TabsTrigger>
            <TabsTrigger value="atrasadas">
              <span>Atrasadas</span>
              <span className={`text-xs tabular-nums ${stats.late > 0 ? "text-status-late font-semibold" : "text-muted-foreground"}`}>
                ({stats.late})
              </span>
            </TabsTrigger>
            <TabsTrigger value="finalizadas">
              <span>Finalizadas</span>
              <span className="text-xs text-muted-foreground tabular-nums">({stats.finalizadas})</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="flex items-center gap-2">
          <div className="relative flex-1 sm:w-72">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar placa, modelo ou cliente..."
              className="pl-9 h-9 bg-card border-border"
            />
          </div>
          <div className="inline-flex rounded-md border border-border bg-sidebar p-0.5 shrink-0">
            <Button
              type="button"
              size="sm"
              variant={modo === "kanban" ? "secondary" : "ghost"}
              className="h-8 px-2.5 text-xs"
              onClick={() => setModo("kanban")}
            >
              <LayoutGrid className="h-3.5 w-3.5 sm:mr-1.5" />
              <span className="hidden sm:inline">Colunas</span>
            </Button>
            <Button
              type="button"
              size="sm"
              variant={modo === "lista" ? "secondary" : "ghost"}
              className="h-8 px-2.5 text-xs"
              onClick={() => setModo("lista")}
            >
              <List className="h-3.5 w-3.5 sm:mr-1.5" />
              <span className="hidden sm:inline">Lista</span>
            </Button>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="py-12 text-sm text-muted-foreground">Carregando ordens de serviço...</div>
      ) : modo === "kanban" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3 items-start">
          {OS_STATUSES.map((status) => {
            const items = osFiltradas.filter((o: any) => o.status === status);
            return (
              <div key={status} className="rounded-lg border border-border bg-surface-subtle p-2.5 flex flex-col">
                <div className="flex items-center justify-between px-1.5 pb-2.5 mb-2 border-b border-border/70">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className={`h-2 w-2 rounded-full shrink-0 ${STAGE_DOT[status] ?? "bg-muted-foreground"}`} />
                    <h2 className="text-xs font-semibold tracking-tight text-foreground/90 truncate">{status}</h2>
                  </div>
                  <span className="text-[11px] font-mono text-muted-foreground tabular-nums">{items.length}</span>
                </div>

                <div className="space-y-2 min-h-[110px]">
                  {items.map((o: any) => {
                    const pct = computePct(o.status_updated_at, o.tempo_limite_minutos);
                    const pctClamped = Math.min(100, Math.max(4, Math.round(pct * 100)));
                    const color = statusColor(pct);
                    const bar = color === "late" ? "bg-status-late" : color === "warn" ? "bg-status-warn" : "bg-status-ok";
                    const pctText = color === "late" ? "text-status-late font-semibold" : color === "warn" ? "text-status-warn font-semibold" : "text-muted-foreground";

                    return (
                      <Card
                        key={o.id}
                        className="group relative p-3 hover:border-primary/50 hover:bg-accent/40 transition-colors overflow-hidden"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <Link to="/os/$id" params={{ id: o.id }} className="min-w-0 flex-1 space-y-2">
                            <VehiclePlate placa={o.veiculos?.placa} />
                            <div>
                              <div className="text-sm font-medium text-foreground truncate group-hover:text-primary transition-colors">
                                {o.veiculos?.modelo ?? "Veículo"}
                              </div>
                              <div className="text-xs text-muted-foreground truncate">
                                {o.veiculos?.clientes?.nome ?? "Cliente não informado"}
                              </div>
                            </div>
                          </Link>

                          {canDelete && (
                            <Button
                              type="button"
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 shrink-0 text-muted-foreground/50 hover:text-destructive hover:bg-destructive/10"
                              title="Excluir OS"
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                setOsParaExcluir(o);
                              }}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>

                        <Link to="/os/$id" params={{ id: o.id }} className="block mt-3 space-y-1.5">
                          <div className="flex items-center justify-between text-[11px]">
                            <span className="flex items-center gap-1 text-muted-foreground">
                              <Clock className="h-3 w-3" /> SLA
                            </span>
                            <span className={`font-mono tabular-nums ${pctText}`}>{Math.round(pct * 100)}%</span>
                          </div>
                          <div className="h-1 w-full rounded-full bg-muted overflow-hidden">
                            <div className={`h-full rounded-full ${bar}`} style={{ width: `${pctClamped}%` }} />
                          </div>
                        </Link>
                      </Card>
                    );
                  })}

                  {items.length === 0 && (
                    <div className="text-[11px] text-muted-foreground/40 text-center py-6 border border-dashed border-border/60 rounded-md">
                      Nenhum veículo
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <Card className="overflow-hidden">
          {osFiltradas.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">Nenhuma ordem de serviço encontrada.</div>
          ) : (
            <div className="divide-y divide-border">
              {osFiltradas.map((o: any) => {
                const pct = computePct(o.status_updated_at, o.tempo_limite_minutos);
                const color = statusColor(pct);
                const badgeCls =
                  color === "late"
                    ? "text-status-late border-status-late/40 bg-status-late/10"
                    : color === "warn"
                      ? "text-status-warn border-status-warn/40 bg-status-warn/10"
                      : "text-status-ok border-status-ok/40 bg-status-ok/10";
                return (
                  <div key={o.id} className="flex items-center justify-between gap-4 px-4 py-3 hover:bg-hover-surface transition-colors">
                    <Link to="/os/$id" params={{ id: o.id }} className="min-w-0 flex-1 flex items-center gap-3.5">
                      <VehiclePlate placa={o.veiculos?.placa} size="md" />
                      <div className="min-w-0">
                        <div className="font-medium text-sm text-foreground truncate">
                          {o.veiculos?.modelo ?? "Veículo"}
                        </div>
                        <div className="text-xs text-muted-foreground truncate">
                          {o.veiculos?.clientes?.nome ?? "Cliente"}
                          {o.sintomas ? ` · ${o.sintomas}` : ""}
                        </div>
                      </div>
                    </Link>

                    <div className="flex items-center gap-2 shrink-0">
                      <Badge variant="outline" className="hidden sm:inline-flex gap-1.5 font-normal">
                        <span className={`h-1.5 w-1.5 rounded-full ${STAGE_DOT[o.status] ?? "bg-muted-foreground"}`} />
                        {o.status}
                      </Badge>
                      <Badge variant="outline" className={`font-mono tabular-nums ${badgeCls}`}>
                        {Math.round(pct * 100)}%
                      </Badge>
                      <Button asChild size="sm" variant="outline" className="h-8">
                        <Link to="/os/$id" params={{ id: o.id }}>
                          Abrir <ArrowUpRight className="h-3.5 w-3.5 ml-1" />
                        </Link>
                      </Button>
                      {canDelete && (
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-8 w-8 text-muted-foreground hover:text-destructive hover:bg-destructive/10"
                          title="Excluir OS"
                          onClick={() => setOsParaExcluir(o)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      )}

      <AlertDialog open={!!osParaExcluir} onOpenChange={(open) => !open && setOsParaExcluir(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Excluir OS {osParaExcluir?.veiculos?.placa ? `(${osParaExcluir.veiculos.placa})` : ""}?
            </AlertDialogTitle>
            <AlertDialogDescription>
              Esta ação remove permanentemente a ordem de serviço de{" "}
              <strong>{osParaExcluir?.veiculos?.clientes?.nome ?? "cliente"}</strong> ({osParaExcluir?.veiculos?.modelo ?? "veículo"}),
              incluindo fotos de vistoria, itens de orçamento, versões e cobranças vinculadas. Não é possível desfazer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={excluindo}>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={confirmarExclusao}
              disabled={excluindo}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {excluindo ? "Excluindo..." : "Excluir OS"}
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
  value: number;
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
          className={`text-2xl font-bold tracking-tight tabular-nums ${highlight ? "text-status-late" : "text-foreground"}`}
          style={{ fontFamily: "Sora, sans-serif" }}
        >
          {value}
        </div>
        <div className="text-[11px] text-muted-foreground/80 mt-0.5">{hint}</div>
      </div>
    </div>
  );
}
