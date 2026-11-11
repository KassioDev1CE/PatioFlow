import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { supabase } from "@/integrations/supabase/client";
import { useSession, saudacao } from "@/lib/session";
import { Building2, ClipboardList, DollarSign, Eye, TrendingUp, Users, AlertTriangle, Gauge } from "lucide-react";

export const Route = createFileRoute("/admin/")({
  head: () => ({
    meta: [
      { title: "Visão geral — Plataforma PatioFlow" },
      { name: "description", content: "Métricas globais, ordens de serviço e visualizações da plataforma." },
      { property: "og:title", content: "Visão geral — Plataforma PatioFlow" },
      { property: "og:description", content: "Métricas globais, ordens de serviço e visualizações da plataforma." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: VisaoGeral,
});

function VisaoGeral() {
  const { data: me } = useSession();
  const { data: metrics } = useQuery({
    queryKey: ["admin-metrics"],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("admin_metricas_globais");
      if (error) throw error;
      return (data ?? {}) as Record<string, any>;
    },
  });

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-6">
      <header>
        <p className="text-xs uppercase tracking-widest text-muted-foreground/80 mb-1">
          {saudacao()}{me?.nome ? `, ${me.nome.split(" ")[0]}` : ""}
        </p>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2" style={{ fontFamily: "Sora, sans-serif" }}>
          <Gauge className="h-7 w-7 text-primary" /> Visão geral da plataforma
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Panorama global de oficinas, usuários, ordens de serviço e acessos.
        </p>
      </header>

      <MetricsGrid m={metrics ?? {}} />

      <Tabs defaultValue="os" className="w-full">
        <TabsList>
          <TabsTrigger value="os"><ClipboardList className="h-4 w-4 mr-1" /> OS Recentes</TabsTrigger>
          <TabsTrigger value="views"><Eye className="h-4 w-4 mr-1" /> Visualizações</TabsTrigger>
        </TabsList>
        <TabsContent value="os"><OsRecentes /></TabsContent>
        <TabsContent value="views"><Visualizacoes /></TabsContent>
      </Tabs>
    </div>
  );
}

function Metric({ icon: Icon, label, value, sub }: any) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-3">
        <div
          className="h-10 w-10 rounded-lg flex items-center justify-center text-primary-foreground shadow-sm"
          style={{ background: "var(--gradient-primary, hsl(var(--primary)))" }}
        >
          <Icon className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
          <p className="text-2xl font-bold leading-tight">{value ?? "—"}</p>
          {sub && <p className="text-[11px] text-muted-foreground">{sub}</p>}
        </div>
      </div>
    </Card>
  );
}

function MetricsGrid({ m }: { m: any }) {
  const brl = (n: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(n ?? 0));
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
      <Metric icon={Building2} label="Oficinas" value={m.oficinas} />
      <Metric icon={Users} label="Usuários" value={m.usuarios} />
      <Metric icon={ClipboardList} label="OS abertas" value={m.os_abertas} sub={`${m.os_total ?? 0} no total`} />
      <Metric icon={TrendingUp} label="OS finalizadas" value={m.os_finalizadas} />
      <Metric icon={DollarSign} label="Faturamento pago" value={brl(m.faturamento_total)} />
      <Metric icon={DollarSign} label="Faturamento pendente" value={brl(m.faturamento_pendente)} />
      <Metric icon={Eye} label="Visualizações (30d)" value={m.visualizacoes_30d} sub={`${m.visualizacoes_hoje ?? 0} hoje`} />
      <Metric icon={AlertTriangle} label="Alertas estoque" value={m.alertas_estoque_abertos} sub={`${m.pecas_estoque ?? 0} peças`} />
    </div>
  );
}

function OsRecentes() {
  const { data = [], isLoading } = useQuery({
    queryKey: ["admin-os"],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("admin_listar_os_recentes", { _limit: 100 });
      if (error) throw error;
      return data ?? [];
    },
  });
  return (
    <Card className="mt-4">
      <CardHeader><CardTitle>OS Recentes ({data.length})</CardTitle></CardHeader>
      <CardContent>
        {isLoading ? <p className="text-sm text-muted-foreground">Carregando...</p> : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow><TableHead>Placa</TableHead><TableHead>Oficina</TableHead><TableHead>Status</TableHead><TableHead>Versão</TableHead><TableHead>Criada em</TableHead></TableRow></TableHeader>
              <TableBody>
                {(data as any[]).map((o: any) => (
                  <TableRow key={o.id}>
                    <TableCell className="font-mono">{o.placa}</TableCell>
                    <TableCell>{o.oficina_nome}</TableCell>
                    <TableCell><Badge variant="outline">{o.status}</Badge></TableCell>
                    <TableCell>v{o.versao ?? 1}</TableCell>
                    <TableCell className="text-xs text-muted-foreground">{new Date(o.created_at).toLocaleString("pt-BR")}</TableCell>
                  </TableRow>
                ))}
                {data.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-6">Sem ordens de serviço.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function Visualizacoes() {
  const { data = [], isLoading } = useQuery({
    queryKey: ["admin-views"],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("admin_listar_visualizacoes", { _limit: 200 });
      if (error) throw error;
      return data ?? [];
    },
  });
  return (
    <Card className="mt-4">
      <CardHeader>
        <CardTitle>Visualizações do link de acompanhamento</CardTitle>
        <p className="text-xs text-muted-foreground">Cada vez que um cliente consulta uma placa via /r/PLACA ou /acompanhar.</p>
      </CardHeader>
      <CardContent>
        {isLoading ? <p className="text-sm text-muted-foreground">Carregando...</p> : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow><TableHead>Data/hora</TableHead><TableHead>Placa</TableHead><TableHead>Oficina</TableHead><TableHead>Dispositivo</TableHead></TableRow></TableHeader>
              <TableBody>
                {(data as any[]).map((v: any) => (
                  <TableRow key={v.id}>
                    <TableCell className="text-xs">{new Date(v.created_at).toLocaleString("pt-BR")}</TableCell>
                    <TableCell className="font-mono">{v.placa}</TableCell>
                    <TableCell>{v.oficina_nome ?? <span className="text-muted-foreground italic">—</span>}</TableCell>
                    <TableCell className="text-xs text-muted-foreground truncate max-w-xs">{v.user_agent ?? "—"}</TableCell>
                  </TableRow>
                ))}
                {data.length === 0 && <TableRow><TableCell colSpan={4} className="text-center text-muted-foreground py-6">Ainda sem visualizações.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
