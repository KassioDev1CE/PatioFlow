import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';

export type BillingStatus = { suspenso: boolean; dias_atraso: number; vencimento: string | null; valor_pendente: number };
export type PlatformCharge = Database['public']['Tables']['platform_charges']['Row'];

/** Dias de atraso que disparam a suspensão do acesso (mesma regra do banco). */
export const BILLING_SUSPENSAO_DIAS = 5;
/** Antecedência do alerta financeiro proativo, em dias antes do vencimento. */
export const BILLING_AVISO_DIAS = 3;

export const billingStatusOptions = {
  queryKey: ['platform-billing-status'],
  queryFn: async (): Promise<BillingStatus> => {
    const { data, error } = await supabase.rpc('platform_billing_status');
    if (error) throw error;
    return data as unknown as BillingStatus;
  },
  staleTime: 0,
  refetchInterval: 30_000,
};

/** Cobranças de acesso da própria oficina (o RLS limita ao dono da oficina). */
export const myChargesOptions = {
  queryKey: ['platform-my-charges'],
  queryFn: async (): Promise<PlatformCharge[]> => {
    const { data, error } = await supabase.from('platform_charges').select('*').order('vencimento', { ascending: false });
    if (error) throw error;
    return data ?? [];
  },
  staleTime: 0,
  refetchInterval: 30_000,
};

export const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const dateLabel = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString('pt-BR');

// Datas são calculadas em America/Sao_Paulo para coincidir com a regra do banco.
export const hojeSP = () =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());

const diasEntre = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86400000);
/** Dias decorridos desde o vencimento (0 quando ainda não venceu). */
export const diasAtraso = (vencimento: string, hoje = hojeSP()) => Math.max(0, diasEntre(vencimento, hoje));
/** Dias restantes até o vencimento (negativo quando já venceu). */
export const diasParaVencer = (vencimento: string, hoje = hojeSP()) => diasEntre(hoje, vencimento);

export type ResumoAssinatura = {
  pendentes: PlatformCharge[];
  vencidas: PlatformCharge[];
  proxima: PlatformCharge | null;
  totalPendente: number;
  totalVencido: number;
  diasAtrasoMax: number;
  diasParaProximoVencimento: number | null;
  suspenso: boolean;
};

/** Consolida as cobranças em um resumo usado pelo banner, pelo sino e pela página de faturas. */
export function resumoAssinatura(charges: PlatformCharge[], hoje = hojeSP()): ResumoAssinatura {
  const pendentes = charges.filter((c) => c.status === 'pendente');
  const vencidas = pendentes.filter((c) => diasAtraso(c.vencimento, hoje) > 0);
  const futuras = pendentes
    .map((c) => ({ c, dias: diasParaVencer(c.vencimento, hoje) }))
    .filter((x) => x.dias >= 0)
    .sort((a, b) => a.dias - b.dias);
  return {
    pendentes,
    vencidas,
    proxima: futuras[0]?.c ?? null,
    totalPendente: pendentes.reduce((s, c) => s + Number(c.valor), 0),
    totalVencido: vencidas.reduce((s, c) => s + Number(c.valor), 0),
    diasAtrasoMax: vencidas.reduce((m, c) => Math.max(m, diasAtraso(c.vencimento, hoje)), 0),
    diasParaProximoVencimento: futuras[0]?.dias ?? null,
    suspenso: vencidas.some((c) => diasAtraso(c.vencimento, hoje) >= BILLING_SUSPENSAO_DIAS),
  };
}

export function msgAvisoVencimento(p: { oficina: string; valor: number; vencimento: string; dias: number }) {
  const quando = p.dias <= 0 ? 'vence hoje' : `vence em ${p.dias} dia(s)`;
  return `Olá! A assinatura do PatioFlow da oficina ${p.oficina} ${quando} (${dateLabel(p.vencimento)}), no valor de ${money(p.valor)}. Qualquer dúvida, estamos à disposição.`;
}

export function msgCobrancaAtraso(p: { oficina: string; valor: number; dias: number; suspensaoEm: number }) {
  const aviso = p.suspensaoEm > 0
    ? ` O acesso é suspenso em ${p.suspensaoEm} dia(s) caso o pagamento não seja confirmado.`
    : ' O acesso já está suspenso até a confirmação do pagamento.';
  return `Olá! Identificamos que a assinatura do PatioFlow da oficina ${p.oficina} está com ${p.dias} dia(s) de atraso, no valor de ${money(p.valor)}.${aviso}`;
}
