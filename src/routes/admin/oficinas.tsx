import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Building2, Search, Plus, Pencil, Trash2, Power, PowerOff } from "lucide-react";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader,
  DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/oficinas")({
  head: () => ({
    meta: [
      { title: "Oficinas — Plataforma PatioFlow" },
      { name: "description", content: "Gestão das oficinas (tenants) da plataforma PatioFlow." },
      { property: "og:title", content: "Oficinas — Plataforma PatioFlow" },
      { property: "og:description", content: "Gestão das oficinas da plataforma PatioFlow." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Oficinas,
});

function Oficinas() {
  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2" style={{ fontFamily: "Sora, sans-serif" }}>
          <Building2 className="h-7 w-7 text-primary" /> Oficinas
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Crie, renomeie, ative/desative e exclua os tenants da plataforma.
        </p>
      </header>
      <OficinasTab />
    </div>
  );
}

function OficinasTab() {
  const qc = useQueryClient();
  const { data: oficinas = [], isLoading } = useQuery({
    queryKey: ["admin-oficinas"],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("admin_listar_oficinas");
      if (error) throw error;
      return data ?? [];
    },
  });
  const [q, setQ] = useState("");
  const [novoNome, setNovoNome] = useState("");
  const [editando, setEditando] = useState<any>(null);

  const criar = useMutation({
    mutationFn: async (nome: string) => {
      const { error } = await (supabase.rpc as any)("admin_criar_oficina", { _nome: nome });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-oficinas"] }); setNovoNome(""); toast.success("Oficina criada"); },
    onError: (e: any) => toast.error(e.message ?? "Erro ao criar"),
  });
  const atualizar = useMutation({
    mutationFn: async (p: { id: string; nome?: string; ativa?: boolean }) => {
      const { error } = await (supabase.rpc as any)("admin_atualizar_oficina", {
        _oficina_id: p.id, _nome: p.nome ?? null, _ativa: p.ativa ?? null,
      });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-oficinas"] }); setEditando(null); toast.success("Oficina atualizada"); },
    onError: (e: any) => toast.error(e.message ?? "Erro"),
  });
  const excluir = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase.rpc as any)("admin_excluir_oficina", { _oficina_id: id });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-oficinas"] }); toast.success("Oficina excluída"); },
    onError: (e: any) => toast.error(e.message ?? "Erro ao excluir"),
  });

  const rows = useMemo(() => (oficinas as any[]).filter((o) => o.nome?.toLowerCase().includes(q.toLowerCase())), [oficinas, q]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 flex-wrap">
        <CardTitle>Oficinas ({oficinas.length})</CardTitle>
        <div className="flex gap-2 items-center flex-wrap">
          <div className="relative">
            <Search className="h-4 w-4 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Buscar oficina..." value={q} onChange={(e) => setQ(e.target.value)} className="pl-8 w-64" />
          </div>
          <Dialog>
            <DialogTrigger asChild>
              <Button size="sm"><Plus className="h-4 w-4 mr-1" /> Nova oficina</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Nova oficina</DialogTitle>
                <DialogDescription>Crie um novo tenant. Você poderá vincular um dono depois pela aba Acessos.</DialogDescription>
              </DialogHeader>
              <div className="space-y-2">
                <Label>Nome da oficina</Label>
                <Input value={novoNome} onChange={(e) => setNovoNome(e.target.value)} placeholder="Ex.: Auto Center Central" />
              </div>
              <DialogFooter>
                <Button disabled={!novoNome.trim() || criar.isPending} onClick={() => criar.mutate(novoNome.trim())}>
                  {criar.isPending ? "Criando..." : "Criar"}
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? <p className="text-sm text-muted-foreground">Carregando...</p> : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Oficina</TableHead>
                  <TableHead>Criada em</TableHead>
                  <TableHead className="text-right">Membros</TableHead>
                  <TableHead className="text-right">OS</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((o: any) => (
                  <TableRow key={o.id}>
                    <TableCell className="font-medium">
                      {o.nome}
                      {o.ativa === false && <Badge variant="destructive" className="ml-2 text-[10px]">inativa</Badge>}
                    </TableCell>
                    <TableCell className="text-muted-foreground">{new Date(o.criada_em).toLocaleDateString("pt-BR")}</TableCell>
                    <TableCell className="text-right">{o.total_membros}</TableCell>
                    <TableCell className="text-right">{o.total_os}</TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-1 justify-end">
                        <Button size="icon" variant="ghost" title="Renomear" onClick={() => setEditando(o)}>
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                        <Button size="icon" variant="ghost" title={o.ativa === false ? "Ativar" : "Desativar"}
                          onClick={() => atualizar.mutate({ id: o.id, ativa: !(o.ativa !== false) })}>
                          {o.ativa === false ? <Power className="h-3.5 w-3.5" /> : <PowerOff className="h-3.5 w-3.5" />}
                        </Button>
                        <AlertDialog>
                          <AlertDialogTrigger asChild>
                            <Button size="icon" variant="ghost" title="Excluir"><Trash2 className="h-3.5 w-3.5 text-destructive" /></Button>
                          </AlertDialogTrigger>
                          <AlertDialogContent>
                            <AlertDialogHeader>
                              <AlertDialogTitle>Excluir "{o.nome}"?</AlertDialogTitle>
                              <AlertDialogDescription>
                                Esta ação é permanente e apagará todos os dados vinculados (usuários, OS, peças, financeiro).
                                Se houver dados, considere <b>desativar</b> a oficina em vez de excluir.
                              </AlertDialogDescription>
                            </AlertDialogHeader>
                            <AlertDialogFooter>
                              <AlertDialogCancel>Cancelar</AlertDialogCancel>
                              <AlertDialogAction onClick={() => excluir.mutate(o.id)} className="bg-destructive text-destructive-foreground">
                                Excluir permanentemente
                              </AlertDialogAction>
                            </AlertDialogFooter>
                          </AlertDialogContent>
                        </AlertDialog>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {rows.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-6">Nenhuma oficina encontrada.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        )}

        <Dialog open={!!editando} onOpenChange={(v) => !v && setEditando(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Renomear oficina</DialogTitle>
            </DialogHeader>
            <div className="space-y-2">
              <Label>Nome</Label>
              <Input value={editando?.nome ?? ""} onChange={(e) => setEditando({ ...editando, nome: e.target.value })} />
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setEditando(null)}>Cancelar</Button>
              <Button onClick={() => atualizar.mutate({ id: editando.id, nome: editando.nome })}>Salvar</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
