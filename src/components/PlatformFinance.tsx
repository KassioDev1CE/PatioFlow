import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Check, X, Wallet, AlertTriangle, LockKeyhole } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { money, dateLabel } from '@/lib/platform-billing';

export function PlatformFinance() {
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [oficina, setOficina] = useState('');
  const [filter, setFilter] = useState('todos');
  const [search, setSearch] = useState('');
  const [action, setAction] = useState<{ id: string; status: 'pago' | 'cancelado' } | null>(null);
  const charges = useQuery({ queryKey: ['platform-charges'], queryFn: async () => {
    const { data, error } = await supabase.from('platform_charges').select('*, oficinas(nome)').order('vencimento', { ascending: false });
    if (error) throw error;
    return data;
  } });
  const workshops = useQuery({ queryKey: ['platform-workshops'], queryFn: async () => {
    const { data, error } = await supabase.rpc('admin_listar_oficinas');
    if (error) throw error;
    return data;
  } });
  // Dates are compared in the same business timezone as the database access rule.
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
  const days = (due: string) => Math.max(0, Math.round((Date.parse(`${today}T00:00:00Z`) - Date.parse(`${due}T00:00:00Z`)) / 86400000));
  const rows = charges.data ?? [];
  const pending = rows.filter(r => r.status === 'pendente');
  const overdue = pending.filter(r => days(r.vencimento) > 0);
  const suspended = new Set(overdue.filter(r => days(r.vencimento) >= 5).map(r => r.oficina_id)).size;
  const filtered = rows.filter(r => (filter === 'todos' || (filter === 'atrasado' ? r.status === 'pendente' && days(r.vencimento) > 0 : r.status === filter)) && `${r.oficinas?.nome} ${r.descricao}`.toLowerCase().includes(search.toLowerCase()));
  async function refresh() { await Promise.all([qc.invalidateQueries({ queryKey: ['platform-charges'] }), qc.invalidateQueries({ queryKey: ['platform-billing-status'] }), qc.invalidateQueries({ queryKey: ['admin-audit'] })]); }
  async function create(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!oficina) return toast.error('Selecione a oficina.');
    const form = new FormData(e.currentTarget);
    setBusy(true);
    try {
      const { error } = await supabase.from('platform_charges').insert({ oficina_id: oficina, descricao: String(form.get('descricao')).trim(), valor: Number(form.get('valor')), vencimento: String(form.get('vencimento')), observacao: String(form.get('observacao')) || null });
      if (error) throw error;
      await refresh(); setOpen(false); setOficina(''); toast.success('Cobrança criada.');
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Não foi possível criar a cobrança.'); } finally { setBusy(false); }
  }
  async function resolve() {
    if (!action) return;
    setBusy(true);
    try {
      const { error } = await supabase.rpc('admin_resolver_cobranca', { _id: action.id, _acao: action.status });
      if (error) throw error;
      await refresh(); setAction(null); toast.success('Cobrança atualizada.');
    } catch (e) { toast.error(e instanceof Error ? e.message : 'Não foi possível atualizar.'); } finally { setBusy(false); }
  }
  return <section className="space-y-6 pt-4">
    <header className="flex flex-wrap items-start justify-between gap-4"><div><h2 className="font-display text-2xl font-bold">Financeiro da plataforma</h2><p className="text-sm text-muted-foreground mt-1">Cobranças de acesso das oficinas</p></div><Button onClick={() => setOpen(true)}><Plus className="h-4 w-4 mr-2" />Nova cobrança</Button></header>
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">{[{ title: 'Recebido', value: money(rows.filter(r => r.status === 'pago').reduce((s, r) => s + Number(r.valor), 0)), Icon: Wallet, color: 'text-status-ok' }, { title: 'Em atraso', value: money(overdue.reduce((s, r) => s + Number(r.valor), 0)), Icon: AlertTriangle, color: 'text-status-warn' }, { title: 'Oficinas suspensas', value: String(suspended), Icon: LockKeyhole, color: 'text-status-late' }].map(({ title, value, Icon, color }) => <div key={title} className="border border-border rounded-lg p-4 bg-card"><div className="flex justify-between items-center"><p className="text-sm text-muted-foreground">{title}</p><Icon className={`h-5 w-5 ${color}`} /></div><p className="text-2xl font-bold mt-3">{value}</p></div>)}</div>
    <div className="flex flex-col sm:flex-row gap-3"><Input aria-label="Buscar cobrança" placeholder="Buscar oficina ou cobrança" value={search} onChange={e => setSearch(e.target.value)} className="sm:max-w-sm" /><Select value={filter} onValueChange={setFilter}><SelectTrigger className="sm:w-48" aria-label="Status da cobrança"><SelectValue /></SelectTrigger><SelectContent>{[['todos','Todas'],['pendente','Pendentes'],['atrasado','Em atraso'],['pago','Pagas'],['cancelado','Canceladas']].map(([v, label]) => <SelectItem key={v} value={v}>{label}</SelectItem>)}</SelectContent></Select></div>
    {charges.isPending && <p className="text-muted-foreground">Carregando cobranças...</p>}{(charges.isError || workshops.isError) && <p role="alert" className="text-destructive">Não foi possível carregar o financeiro. <Button variant="outline" onClick={() => { charges.refetch(); workshops.refetch(); }}>Tentar novamente</Button></p>}
    {!charges.isPending && !charges.isError && filtered.length === 0 && <div className="py-12 border-y border-border text-center text-muted-foreground">Nenhuma cobrança encontrada.</div>}
    <div className="divide-y divide-border">{filtered.map(r => <article key={r.id} className="py-4 flex flex-col lg:flex-row lg:items-center gap-4"><div className="flex-1 min-w-0"><h3 className="font-semibold">{r.oficinas?.nome ?? 'Oficina'}</h3><p className="text-sm text-muted-foreground">{r.descricao}</p>{r.observacao && <p className="text-xs text-muted-foreground mt-1">{r.observacao}</p>}</div><div className="lg:w-44"><p className="font-semibold">{money(Number(r.valor))}</p><p className="text-xs text-muted-foreground">Vence {dateLabel(r.vencimento)}</p>{r.pago_em && <p className="text-xs text-status-ok">Pago em {new Date(r.pago_em).toLocaleDateString('pt-BR')}</p>}</div><div className="lg:w-44"><Badge variant="outline" className={r.status === 'pago' ? 'text-status-ok' : r.status === 'pendente' && days(r.vencimento) > 0 ? 'text-status-late' : ''}>{r.status === 'pago' ? 'Pago' : r.status === 'cancelado' ? 'Cancelado' : days(r.vencimento) >= 5 ? 'Acesso suspenso' : days(r.vencimento) > 0 ? `${days(r.vencimento)} dia(s) de atraso` : 'Pendente'}</Badge></div><div className="flex gap-2 lg:w-64 lg:justify-end">{r.status === 'pendente' && <><Button size="sm" onClick={() => setAction({ id: r.id, status: 'pago' })}><Check className="h-4 w-4 mr-1" />Registrar pagamento</Button><Button size="icon" variant="outline" aria-label={`Cancelar cobrança ${r.descricao}`} title="Cancelar cobrança" onClick={() => setAction({ id: r.id, status: 'cancelado' })}><X className="h-4 w-4" /></Button></>}</div></article>)}</div>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogHeader><DialogTitle>Nova cobrança de acesso</DialogTitle><DialogDescription>O acesso é suspenso após cinco dias de atraso.</DialogDescription></DialogHeader><form onSubmit={create} className="space-y-4"><div className="space-y-2"><Label>Oficina</Label><Select value={oficina} onValueChange={setOficina}><SelectTrigger aria-label="Oficina da cobrança"><SelectValue placeholder="Selecionar oficina" /></SelectTrigger><SelectContent>{(workshops.data ?? []).map(w => <SelectItem key={w.id} value={w.id}>{w.nome}</SelectItem>)}</SelectContent></Select></div><div className="space-y-2"><Label htmlFor="descricao">Descrição</Label><Input id="descricao" name="descricao" required maxLength={200} placeholder="Acesso PatioFlow — competência" /></div><div className="grid grid-cols-2 gap-3"><div className="space-y-2"><Label htmlFor="valor">Valor (R$)</Label><Input id="valor" name="valor" type="number" step="0.01" min="0.01" max="9999999999" required /></div><div className="space-y-2"><Label htmlFor="vencimento">Vencimento</Label><Input id="vencimento" name="vencimento" type="date" required /></div></div><div className="space-y-2"><Label htmlFor="observacao">Observação</Label><Input id="observacao" name="observacao" maxLength={500} /></div><Button type="submit" disabled={busy} className="w-full">{busy ? 'Salvando...' : 'Criar cobrança'}</Button></form></DialogContent></Dialog>
    <Dialog open={!!action} onOpenChange={v => { if (!v) setAction(null); }}><DialogContent><DialogHeader><DialogTitle>{action?.status === 'pago' ? 'Confirmar pagamento recebido?' : 'Cancelar cobrança?'}</DialogTitle><DialogDescription>{action?.status === 'pago' ? 'Confirme somente após receber o pagamento. O acesso retorna se não houver outras cobranças atrasadas há cinco dias.' : 'Esta cobrança deixará de gerar atraso e suspensão.'}</DialogDescription></DialogHeader><div className="flex justify-end gap-3"><Button variant="outline" onClick={() => setAction(null)} disabled={busy}>Voltar</Button><Button onClick={resolve} disabled={busy}>{busy ? 'Salvando...' : 'Confirmar'}</Button></div></DialogContent></Dialog>
  </section>;
}