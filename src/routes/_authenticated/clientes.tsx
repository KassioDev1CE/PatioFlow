import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { RequireRole } from "@/components/RequireRole";
import { AlertTriangle, CheckCircle2, Search, ShieldBan, Users, ArrowUpRight } from "lucide-react";
import { useMemo, useState } from "react";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/clientes")({
  head: () => ({
    meta: [
      { name: "description", content: "Clientes e controle de crédito da oficina." },
      { property: "og:title", content: "Clientes — PatioFlow" },
      { property: "og:description", content: "Clientes e controle de crédito da oficina." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Clientes — PatioFlow" },
    ],
  }),
  component: () => (
    <RequireRole allow={["owner", "atendente"]}>
      <Clientes />
    </RequireRole>
  ),
});

type FiltroCliente = "todos" | "inadimplentes" | "prazo" | "bloqueados";

function Clientes() {
  const qc = useQueryClient();
  const [busca, setBusca] = useState("");
  const [tab, setTab] = useState<FiltroCliente>("todos");

  const { data: clientes = [] } = useQuery({
    queryKey: ["clientes"],
    queryFn: async () => (await supabase.from("clientes").select("*").order("nome")).data ?? [],
  });

  async function updateCredito(id: string, status_credito: string) {
    const { error } = await supabase.from("clientes").update({ status_credito }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Status de crédito atualizado");
    qc.invalidateQueries({ queryKey: ["clientes"] });
  }

  const counts = useMemo(() => ({
    todos: clientes.length,
    inadimplentes: (clientes as any[]).filter((c) => c.inadimplente).length,
    prazo: (clientes as any[]).filter((c) => c.status_credito === "Liberado para A Prazo").length,
    bloqueados: (clientes as any[]).filter((c) => c.status_credito === "Bloqueado").length,
  }), [clientes]);

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return (clientes as any[]).filter((c) => {
      if (tab === "inadimplentes" && !c.inadimplente) return false;
      if (tab === "prazo" && c.status_credito !== "Liberado para A Prazo") return false;
      if (tab === "bloqueados" && c.status_credito !== "Bloqueado") return false;
      if (!q) return true;
      return c.nome?.toLowerCase().includes(q) || c.whatsapp?.toLowerCase().includes(q);
    });
  }, [clientes, busca, tab]);

  return (
    <div className="p-4 sm:p-8 max-w-5xl mx-auto space-y-6">
      <div>
        <p className="text-xs uppercase tracking-widest text-muted-foreground/80 mb-1">Base de clientes</p>
        <h1 className="text-3xl font-bold tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>Clientes</h1>
      </div>

      <Tabs value={tab} onValueChange={(v) => setTab(v as FiltroCliente)} className="space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <TabsList>
            <TabsTrigger value="todos">
              <Users className="h-4 w-4" />
              <span>Todos</span>
              <Badge variant="secondary" className="ml-0.5 rounded-full px-1.5 h-5 text-[11px]">{counts.todos}</Badge>
            </TabsTrigger>
            <TabsTrigger value="prazo">
              <CheckCircle2 className="h-4 w-4" />
              <span>Liberado A Prazo</span>
              <Badge variant="secondary" className="ml-0.5 rounded-full px-1.5 h-5 text-[11px]">{counts.prazo}</Badge>
            </TabsTrigger>
            <TabsTrigger value="inadimplentes">
              <AlertTriangle className="h-4 w-4" />
              <span>Inadimplentes</span>
              <Badge variant={counts.inadimplentes > 0 ? "destructive" : "secondary"} className="ml-0.5 rounded-full px-1.5 h-5 text-[11px]">
                {counts.inadimplentes}
              </Badge>
            </TabsTrigger>
            <TabsTrigger value="bloqueados">
              <ShieldBan className="h-4 w-4" />
              <span>Bloqueados</span>
              <Badge variant="secondary" className="ml-0.5 rounded-full px-1.5 h-5 text-[11px]">{counts.bloqueados}</Badge>
            </TabsTrigger>
          </TabsList>

          <div className="relative w-full lg:w-72">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={busca}
              onChange={(e) => setBusca(e.target.value)}
              placeholder="Buscar nome ou WhatsApp..."
              className="pl-9 bg-card/70"
            />
          </div>
        </div>

        {(["todos", "prazo", "inadimplentes", "bloqueados"] as FiltroCliente[]).map((tabKey) => (
          <TabsContent key={tabKey} value={tabKey}>
            <Card>
              <CardHeader><CardTitle className="text-base">{filtrados.length} clientes nesta lista</CardTitle></CardHeader>
              <CardContent className="space-y-2.5">
                {filtrados.map((c: any) => (
                  <div key={c.id} className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 border border-border/60 bg-background/35 rounded-xl">
                    <Link to="/clientes/$id" params={{ id: c.id }} className="min-w-0 group flex items-center gap-3">
                      <div className="h-9 w-9 rounded-lg bg-primary/15 border border-primary/25 flex items-center justify-center text-primary text-xs font-bold shrink-0">
                        {c.nome?.charAt(0)?.toUpperCase() ?? "?"}
                      </div>
                      <div className="min-w-0">
                        <div className="font-semibold truncate flex items-center gap-1.5 group-hover:text-primary transition-colors">
                          <span className="truncate">{c.nome}</span>
                          <ArrowUpRight className="h-3.5 w-3.5 opacity-60 shrink-0" />
                        </div>
                        <div className="text-xs text-muted-foreground truncate">{c.whatsapp}</div>
                      </div>
                    </Link>
                    <div className="flex items-center gap-2 shrink-0">
                      {c.inadimplente && <Badge variant="destructive">Inadimplente</Badge>}
                      <Select value={c.status_credito} onValueChange={(v) => updateCredito(c.id, v)}>
                        <SelectTrigger className="w-52 bg-background/50"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="Apenas À Vista">Apenas À Vista</SelectItem>
                          <SelectItem value="Liberado para A Prazo">Liberado para A Prazo</SelectItem>
                          <SelectItem value="Bloqueado">Bloqueado</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                ))}
                {filtrados.length === 0 && (
                  <p className="text-muted-foreground text-sm py-4 text-center">
                    {clientes.length === 0 ? "Nenhum cliente ainda. Abra uma OS para cadastrar." : "Nenhum cliente encontrado nesta aba."}
                  </p>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}
