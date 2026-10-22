import { supabase } from '@/integrations/supabase/client';

export type BillingStatus = { suspenso: boolean; dias_atraso: number; vencimento: string | null; valor_pendente: number };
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
export const money = (value: number) => value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
export const dateLabel = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString('pt-BR');