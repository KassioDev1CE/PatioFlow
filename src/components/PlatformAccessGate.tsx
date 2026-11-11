import { type ReactNode } from 'react';
import { Link, useRouterState } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, ArrowRight, BellRing, LockKeyhole, MessageCircle, RefreshCw, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { PixPayment } from '@/components/PixPayment';
import { supabase } from '@/integrations/supabase/client';
import { useSession } from '@/lib/session';
import { PLATFORM_ADMIN_WHATSAPP, msgComprovante, waLink } from '@/lib/messaging';
import {
  BILLING_AVISO_DIAS,
  billingStatusOptions,
  dateLabel,
  money,
  myChargesOptions,
  resumoAssinatura,
} from '@/lib/platform-billing';

export function PlatformAccessGate({ children }: { children: ReactNode }) {
  const protectedPage = useRouterState({ select: s => s.matches.some(m => m.routeId.startsWith('/_authenticated')) });
  const qc = useQueryClient();
  const { data: me } = useSession();
  const billing = useQuery({ ...billingStatusOptions, enabled: protectedPage });
  // RLS devolve as cobranças da própria oficina apenas para o dono, então o alerta proativo é restrito a ele.
  const charges = useQuery({ ...myChargesOptions, enabled: protectedPage && me?.role === 'owner' });

  if (!protectedPage) return children;

  async function exit() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    window.location.assign('/auth');
  }

  if (billing.isPending || billing.isError) {
    return (
      <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6">
        <div className="space-y-4 text-center">
          <p>{billing.isError ? 'Não foi possível verificar o acesso.' : 'Verificando acesso...'}</p>
          {billing.isError && <Button onClick={() => billing.refetch()}><RefreshCw className="h-4 w-4 mr-2" />Tentar novamente</Button>}
          <Button variant="ghost" onClick={exit}>Sair</Button>
        </div>
      </div>
    );
  }

  const status = billing.data;
  const resumo = resumoAssinatura(charges.data ?? []);
  const diasAviso = resumo.diasParaProximoVencimento;
  const comprovante = waLink(
    PLATFORM_ADMIN_WHATSAPP,
    msgComprovante({ valor: Number(status.valor_pendente), oficina: me?.nome }),
  );

  if (status.suspenso) {
    return (
      <main className="min-h-screen bg-background text-foreground flex items-center justify-center px-5 py-12">
        <div className="max-w-lg w-full space-y-6">
          <p className="font-display text-xl font-bold">PatioFlow</p>
          <LockKeyhole className="h-10 w-10 text-status-late" />
          <h1 className="font-display text-3xl font-bold">Acesso suspenso</h1>
          <p className="text-muted-foreground">O pagamento do acesso está atrasado há {status.dias_atraso} dias. Entre em contato com o administrador da plataforma para regularizar.</p>
          <div className="border-y border-border py-4 space-y-2">
            <p>Pendente: <strong>{money(status.valor_pendente)}</strong></p>
            {status.vencimento && <p>Primeiro vencimento: {dateLabel(status.vencimento)}</p>}
          </div>
          <p className="text-sm text-muted-foreground">Seus dados foram preservados. O acesso retorna após a confirmação do pagamento, desde que não existam outras cobranças em atraso de cinco dias ou mais.</p>
          <div className="rounded-lg border border-status-warn/40 bg-status-warn/10 p-3 text-xs text-muted-foreground flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-status-warn" />
            <span>
              A liberação é feita pelo administrador da plataforma. Depois de pagar o PIX, envie o comprovante para que
              ele dê baixa e reative o seu acesso.
            </span>
          </div>
          <div className="flex flex-wrap gap-3">
            <PixPayment label="Pagar com PIX" oficina={me?.nome} />
            <Button asChild variant="outline">
              <a href={comprovante} target="_blank" rel="noopener noreferrer"><MessageCircle className="h-4 w-4 mr-2" />Enviar comprovante</a>
            </Button>
            <Button disabled={billing.isFetching} onClick={async () => { await billing.refetch(); await qc.invalidateQueries(); }}><RefreshCw className="h-4 w-4 mr-2" />Verificar pagamento</Button>
            <Button variant="outline" onClick={exit}><LogOut className="h-4 w-4 mr-2" />Sair</Button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <>
      {status.dias_atraso > 0 && (
        <div role="alert" className="bg-status-warn/15 border-b border-status-warn/30 text-foreground px-4 py-3 flex items-start gap-3">
          <AlertTriangle className="h-5 w-5 shrink-0 text-status-warn" />
          <div className="text-sm flex-1">
            Pagamento do acesso em atraso: <strong>{money(status.valor_pendente)}</strong>. Suspensão em {Math.max(0, 5 - status.dias_atraso)} dia(s), caso o pagamento não seja confirmado pelo administrador.
          </div>
          {me?.role === 'owner' && (
            <div className="flex items-center gap-3 shrink-0">
              <PixPayment size="sm" variant="outline" label="Pagar com PIX" oficina={me?.nome} />
              <Link to="/assinatura" className="text-sm font-medium text-primary inline-flex items-center gap-1 hover:underline">
                Ver faturas <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          )}
        </div>
      )}
      {status.dias_atraso === 0 && me?.role === 'owner' && resumo.proxima && diasAviso !== null && diasAviso <= BILLING_AVISO_DIAS && (
        <div role="alert" className="bg-primary/10 border-b border-primary/25 text-foreground px-4 py-3 flex items-start gap-3">
          <BellRing className="h-5 w-5 shrink-0 text-primary" />
          <div className="text-sm flex-1">
            Sua assinatura PatioFlow {diasAviso <= 0 ? 'vence hoje' : `vence em ${diasAviso} dia(s)`} ({dateLabel(resumo.proxima.vencimento)}) — <strong>{money(Number(resumo.proxima.valor))}</strong>. Regularize para evitar a suspensão do acesso.
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <PixPayment size="sm" variant="outline" label="Pagar com PIX" oficina={me?.nome} />
            <Link to="/assinatura" className="text-sm font-medium text-primary inline-flex items-center gap-1 hover:underline">
              Ver faturas <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      )}
      {children}
    </>
  );
}
