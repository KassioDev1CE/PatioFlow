import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { History, Search, Download } from "lucide-react";

export const Route = createFileRoute("/admin/auditoria")({
  head: () => ({
    meta: [
      { title: "Auditoria — Plataforma PatioFlow" },
      { name: "description", content: "Trilha de auditoria das ações realizadas na plataforma PatioFlow." },
      { property: "og:title", content: "Auditoria — Plataforma PatioFlow" },
      { property: "og:description", content: "Trilha de auditoria das ações realizadas na plataforma PatioFlow." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Auditoria,
});

function Auditoria() {
  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2" style={{ fontFamily: "Sora, sans-serif" }}>
          <History className="h-7 w-7 text-primary" /> Auditoria
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Registros de criação, alteração e exclusão nas oficinas da plataforma.
        </p>
      </header>
      <AuditoriaTab />
    </div>
  );
}

function AuditoriaTab() {
  const [entidade, setEntidade] = useState<string>("__all__");
  const [q, setQ] = useState("");
  const { data = [], isLoading } = useQuery({
    queryKey: ["admin-audit"],
    queryFn: async () => {
      const { data, error } = await supabase.from("audit_log")
        .select("*").order("created_at", { ascending: false }).limit(500);
      if (error) throw error;
      return data ?? [];
    },
  });

  const rows = useMemo(() => (data as any[]).filter((r: any) => {
    if (entidade !== "__all__" && r.entidade !== entidade) return false;
    if (q && !JSON.stringify(r).toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  }), [data, entidade, q]);

  function exportCsv() {
    const rowsCsv = [["Data", "Usuário", "Papel", "Entidade", "Ação", "ID"],
      ...rows.map((r: any) => [
        new Date(r.created_at).toLocaleString("pt-BR"),
        r.actor_nome ?? "", r.actor_role ?? "",
        r.entidade, r.acao, String(r.entidade_id ?? "").slice(0, 8),
      ])];
    const csv = rowsCsv.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(";")).join("\n");
    const blob = new Blob(["\ufeff" + csv], { type: "text/csv;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `patioflow-auditoria-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  }

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 flex-wrap">
        <CardTitle>Auditoria ({rows.length})</CardTitle>
        <div className="flex flex-wrap gap-2 items-center">
          <select className="h-9 rounded-md border border-border bg-background px-2 text-sm" value={entidade} onChange={(e) => setEntidade(e.target.value)}>
            <option value="__all__">Todas entidades</option>
            <option value="ordens_servico">Ordens de Serviço</option>
            <option value="itens_orcamento">Itens do Orçamento</option>
            <option value="pecas">Peças / Estoque</option>
          </select>
          <div className="relative">
            <Search className="h-4 w-4 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Buscar..." value={q} onChange={(e) => setQ(e.target.value)} className="pl-8 w-56" />
          </div>
          <Button size="sm" variant="outline" onClick={exportCsv}><Download className="h-3 w-3 mr-1" /> CSV</Button>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? <p className="text-sm text-muted-foreground">Carregando...</p> : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader><TableRow>
                <TableHead>Data/Hora</TableHead>
                <TableHead>Usuário</TableHead>
                <TableHead>Entidade</TableHead>
                <TableHead>Ação</TableHead>
                <TableHead>Alvo</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {rows.map((r: any) => (
                  <TableRow key={r.id}>
                    <TableCell className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString("pt-BR")}</TableCell>
                    <TableCell>
                      <div className="font-medium text-sm">{r.actor_nome ?? "—"}</div>
                      <div className="text-[10px] text-muted-foreground">{r.actor_role ?? ""}</div>
                    </TableCell>
                    <TableCell><Badge variant="outline" className="text-[10px]">{r.entidade}</Badge></TableCell>
                    <TableCell>
                      <Badge className="text-[10px]" variant={r.acao === "DELETE" ? "destructive" : r.acao === "INSERT" ? "default" : "secondary"}>
                        {r.acao}
                      </Badge>
                    </TableCell>
                    <TableCell className="font-mono text-[10px] text-muted-foreground">{String(r.entidade_id ?? "").slice(0, 8)}</TableCell>
                  </TableRow>
                ))}
                {rows.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-6">Sem registros.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
