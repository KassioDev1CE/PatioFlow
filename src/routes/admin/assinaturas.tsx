import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { PlatformFinance } from "@/components/PlatformFinance";
import { mailtoLink, waLink } from "@/lib/messaging";
import {
  BILLING_AVISO_DIAS,
  BILLING_SUSPENSAO_DIAS,
  dateLabel,
  diasAtraso,
  diasParaVencer,
  money,
  msgAvisoVencimento,
  msgCobrancaAtraso,
} from "@/lib/platform-billing";
import { CalendarClock, Mail, MessageCircle, Search, CheckCircle2, AlertTriangle, LockKeyhole } from "lucide-react";

export const Route = createFileRoute("/admin/assinaturas")({
  head: () => ({
    meta: [
      { title: "Assinaturas & vencimentos — Plataforma PatioFlow" },
      { name: "description", content: "Vencimentos, atrasos e suspensões das assinaturas das oficinas ativas." },
      { property: "og:title", content: "Assinaturas & vencimentos — Plataforma PatioFlow" },
      { property: "og:description", content: "Vencimentos, atrasos e suspensões das assinaturas das oficinas ativas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Assinaturas,
});

type ChargeRow = {
  id: string;
  oficina_id: string;
  descricao: string;
  valor: number;
  vencimento: string;
  status: string;
  pago_em: string | null;
  observacao: string | null;
  oficinas: { nome: string } | null;
};

function Assinaturas() {
  const [q, setQ] = useState("");

  const oficinas = useQuery({
    queryKey: ["admin-oficinas"],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("admin_listar_oficinas");
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });
  const charges = useQuery({
    queryKey: ["platform-charges"],
    queryFn: async () => {
      const { data, error } = await supabase.from("platform_charges").select("*, oficinas(nome)").order("vencimento", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as ChargeRow[];
    },
  });
  const users = useQuery({
    queryKey: ["admin-usuarios"],
    queryFn: async () => {
      const { data, error } = await (supabase.rpc as any)("admin_listar_usuarios");
      if (error) throw error;
      return (data ?? []) as any[];
    },
  });

  const ownerEmailByOficina = useMemo(() => {
    const map = new Map<string, string>();
    for (const u of users.data ?? []) {
      const roles = (u.roles ?? []) as string[];
      if (u.oficina_id && u.email && roles.includes("owner") && !map.has(u.oficina_id)) map.set(u.oficina_id, u.email);
    }
    return map;
  }, [users.data]);

  // Situação de assinatura consolidada por oficina ativa (a partir das cobranças pendentes).
  const rows = useMemo(() => {
    const pendentesPorOficina = new Map<string, ChargeRow[]>();
    for (const c of charges.data ?? []) {
      if (c.status !== "pendente") continue;
      const arr = pendentesPorOficina.get(c.oficina_id) ?? [];
      arr.push(c);
      pendentesPorOficina.set(c.oficina_id, arr);
    }

    const lista = (oficinas.data ?? []).filter((o) => o.ativa !== false).map((o) => {
      const pendentes = pendentesPorOficina.get(o.id) ?? [];
      const atrasoMax = pendentes.reduce((m, c) => Math.max(m, diasAtraso(c.vencimento)), 0);
      const proximo = pendentes.reduce<ChargeRow | null>((min, c) => (!min || c.vencimento < min.vencimento ? c : min), null);
      const diasProx = proximo ? diasParaVencer(proximo.vencimento) : null;
      const totalPendente = pendentes.reduce((s, c) => s + Number(c.valor), 0);

      const situacao =
        atrasoMax >= BILLING_SUSPENSAO_DIAS ? "suspensa"
        : atrasoMax > 0 ? "atrasada"
        : diasProx !== null && diasProx <= BILLING_AVISO_DIAS && diasProx >= 0 ? "vencendo"
        : pendentes.length > 0 ? "pendente"
        : "em_dia";

      return {
        oficina: o,
        pendentes,
        atrasoMax,
        proximo,
        diasProx,
        totalPendente,
        situacao: situacao as "suspensa" | "atrasada" | "vencendo" | "pendente" | "em_dia",
      };
    });

    const ordem = { suspensa: 0, atrasada: 1, vencendo: 2, pendente: 3, em_dia: 4 } as const;
    return lista
      .filter((r) => !q || r.oficina.nome?.toLowerCase().includes(q.toLowerCase()))
      .sort((a, b) => ordem[a.situacao] - ordem[b.situacao] || a.oficina.nome.localeCompare(b.oficina.nome));
  }, [oficinas.data, charges.data, q]);

  const contagem = useMemo(() => {
    const c = { em_dia: 0, vencendo: 0, atrasada: 0, suspensa: 0 };
    for (const r of rows) {
      if (r.situacao === "em_dia") c.em_dia++;
      else if (r.situacao === "vencendo" || r.situacao === "pendente") c.vencendo++;
      else if (r.situacao === "atrasada") c.atrasada++;
      else c.suspensa++;
    }
    return c;
  }, [rows]);

  function mensagem(r: (typeof rows)[number]) {
    const nome = r.oficina.nome;
    if (r.atrasoMax > 0) {
      const valor = r.pendentes.filter((c) => diasAtraso(c.vencimento) > 0).reduce((s, c) => s + Number(c.valor), 0);
      return msgCobrancaAtraso({ oficina: nome, valor, dias: r.atrasoMax, suspensaoEm: Math.max(0, BILLING_SUSPENSAO_DIAS - r.atrasoMax) });
    }
    if (r.proximo) return msgAvisoVencimento({ oficina: nome, valor: Number(r.proximo.valor), vencimento: r.proximo.vencimento, dias: r.diasProx ?? 0 });
    return `Olá! Tudo em dia com a assinatura do PatioFlow da oficina ${nome}. Obrigado!`;
  }

  const SITUACAO: Record<string, { label: string; className: string; Icon: any }> = {
    em_dia: { label: "Em dia", className: "text-status-ok", Icon: CheckCircle2 },
    vencendo: { label: "Vencendo", className: "text-primary", Icon: CalendarClock },
    pendente: { label: "Pendente", className: "text-muted-foreground", Icon: CalendarClock },
    atrasada: { label: "Em atraso", className: "text-status-warn", Icon: AlertTriangle },
    suspensa: { label: "Suspensa", className: "text-status-late", Icon: LockKeyhole },
  };

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-8">
      <header>
        <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2" style={{ fontFamily: "Sora, sans-serif" }}>
          <CalendarClock className="h-7 w-7 text-primary" /> Assinaturas & vencimentos
        </h1>
        <p className="text-sm text-muted-foreground mt-1">
          Situação das assinaturas das oficinas ativas, com alertas de vencimento e suspensão após {BILLING_SUSPENSAO_DIAS} dias de atraso.
        </p>
      </header>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          { label: "Em dia", value: contagem.em_dia, className: "text-status-ok" },
          { label: `Vencendo (≤${BILLING_AVISO_DIAS}d)`, value: contagem.vencendo, className: "text-primary" },
          { label: "Em atraso", value: contagem.atrasada, className: "text-status-warn" },
          { label: "Suspensas", value: contagem.suspensa, className: "text-status-late" },
        ].map((m) => (
          <Card key={m.label} className="p-4">
            <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{m.label}</p>
            <p className={`text-2xl font-bold leading-tight ${m.className}`}>{m.value}</p>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 flex-wrap">
          <CardTitle>Assinaturas por oficina ({rows.length})</CardTitle>
          <div className="relative">
            <Search className="h-4 w-4 absolute left-2 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <Input aria-label="Buscar oficina" placeholder="Buscar oficina..." value={q} onChange={(e) => setQ(e.target.value)} className="pl-8 w-64" />
          </div>
        </CardHeader>
        <CardContent>
          {oficinas.isPending || charges.isPending ? (
            <p className="text-sm text-muted-foreground">Carregando assinaturas...</p>
          ) : (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Oficina</TableHead>
                    <TableHead>Situação</TableHead>
                    <TableHead>Próximo vencimento</TableHead>
                    <TableHead className="text-right">Atraso</TableHead>
                    <TableHead className="text-right">Pendente</TableHead>
                    <TableHead className="text-right">Cobrar</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {rows.map((r) => {
                    const s = SITUACAO[r.situacao];
                    const Icon = s.Icon;
                    const email = ownerEmailByOficina.get(r.oficina.id);
                    const msg = mensagem(r);
                    return (
                      <TableRow key={r.oficina.id}>
                        <TableCell className="font-medium">
                          {r.oficina.nome}
                          <div className="text-xs text-muted-foreground">{r.oficina.total_membros ?? 0} membro(s)</div>
                        </TableCell>
                        <TableCell>
                          <Badge variant="outline" className={`gap-1 ${s.className}`}>
                            <Icon className="h-3 w-3" /> {s.label}
                          </Badge>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {r.proximo ? dateLabel(r.proximo.vencimento) : "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          {r.atrasoMax > 0 ? <span className="text-status-late">{r.atrasoMax} dia(s)</span> : "—"}
                        </TableCell>
                        <TableCell className="text-right font-semibold">
                          {r.totalPendente > 0 ? money(r.totalPendente) : "—"}
                        </TableCell>
                        <TableCell className="text-right">
                          <div className="flex gap-1 justify-end">
                            <Button asChild size="icon" variant="outline" title="Cobrar por WhatsApp">
                              <a href={waLink(null, msg)} target="_blank" rel="noopener noreferrer"><MessageCircle className="h-4 w-4" /></a>
                            </Button>
                            <Button asChild size="icon" variant="outline" title={email ? `E-mail para ${email}` : "Cobrar por e-mail"}>
                              <a href={mailtoLink(email, `Assinatura PatioFlow — ${r.oficina.nome}`, msg)}><Mail className="h-4 w-4" /></a>
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  {rows.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={6} className="text-center text-muted-foreground py-6">Nenhuma oficina ativa encontrada.</TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="border-t border-border pt-8">
        <PlatformFinance />
      </div>
    </div>
  );
}
