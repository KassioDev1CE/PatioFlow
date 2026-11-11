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
  Users, Search, ShieldCheck, ShieldOff, ArrowRightLeft, UserX, Ticket, Copy, KeyRound, Plus, Trash2,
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
import { useSession } from "@/lib/session";
import { toast } from "sonner";

export const Route = createFileRoute("/admin/acessos")({
  head: () => ({
    meta: [
      { title: "Acessos — Plataforma PatioFlow" },
      { name: "description", content: "Usuários, papéis e convites de acesso à plataforma PatioFlow." },
      { property: "og:title", content: "Acessos — Plataforma PatioFlow" },
      { property: "og:description", content: "Usuários, papéis e convites de acesso à plataforma PatioFlow." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Acessos,
});

function Acessos() {
  const { data: me } = useSession();

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-6">
      <header>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2" style={{ fontFamily: "Sora, sans-serif" }}>
          <Users className="h-7 w-7 text-primary" /> Acessos
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Gerencie usuários, papéis e convites das oficinas da plataforma.
        </p>
      </header>

      <Tabs defaultValue="usuarios" className="w-full">
        <TabsList>
          <TabsTrigger value="usuarios"><Users className="h-4 w-4 mr-1" /> Usuários</TabsTrigger>
          <TabsTrigger value="convites"><Ticket className="h-4 w-4 mr-1" /> Convites</TabsTrigger>
        </TabsList>
        <TabsContent value="usuarios"><UsuariosTab meId={me?.userId ?? ""} /></TabsContent>
        <TabsContent value="convites"><ConvitesTab /></TabsContent>
      </Tabs>
    </div>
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
    <Card className="mt-4">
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
    <Card className="mt-4">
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
