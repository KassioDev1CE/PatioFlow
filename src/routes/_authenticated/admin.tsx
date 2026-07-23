import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Shield, Building2, Users, ClipboardList } from "lucide-react";
import { useSession, saudacao } from "@/lib/session";

export const Route = createFileRoute("/_authenticated/admin")({
  head: () => ({
    meta: [
      { title: "Super Admin — PatioFlow" },
      { name: "description", content: "Painel de gerenciamento de todas as oficinas do sistema." },
    ],
  }),
  component: Admin,
});

function Admin() {
  const { data: me } = useSession();
  const isSuper = me?.role === "super_admin";

  const { data: oficinas = [] } = useQuery({
    queryKey: ["admin-oficinas"],
    enabled: isSuper,
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("admin_listar_oficinas");
      if (error) throw error;
      return data ?? [];
    },
  });

  if (!me) return null;
  if (!isSuper) {
    return (
      <div className="p-4 sm:p-8 max-w-2xl mx-auto">
        <Card>
          <CardContent className="p-6 text-sm text-muted-foreground">
            Acesso restrito. Apenas Super Admins podem visualizar esta área.
          </CardContent>
        </Card>
      </div>
    );
  }

  const totalMembros = oficinas.reduce((s: number, o: any) => s + Number(o.total_membros ?? 0), 0);
  const totalOs = oficinas.reduce((s: number, o: any) => s + Number(o.total_os ?? 0), 0);

  return (
    <div className="p-4 sm:p-8 max-w-6xl mx-auto space-y-6">
      <div>
        <p className="text-xs uppercase tracking-widest text-muted-foreground/80 mb-1">
          {saudacao()}{me?.nome ? `, ${me.nome.split(" ")[0]}` : ""}
        </p>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2" style={{ fontFamily: "Sora, sans-serif" }}>
          <Shield className="h-7 w-7 text-primary" /> Gerenciamento do Sistema
        </h1>
        <p className="text-sm text-muted-foreground mt-1">Visão geral de todas as oficinas ativas no PatioFlow.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <Building2 className="h-5 w-5 text-primary" />
            <div><p className="text-xs text-muted-foreground">Oficinas</p><p className="text-2xl font-bold">{oficinas.length}</p></div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <Users className="h-5 w-5 text-primary" />
            <div><p className="text-xs text-muted-foreground">Membros</p><p className="text-2xl font-bold">{totalMembros}</p></div>
          </div>
        </Card>
        <Card className="p-4">
          <div className="flex items-center gap-3">
            <ClipboardList className="h-5 w-5 text-primary" />
            <div><p className="text-xs text-muted-foreground">OS totais</p><p className="text-2xl font-bold">{totalOs}</p></div>
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Oficinas ativas</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {oficinas.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma oficina cadastrada.</p>}
          {oficinas.map((o: any) => (
            <div key={o.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded border border-border/60">
              <div className="min-w-0">
                <p className="font-medium truncate">{o.nome}</p>
                <p className="text-xs text-muted-foreground">
                  Criada em {new Date(o.criada_em).toLocaleDateString("pt-BR")}
                </p>
              </div>
              <div className="flex gap-2">
                <Badge variant="outline">{o.total_membros} membros</Badge>
                <Badge variant="secondary">{o.total_os} OS</Badge>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}