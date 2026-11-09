import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  Shield, Building2, Users, ClipboardList, Eye, DollarSign, TrendingUp, Package,
  AlertTriangle, Search, ShieldCheck, ShieldOff, Loader2, Lock, History, Download,
  Plus, Pencil, Trash2, Power, PowerOff, ArrowRightLeft, UserX, Ticket, Copy, KeyRound,
} from "lucide-react";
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
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useSession, saudacao } from "@/lib/session";
import { toast } from "sonner";
import { PlatformFinance } from '@/components/PlatformFinance';

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Super Admin — PatioFlow" },
      { name: "description", content: "Painel completo de gerenciamento do sistema PatioFlow." },
      { property: 'og:title', content: 'Super Admin — PatioFlow' },
      { property: 'og:description', content: 'Gerenciamento das oficinas e cobranças de acesso à plataforma PatioFlow.' },
      { property: 'og:type', content: 'website' },
      { name: 'twitter:card', content: 'summary_large_image' },
    ],
  }),
  component: Admin,
});

const ROLES = ["super_admin", "owner", "atendente", "mecanico"] as const;

function Admin() {
  const { data: me, isLoading } = useSession();
  const isSuper = me?.role === "super_admin";

  if (isLoading) {
    return (
      <div className="p-8 flex items-center justify-center text-muted-foreground gap-2">
        <Loader2 className="h-4 w-4 animate-spin" /> Validando acesso...
      </div>
    );
  }
  if (!me) return null;
  if (!isSuper) {
    return (
      <div className="p-4 sm:p-8 max-w-2xl mx-auto">
        <Card className="border-destructive/40">
          <CardContent className="p-6 flex items-start gap-3">
            <Lock className="h-6 w-6 text-destructive shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Acesso restrito</p>
              <p className="text-sm text-muted-foreground mt-1">
                Esta área é exclusiva para Super Administradores. Seu papel atual: <Badge variant="outline" className="ml-1">{me.role}</Badge>
              </p>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return <AdminPanel me={me} />;
}

function AdminPanel({ me }: { me: any }) {
  const { data: metrics } = useQuery({
    queryKey: ["admin-metrics"],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("admin_metricas_globais");
      if (error) throw error;
      return data ?? {};
    },
  });

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-6">
      <header>
        <p className="text-xs uppercase tracking-widest text-muted-foreground/80 mb-1">
          {saudacao()}{me?.nome ? `, ${me.nome.split(" ")[0]}` : ""}
        </p>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2" style={{ fontFamily: "Sora, sans-serif" }}>
          <Shield className="h-7 w-7 text-primary" /> Painel Super Admin
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Visão global de todas as oficinas, usuários, ordens de serviço e visualizações do sistema.
        </p>
      </header>

      <MetricsGrid m={metrics ?? {}} />

      <Tabs defaultValue="oficinas" className="w-full">
        <TabsList className="w-full flex-wrap h-auto justify-start">
          <TabsTrigger value="oficinas"><Building2 className="h-4 w-4 mr-1" /> Oficinas</TabsTrigger>
          <TabsTrigger value="usuarios"><Users className="h-4 w-4 mr-1" /> Usuários</TabsTrigger>
          <TabsTrigger value="convites"><Ticket className="h-4 w-4 mr-1" /> Convites</TabsTrigger>
          <TabsTrigger value="financeiro"><DollarSign className="h-4 w-4 mr-1" /> Financeiro da plataforma</TabsTrigger>
          <TabsTrigger value="os"><ClipboardList className="h-4 w-4 mr-1" /> OS Recentes</TabsTrigger>
          <TabsTrigger value="visualizacoes"><Eye className="h-4 w-4 mr-1" /> Visualizações</TabsTrigger>
          <TabsTrigger value="auditoria"><History className="h-4 w-4 mr-1" /> Auditoria</TabsTrigger>
        </TabsList>

        <TabsContent value="oficinas"><OficinasTab /></TabsContent>
        <TabsContent value="usuarios"><UsuariosTab meId={me.userId} /></TabsContent>
        <TabsContent value="convites"><ConvitesTab /></TabsContent>
        <TabsContent value="financeiro"><PlatformFinance /></TabsContent>
        <TabsContent value="os"><OsRecentesTab /></TabsContent>
        <TabsContent value="visualizacoes"><VisualizacoesTab /></TabsContent>
        <TabsContent value="auditoria"><AuditoriaTab /></TabsContent>
      </Tabs>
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

function Metric({ icon: Icon, label, value, sub }: any) {
  return (
    <Card className="p-4">
      <div className="flex items-center gap-3">
        <div className="h-10 w-10 rounded-lg flex items-center justify-center text-primary-foreground shadow-sm"
             style={{ background: "var(--gradient-primary, hsl(var(--primary)))" }}>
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
                <DialogDescription>Crie um novo tenant. Você poderá vincular um dono depois pela aba Usuários.</DialogDescription>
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

function UsuariosTab({ meId }: { meId: string }) {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [movendo, setMovendo] = useState<any>(null);
  const [novaOficina, setNovaOficina] = useState<string>("");
  const [alterandoRole, setAlterandoRole] = useState<any>(null);
  const [novoRole, setNovoRole] = useState<string>("mecanico");
  const { data: usuarios = [], isLoading } = useQuery({
    queryKey: ["admin-usuarios"],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("admin_listar_usuarios");
      if (error) throw error;
      return data ?? [];
    },
  });
  const { data: oficinas = [] } = useQuery({
    queryKey: ["admin-oficinas"],
    queryFn: async () => {
      const { data } = await (supabase.rpc as any)("admin_listar_oficinas");
      return data ?? [];
    },
  });

  const toggle = useMutation({
    mutationFn: async (p: { userId: string; role: string; conceder: boolean }) => {
      const { error } = await (supabase.rpc as any)("admin_definir_role", {
        _user_id: p.userId, _role: p.role, _conceder: p.conceder,
      });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-usuarios"] }); toast.success("Papel atualizado"); },
    onError: (e: any) => toast.error(e.message ?? "Falha ao atualizar"),
  });
  const mover = useMutation({
    mutationFn: async (p: { userId: string; oficinaId: string }) => {
      const { error } = await (supabase.rpc as any)("admin_mover_usuario", { _user_id: p.userId, _oficina_id: p.oficinaId });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-usuarios"] }); setMovendo(null); toast.success("Usuário transferido"); },
    onError: (e: any) => toast.error(e.message ?? "Falha"),
  });
  const excluirUser = useMutation({
    mutationFn: async (userId: string) => {
      const { error } = await (supabase.rpc as any)("admin_excluir_usuario", { _user_id: userId });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-usuarios"] }); toast.success("Usuário excluído"); },
    onError: (e: any) => toast.error(e.message ?? "Falha"),
  });
  const trocarRole = useMutation({
    mutationFn: async (p: { userId: string; role: string }) => {
      const { error } = await (supabase.rpc as any)("admin_definir_role_v2", { _user_id: p.userId, _role: p.role });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-usuarios"] }); setAlterandoRole(null); toast.success("Papel alterado"); },
    onError: (e: any) => toast.error(e.message ?? "Falha ao alterar papel"),
  });

  const rows = useMemo(() => (usuarios as any[]).filter((u) => {
    const s = q.toLowerCase();
    return !s || u.nome?.toLowerCase().includes(s) || u.email?.toLowerCase().includes(s) || u.oficina_nome?.toLowerCase().includes(s);
  }), [usuarios, q]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 flex-wrap">
        <CardTitle>Usuários ({usuarios.length})</CardTitle>
        <div className="relative">
          <Search className="h-4 w-4 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <Input placeholder="Buscar usuário/oficina..." value={q} onChange={(e) => setQ(e.target.value)} className="pl-8 w-64" />
        </div>
      </CardHeader>
      <CardContent>
        {isLoading ? <p className="text-sm text-muted-foreground">Carregando...</p> : (
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Usuário</TableHead>
                  <TableHead>Oficina</TableHead>
                  <TableHead>Papéis</TableHead>
                  <TableHead>Último acesso</TableHead>
                  <TableHead className="text-right">Ações</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {rows.map((u: any) => {
                  const roles: string[] = u.roles ?? [];
                  const isSelf = u.user_id === meId;
                  const isSuper = roles.includes("super_admin");
                  return (
                    <TableRow key={u.user_id}>
                      <TableCell>
                        <div className="font-medium">{u.nome || "(sem nome)"}</div>
                        <div className="text-xs text-muted-foreground">{u.email}</div>
                      </TableCell>
                      <TableCell>{u.oficina_nome ?? <span className="text-muted-foreground italic">—</span>}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1">
                          {roles.length === 0 && <span className="text-xs text-muted-foreground">—</span>}
                          {roles.map((r) => (
                            <Badge key={r} variant={r === "super_admin" ? "default" : "secondary"} className="text-[10px]">{r}</Badge>
                          ))}
                        </div>
                      </TableCell>
                      <TableCell className="text-xs text-muted-foreground">
                        {u.ultimo_login ? new Date(u.ultimo_login).toLocaleString("pt-BR") : "nunca"}
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex gap-1 justify-end flex-wrap">
                          <Button size="sm" variant={isSuper ? "outline" : "secondary"}
                            disabled={isSelf || toggle.isPending}
                            onClick={() => toggle.mutate({ userId: u.user_id, role: "super_admin", conceder: !isSuper })}>
                            {isSuper ? <ShieldOff className="h-3 w-3 mr-1" /> : <ShieldCheck className="h-3 w-3 mr-1" />}
                            {isSuper ? "Rem. admin" : "Admin"}
                          </Button>
                          <Button size="sm" variant="outline" disabled={isSelf || isSuper}
                            onClick={() => {
                              const cur = roles.find((r) => r !== "super_admin") ?? "mecanico";
                              setNovoRole(cur); setAlterandoRole(u);
                            }}>
                            <KeyRound className="h-3 w-3 mr-1" /> Papel
                          </Button>
                          <Button size="sm" variant="outline" disabled={isSelf}
                            onClick={() => { setMovendo(u); setNovaOficina(u.oficina_id ?? ""); }}>
                            <ArrowRightLeft className="h-3 w-3 mr-1" /> Mover
                          </Button>
                          <AlertDialog>
                            <AlertDialogTrigger asChild>
                              <Button size="sm" variant="outline" disabled={isSelf}>
                                <UserX className="h-3 w-3 mr-1 text-destructive" /> Excluir
                              </Button>
                            </AlertDialogTrigger>
                            <AlertDialogContent>
                              <AlertDialogHeader>
                                <AlertDialogTitle>Excluir {u.nome || u.email}?</AlertDialogTitle>
                                <AlertDialogDescription>
                                  O usuário perderá acesso ao sistema imediatamente. Esta ação é permanente.
                                </AlertDialogDescription>
                              </AlertDialogHeader>
                              <AlertDialogFooter>
                                <AlertDialogCancel>Cancelar</AlertDialogCancel>
                                <AlertDialogAction className="bg-destructive text-destructive-foreground"
                                  onClick={() => excluirUser.mutate(u.user_id)}>
                                  Excluir usuário
                                </AlertDialogAction>
                              </AlertDialogFooter>
                            </AlertDialogContent>
                          </AlertDialog>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {rows.length === 0 && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground py-6">Nenhum usuário.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        )}

        <Dialog open={!!movendo} onOpenChange={(v) => !v && setMovendo(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Transferir {movendo?.nome || movendo?.email}</DialogTitle>
              <DialogDescription>
                Escolha a oficina de destino. Os papéis do usuário serão reatribuídos à nova oficina.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label>Oficina de destino</Label>
              <Select value={novaOficina} onValueChange={setNovaOficina}>
                <SelectTrigger><SelectValue placeholder="Selecione uma oficina" /></SelectTrigger>
                <SelectContent>
                  {(oficinas as any[]).map((o) => (
                    <SelectItem key={o.id} value={o.id}>{o.nome}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setMovendo(null)}>Cancelar</Button>
              <Button disabled={!novaOficina || mover.isPending}
                onClick={() => mover.mutate({ userId: movendo.user_id, oficinaId: novaOficina })}>
                {mover.isPending ? "Movendo..." : "Confirmar transferência"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        <Dialog open={!!alterandoRole} onOpenChange={(v) => !v && setAlterandoRole(null)}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Alterar papel de {alterandoRole?.nome || alterandoRole?.email}</DialogTitle>
              <DialogDescription>
                O papel atual será substituído pelo escolhido, mantendo o vínculo com a oficina do usuário.
              </DialogDescription>
            </DialogHeader>
            <div className="space-y-2">
              <Label>Novo papel</Label>
              <Select value={novoRole} onValueChange={setNovoRole}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="owner">Dono da oficina</SelectItem>
                  <SelectItem value="atendente">Atendente</SelectItem>
                  <SelectItem value="mecanico">Mecânico</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <DialogFooter>
              <Button variant="outline" onClick={() => setAlterandoRole(null)}>Cancelar</Button>
              <Button disabled={trocarRole.isPending}
                onClick={() => trocarRole.mutate({ userId: alterandoRole.user_id, role: novoRole })}>
                {trocarRole.isPending ? "Salvando..." : "Confirmar"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}

function ConvitesTab() {
  const qc = useQueryClient();
  const [q, setQ] = useState("");
  const [criando, setCriando] = useState(false);
  const [novoOficina, setNovoOficina] = useState("");
  const [novoRole, setNovoRole] = useState("mecanico");
  const [nome, setNome] = useState("");
  const [email, setEmail] = useState("");
  const [telefone, setTelefone] = useState("");

  const { data: oficinas = [] } = useQuery({
    queryKey: ["admin-oficinas"],
    queryFn: async () => {
      const { data } = await (supabase.rpc as any)("admin_listar_oficinas");
      return data ?? [];
    },
  });
  const { data = [], isLoading } = useQuery({
    queryKey: ["admin-convites"],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("admin_listar_convites");
      if (error) throw error;
      return data ?? [];
    },
  });

  const criar = useMutation({
    mutationFn: async () => {
      if (!novoOficina) throw new Error("Selecione a oficina");
      const { data, error } = await (supabase.rpc as any)("admin_criar_convite", {
        _oficina_id: novoOficina, _role: novoRole,
        _nome: nome || null, _email: email || null, _telefone: telefone || null, _expira_em: null,
      });
      if (error) throw error;
      return data?.[0];
    },
    onSuccess: (res: any) => {
      qc.invalidateQueries({ queryKey: ["admin-convites"] });
      setCriando(false); setNome(""); setEmail(""); setTelefone("");
      if (res?.codigo) {
        navigator.clipboard?.writeText(res.codigo).catch(() => {});
        toast.success(`Convite ${res.codigo} criado e copiado`);
      } else {
        toast.success("Convite criado");
      }
    },
    onError: (e: any) => toast.error(e.message ?? "Falha ao criar convite"),
  });
  const revogar = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await (supabase.rpc as any)("admin_revogar_convite", { _id: id });
      if (error) throw error;
    },
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["admin-convites"] }); toast.success("Convite revogado"); },
    onError: (e: any) => toast.error(e.message ?? "Falha"),
  });

  const rows = useMemo(() => (data as any[]).filter((c) => {
    const s = q.toLowerCase();
    return !s || c.codigo?.toLowerCase().includes(s) || c.oficina_nome?.toLowerCase().includes(s)
      || c.nome_convidado?.toLowerCase().includes(s) || c.email_convidado?.toLowerCase().includes(s);
  }), [data, q]);

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2 flex-wrap">
        <CardTitle>Convites ({data.length})</CardTitle>
        <div className="flex gap-2 items-center flex-wrap">
          <div className="relative">
            <Search className="h-4 w-4 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input placeholder="Buscar convite..." value={q} onChange={(e) => setQ(e.target.value)} className="pl-8 w-64" />
          </div>
          <Dialog open={criando} onOpenChange={setCriando}>
            <DialogTrigger asChild>
              <Button size="sm"><Plus className="h-4 w-4 mr-1" /> Novo convite</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Gerar convite</DialogTitle>
                <DialogDescription>
                  O código gerado permite ao convidado se cadastrar diretamente na oficina e papel selecionados.
                </DialogDescription>
              </DialogHeader>
              <div className="space-y-3">
                <div className="space-y-1">
                  <Label>Oficina</Label>
                  <Select value={novoOficina} onValueChange={setNovoOficina}>
                    <SelectTrigger><SelectValue placeholder="Selecione uma oficina" /></SelectTrigger>
                    <SelectContent>
                      {(oficinas as any[]).map((o) => (
                        <SelectItem key={o.id} value={o.id}>{o.nome}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label>Papel</Label>
                  <Select value={novoRole} onValueChange={setNovoRole}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      <SelectItem value="owner">Dono da oficina</SelectItem>
                      <SelectItem value="atendente">Atendente</SelectItem>
                      <SelectItem value="mecanico">Mecânico</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1"><Label>Nome (opcional)</Label><Input value={nome} onChange={(e) => setNome(e.target.value)} /></div>
                  <div className="space-y-1"><Label>Telefone (opcional)</Label><Input value={telefone} onChange={(e) => setTelefone(e.target.value)} /></div>
                </div>
                <div className="space-y-1"><Label>E-mail (opcional)</Label><Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} /></div>
              </div>
              <DialogFooter>
                <Button variant="outline" onClick={() => setCriando(false)}>Cancelar</Button>
                <Button disabled={!novoOficina || criar.isPending} onClick={() => criar.mutate()}>
                  {criar.isPending ? "Gerando..." : "Gerar convite"}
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
              <TableHeader><TableRow>
                <TableHead>Código</TableHead>
                <TableHead>Oficina</TableHead>
                <TableHead>Papel</TableHead>
                <TableHead>Convidado</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Expira</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow></TableHeader>
              <TableBody>
                {rows.map((c: any) => (
                  <TableRow key={c.id}>
                    <TableCell className="font-mono text-xs">{c.codigo}</TableCell>
                    <TableCell>{c.oficina_nome ?? "—"}</TableCell>
                    <TableCell><Badge variant="secondary" className="text-[10px]">{c.role}</Badge></TableCell>
                    <TableCell className="text-xs">
                      <div>{c.nome_convidado ?? <span className="text-muted-foreground italic">—</span>}</div>
                      <div className="text-muted-foreground">{c.email_convidado ?? c.telefone_convidado ?? ""}</div>
                    </TableCell>
                    <TableCell>
                      <Badge className="text-[10px]"
                        variant={c.status === "Usado" ? "default" : c.status === "Expirado" ? "destructive" : "outline"}>
                        {c.status}
                      </Badge>
                      {c.usado_por_nome && <div className="text-[10px] text-muted-foreground mt-1">por {c.usado_por_nome}</div>}
                    </TableCell>
                    <TableCell className="text-xs text-muted-foreground">
                      {c.expira_em ? new Date(c.expira_em).toLocaleDateString("pt-BR") : "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex gap-1 justify-end">
                        <Button size="icon" variant="ghost" title="Copiar código"
                          onClick={() => { navigator.clipboard?.writeText(c.codigo); toast.success("Código copiado"); }}>
                          <Copy className="h-3.5 w-3.5" />
                        </Button>
                        {c.status === "Pendente" && (
                          <Button size="icon" variant="ghost" title="Revogar"
                            onClick={() => revogar.mutate(c.id)}>
                            <Trash2 className="h-3.5 w-3.5 text-destructive" />
                          </Button>
                        )}
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
                {rows.length === 0 && <TableRow><TableCell colSpan={7} className="text-center text-muted-foreground py-6">Nenhum convite ainda. Clique em "Novo convite" para gerar o primeiro.</TableCell></TableRow>}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function OsRecentesTab() {
  const { data = [], isLoading } = useQuery({
    queryKey: ["admin-os"],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("admin_listar_os_recentes", { _limit: 100 });
      if (error) throw error;
      return data ?? [];
    },
  });
  return (
    <Card>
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
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function VisualizacoesTab() {
  const { data = [], isLoading } = useQuery({
    queryKey: ["admin-views"],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("admin_listar_visualizacoes", { _limit: 200 });
      if (error) throw error;
      return data ?? [];
    },
  });
  return (
    <Card>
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