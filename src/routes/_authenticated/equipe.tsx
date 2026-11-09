import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getOficinaId } from "@/lib/patio";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { toast } from "sonner";
import { useEffect, useState } from "react";
import { Copy, Users, Plus, Check, ShieldCheck } from "lucide-react";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/equipe")({
  head: () => ({
    meta: [
      { property: "og:title", content: "Equipe — PatioFlow" },
      { property: "og:description", content: "Convide mecânicos e atendentes e gerencie o time da oficina." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Equipe — PatioFlow" },
      { name: "description", content: "Convide mecânicos e atendentes e gerencie o time da oficina." },
    ],
  }),
  component: Equipe,
});

function gerarCodigo(role: string) {
  const prefix = role === "mecanico" ? "MEC" : role === "atendente" ? "ATD" : "OFC";
  const r = Math.random().toString(36).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
  return `${prefix}-${r}`;
}

function Equipe() {
  const qc = useQueryClient();
  const [role, setRole] = useState<"mecanico" | "atendente">("mecanico");
  const [isOwner, setIsOwner] = useState(false);
  const [nomeConvidado, setNomeConvidado] = useState("");
  const [telefoneConvidado, setTelefoneConvidado] = useState("");
  const [emailConvidado, setEmailConvidado] = useState("");

  useEffect(() => {
    (async () => {
      const { data } = await supabase.auth.getUser();
      if (!data.user) return;
      const { data: r } = await supabase.from("user_roles").select("role").eq("user_id", data.user.id);
      setIsOwner((r ?? []).some((x: any) => x.role === "owner"));
    })();
  }, []);

  const { data: codigos = [] } = useQuery({
    queryKey: ["codigos-convite"],
    queryFn: async () => (await supabase.from("codigos_convite").select("*").order("created_at", { ascending: false })).data ?? [],
  });

  const { data: membros = [] } = useQuery({
    queryKey: ["membros-oficina"],
    queryFn: async () => {
      const { data } = await supabase
        .from("user_roles")
        .select("user_id, role, profiles!inner(id, nome)");
      return (data ?? []) as any[];
    },
  });

  async function criar() {
    if (!nomeConvidado.trim()) return toast.error("Informe o nome do convidado");
    const oficina_id = await getOficinaId();
    const { data: u } = await supabase.auth.getUser();
    if (!u.user) return;
    const codigo = gerarCodigo(role);
    const expira = new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString();
    const { error } = await supabase.from("codigos_convite").insert({
      oficina_id, codigo, role, criado_por: u.user.id, expira_em: expira,
      nome_convidado: nomeConvidado.trim(),
      telefone_convidado: telefoneConvidado.trim() || null,
      email_convidado: emailConvidado.trim() || null,
    } as any);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["codigos-convite"] });
    toast.success(`Código ${codigo} criado para ${nomeConvidado} — válido por 7 dias`);
    setNomeConvidado(""); setTelefoneConvidado(""); setEmailConvidado("");
  }

  async function revogar(id: string) {
    await supabase.from("codigos_convite").delete().eq("id", id);
    qc.invalidateQueries({ queryKey: ["codigos-convite"] });
  }

  function copiar(cod: string) {
    navigator.clipboard?.writeText(cod);
    toast.success("Código copiado");
  }

  if (!isOwner) {
    return (
      <div className="p-4 sm:p-8 max-w-2xl mx-auto">
        <Card><CardContent className="p-6 text-sm text-muted-foreground">Apenas o dono da oficina pode gerenciar a equipe.</CardContent></Card>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-8 max-w-4xl mx-auto space-y-6">
      <div>
        <p className="text-xs uppercase tracking-widest text-muted-foreground/80 mb-1">Time da oficina</p>
        <h1 className="text-3xl font-bold tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>Equipe</h1>
        <p className="text-sm text-muted-foreground mt-1">Gere um código, envie ao mecânico e ele se cadastra direto na sua oficina.</p>
      </div>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Plus className="h-4 w-4" /> Novo código de convite</CardTitle></CardHeader>
        <CardContent>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>Papel</Label>
              <Select value={role} onValueChange={(v: any) => setRole(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="mecanico">Mecânico</SelectItem>
                  <SelectItem value="atendente">Atendente</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Nome completo</Label>
              <Input value={nomeConvidado} onChange={(e) => setNomeConvidado(e.target.value)} placeholder="Ex: Carlos Silva" />
            </div>
            <div>
              <Label>Telefone (opcional)</Label>
              <Input value={telefoneConvidado} onChange={(e) => setTelefoneConvidado(e.target.value)} placeholder="(00) 00000-0000" />
            </div>
            <div>
              <Label>E-mail (opcional)</Label>
              <Input type="email" value={emailConvidado} onChange={(e) => setEmailConvidado(e.target.value)} placeholder="carlos@email.com" />
            </div>
          </div>
          <Button onClick={criar} className="mt-4"><Plus className="h-4 w-4 mr-1" /> Gerar código</Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Códigos ativos ({codigos.filter((c: any) => !c.usado_por).length})</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {codigos.length === 0 && <p className="text-sm text-muted-foreground">Nenhum código gerado ainda.</p>}
          {codigos.map((c: any) => {
            const usado = !!c.usado_por;
            const expirado = c.expira_em && new Date(c.expira_em) < new Date();
            return (
              <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded border border-border/60">
                <div className="flex flex-col gap-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <code className="font-mono text-sm bg-muted px-2 py-1 rounded">{c.codigo}</code>
                    <Badge variant="outline">{c.role}</Badge>
                    {usado ? <Badge variant="secondary" className="gap-1"><Check className="h-3 w-3" /> usado</Badge>
                      : expirado ? <Badge variant="destructive">expirado</Badge>
                      : <Badge className="bg-status-ok/20 text-status-ok">disponível</Badge>}
                  </div>
                  {c.nome_convidado && (
                    <div className="text-xs text-muted-foreground">
                      {c.nome_convidado}{c.telefone_convidado ? ` · ${c.telefone_convidado}` : ""}{c.email_convidado ? ` · ${c.email_convidado}` : ""}
                    </div>
                  )}
                </div>
                <div className="flex gap-1">
                  {!usado && (
                    <Button size="sm" variant="ghost" onClick={() => copiar(c.codigo)}>
                      <Copy className="h-4 w-4 mr-1" /> Copiar
                    </Button>
                  )}
                  <Button size="sm" variant="ghost" onClick={() => revogar(c.id)}>Excluir</Button>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Users className="h-4 w-4" /> Membros ({membros.length})</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {membros.map((m: any) => (
            <div key={m.user_id + m.role} className="flex items-center justify-between p-3 rounded border border-border/60">
              <div className="flex items-center gap-3">
                <ShieldCheck className="h-4 w-4 text-primary" />
                <span className="font-medium">{m.profiles?.nome}</span>
              </div>
              <Badge variant="outline">{m.role}</Badge>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}