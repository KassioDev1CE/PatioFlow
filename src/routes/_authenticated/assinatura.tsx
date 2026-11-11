import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { RequireRole } from "@/components/RequireRole";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/lib/session";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PixPayment } from "@/components/PixPayment";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { AlertTriangle, CalendarClock, CheckCircle2, LockKeyhole, MessageCircle, Wallet } from "lucide-react";
import {
  BILLING_AVISO_DIAS,
  BILLING_SUSPENSAO_DIAS,
  billingStatusOptions,
  dateLabel,
  diasAtraso,
  money,
  myChargesOptions,
  resumoAssinatura,
} from "@/lib/platform-billing";
import { waLink } from "@/lib/messaging";

export const Route = createFileRoute("/_authenticated/assinatura")({
  head: () => ({
    meta: [
      { title: "Minha assinatura — PatioFlow" },
      { name: "description", content: "Faturas e status da assinatura do PatioFlow da sua oficina." },
      { property: "og:title", content: "Minha assinatura — PatioFlow" },
      { property: "og:description", content: "Acompanhe as faturas de acesso ao PatioFlow e regularize pagamentos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: () => (
    <RequireRole allow={["owner"]}>
      <MinhaAssinatura />
    </RequireRole>
  ),
});

function MinhaAssinatura() {
  const { data: me } = useSession();
  const billing = useQuery(billingStatusOptions);
  const charges = useQuery(myChargesOptions);

  const resumo = resumoAssinatura(charges.data ?? []);
  const oficina = me?.nome ?? "sua oficina";
  const apoio = waLink(
    null,
    `Olá! Sou responsável pela oficina ${oficina} e gostaria de tratar sobre a assinatura do PatioFlow.`,
  );

  const suspenso = billing.data?.suspenso ?? resumo.suspenso;
  const emAtraso = !suspenso && (billing.data?.dias_atraso ?? 0) > 0;

  return (
    <div className="p-6 max-w-5xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold" style={{ fontFamily: "Sora, sans-serif" }}>Minha assinatura</h1>
          <p className="text-sm text-muted-foreground mt-1">Faturas de acesso ao PatioFlow e status do seu pagamento.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <PixPayment oficina={me?.nome} />
          <Button asChild variant="outline">
            <a href={apoio} target="_blank" rel="noopener noreferrer">
              <MessageCircle className="h-4 w-4 mr-2" /> Falar com o suporte
            </a>
          </Button>
        </div>
      </header>

      <StatusCard suspenso={suspenso} emAtraso={emAtraso} diasAtraso={billing.data?.dias_atraso ?? resumo.diasAtrasoMax} diasParaVencer={resumo.diasParaProximoVencimento} />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <ResumoCard icon={Wallet} label="Total pendente" value={money(resumo.totalPendente)} />
        <ResumoCard icon={AlertTriangle} label="Em atraso" value={money(resumo.totalVencido)} tone={resumo.totalVencido > 0 ? "text-status-late" : undefined} />
        <ResumoCard
          icon={CalendarClock}
          label="Próximo vencimento"
          value={resumo.proxima ? dateLabel(resumo.proxima.vencimento) : "—"}
        />
      </div>

      <Card>
        <CardHeader><CardTitle>Faturas ({charges.data?.length ?? 0})</CardTitle></CardHeader>
        <CardContent>
          {charges.isPending && <p className="text-sm text-muted-foreground">Carregando faturas...</p>}
          {charges.isError && (
            <p role="alert" className="text-sm text-destructive">
              Não foi possível carregar as faturas. <Button variant="outline" size="sm" onClick={() => charges.refetch()}>Tentar novamente</Button>
            </p>
          )}
          {!charges.isPending && !charges.isError && (charges.data?.length ?? 0) === 0 && (
            <p className="py-8 text-center text-muted-foreground">Nenhuma fatura registrada.</p>
          )}
          {!charges.isPending && !charges.isError && (charges.data?.length ?? 0) > 0 && (
            <div className="overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Descrição</TableHead>
                    <TableHead>Vencimento</TableHead>
                    <TableHead>Valor</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(charges.data ?? []).map((c) => {
                    const atraso = c.status === "pendente" ? diasAtraso(c.vencimento) : 0;
                    return (
                      <TableRow key={c.id}>
                        <TableCell className="font-medium">
                          {c.descricao}
                          {c.observacao && <div className="text-xs text-muted-foreground">{c.observacao}</div>}
                        </TableCell>
                        <TableCell className="text-muted-foreground">{dateLabel(c.vencimento)}</TableCell>
                        <TableCell className="font-semibold">{money(Number(c.valor))}</TableCell>
                        <TableCell>
                          {c.status === "pago" ? (
                            <Badge variant="outline" className="text-status-ok">
                              Pago{c.pago_em ? ` em ${new Date(c.pago_em).toLocaleDateString("pt-BR")}` : ""}
                            </Badge>
                          ) : c.status === "cancelado" ? (
                            <Badge variant="outline">Cancelado</Badge>
                          ) : atraso >= BILLING_SUSPENSAO_DIAS ? (
                            <Badge variant="outline" className="text-status-late">Acesso suspenso</Badge>
                          ) : atraso > 0 ? (
                            <Badge variant="outline" className="text-status-warn">{atraso} dia(s) de atraso</Badge>
                          ) : (
                            <Badge variant="outline">Pendente</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        O acesso é suspenso automaticamente após {BILLING_SUSPENSAO_DIAS} dias de atraso. Enviamos um aviso a partir de {BILLING_AVISO_DIAS} dias antes do vencimento. A liberação é feita pelo administrador da plataforma: após pagar o PIX, envie o comprovante para que ele dê baixa.
      </p>
    </div>
  );
}

function StatusCard({ suspenso, emAtraso, diasAtraso: atraso, diasParaVencer }: { suspenso: boolean; emAtraso: boolean; diasAtraso: number; diasParaVencer: number | null }) {
  if (suspenso) {
    const Icon = LockKeyhole;
    return (
      <div className="border border-status-late/40 bg-status-late/10 rounded-lg p-4 flex items-center gap-3">
        <Icon className="h-6 w-6 text-status-late shrink-0" />
        <div>
          <p className="font-semibold">Acesso suspenso</p>
          <p className="text-sm text-muted-foreground">Há {atraso} dia(s) de atraso. Regularize para reativar o acesso.</p>
        </div>
      </div>
    );
  }
  if (emAtraso) {
    return (
      <div className="border border-status-warn/40 bg-status-warn/10 rounded-lg p-4 flex items-center gap-3">
        <AlertTriangle className="h-6 w-6 text-status-warn shrink-0" />
        <div>
          <p className="font-semibold">Pagamento em atraso</p>
          <p className="text-sm text-muted-foreground">
            {atraso} dia(s) de atraso. O acesso será suspenso em {Math.max(0, BILLING_SUSPENSAO_DIAS - atraso)} dia(s).
          </p>
        </div>
      </div>
    );
  }
  if (diasParaVencer !== null && diasParaVencer <= BILLING_AVISO_DIAS) {
    return (
      <div className="border border-primary/40 bg-primary/10 rounded-lg p-4 flex items-center gap-3">
        <CalendarClock className="h-6 w-6 text-primary shrink-0" />
        <div>
          <p className="font-semibold">{diasParaVencer <= 0 ? "Vence hoje" : `Vence em ${diasParaVencer} dia(s)`}</p>
          <p className="text-sm text-muted-foreground">Fique em dia para evitar a suspensão do acesso.</p>
        </div>
      </div>
    );
  }
  return (
    <div className="border border-status-ok/40 bg-status-ok/10 rounded-lg p-4 flex items-center gap-3">
      <CheckCircle2 className="h-6 w-6 text-status-ok shrink-0" />
      <div>
        <p className="font-semibold">Assinatura em dia</p>
        <p className="text-sm text-muted-foreground">{diasParaVencer !== null ? `Próximo vencimento em ${diasParaVencer} dia(s).` : "Nenhuma fatura pendente."}</p>
      </div>
    </div>
  );
}

function ResumoCard({ icon: Icon, label, value, tone }: { icon: typeof Wallet; label: string; value: string; tone?: string }) {
  return (
    <div className="border border-border rounded-lg p-4 bg-card">
      <div className="flex justify-between items-center">
        <p className="text-sm text-muted-foreground">{label}</p>
        <Icon className={`h-5 w-5 ${tone ?? "text-muted-foreground"}`} />
      </div>
      <p className="text-2xl font-bold mt-3">{value}</p>
    </div>
  );
}
