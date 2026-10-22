import { type ReactNode } from 'react';
import { useRouterState } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, LockKeyhole, RefreshCw, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { supabase } from '@/integrations/supabase/client';
import { billingStatusOptions, dateLabel, money } from '@/lib/platform-billing';

export function PlatformAccessGate({ children }: { children: ReactNode }) {
  const protectedPage = useRouterState({ select: s => s.matches.some(m => m.routeId.startsWith('/_authenticated')) });
  const qc = useQueryClient();
  const billing = useQuery({ ...billingStatusOptions, enabled: protectedPage });
  if (!protectedPage) return children;
  async function exit() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    window.location.assign('/auth');
  }
  if (billing.isPending || billing.isError) return <div className="min-h-screen bg-background text-foreground flex items-center justify-center p-6"><div className="space-y-4 text-center"><p>{billing.isError ? 'Não foi possível verificar o acesso.' : 'Verificando acesso...'}</p>{billing.isError && <Button onClick={() => billing.refetch()}><RefreshCw className="h-4 w-4 mr-2" />Tentar novamente</Button>}<Button variant="ghost" onClick={exit}>Sair</Button></div></div>;
  const status = billing.data;
  if (status.suspenso) return <main className="min-h-screen bg-background text-foreground flex items-center justify-center px-5 py-12"><div className="max-w-lg w-full space-y-6"><p className="font-display text-xl font-bold">PatioFlow</p><LockKeyhole className="h-10 w-10 text-status-late" /><h1 className="font-display text-3xl font-bold">Acesso suspenso</h1><p className="text-muted-foreground">O pagamento do acesso está atrasado há {status.dias_atraso} dias. Entre em contato com o administrador da plataforma para regularizar.</p><div className="border-y border-border py-4 space-y-2"><p>Pendente: <strong>{money(status.valor_pendente)}</strong></p>{status.vencimento && <p>Primeiro vencimento: {dateLabel(status.vencimento)}</p>}</div><p className="text-sm text-muted-foreground">Seus dados foram preservados. O acesso retorna após a confirmação do pagamento, desde que não existam outras cobranças em atraso de cinco dias ou mais.</p><div className="flex flex-wrap gap-3"><Button disabled={billing.isFetching} onClick={async () => { await billing.refetch(); await qc.invalidateQueries(); }}><RefreshCw className="h-4 w-4 mr-2" />Verificar pagamento</Button><Button variant="outline" onClick={exit}><LogOut className="h-4 w-4 mr-2" />Sair</Button></div></div></main>;
  return <>{status.dias_atraso > 0 && <div role="alert" className="bg-status-warn/15 border-b border-status-warn/30 text-foreground px-4 py-3 flex items-start gap-3"><AlertTriangle className="h-5 w-5 shrink-0 text-status-warn" /><p className="text-sm">Pagamento do acesso em atraso: <strong>{money(status.valor_pendente)}</strong>. Suspensão em {5 - status.dias_atraso} dia(s), caso o pagamento não seja confirmado pelo administrador.</p></div>}{children}</>;
}