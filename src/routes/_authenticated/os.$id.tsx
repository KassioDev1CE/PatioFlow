import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { OS_STATUSES, uploadEvidence, getOficinaId, deleteOrdemServico } from "@/lib/patio";
import { VehiclePlate } from "@/components/VehiclePlate";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { useState } from "react";
import {
  Camera,
  ImagePlus,
  Sparkles,
  MessageCircle,
  FileDown,
  FileText,
  Clock,
  Check,
  Lock,
  Search,
  Trash2,
  ArrowLeft,
  ClipboardList,
  Wallet,
  History,
  GitBranch,
  Wrench,
} from "lucide-react";
import { BarcodeScannerButton } from "@/components/BarcodeScanner";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { buildItemTimeline } from "@/lib/timeline";
import { useServerFn } from "@tanstack/react-start";
import { analisarVistoria } from "@/lib/ai.functions";
import { waLink, msgOrcamento, msgCobranca } from "@/lib/messaging";
import { buildTimeline } from "@/lib/timeline";
import { exportOsPdf } from "@/lib/pdf";
import { useSession } from "@/lib/session";

export const Route = createFileRoute("/_authenticated/os/$id")({
  head: () => ({ meta: [
      { name: "description", content: "Vistoria, orçamento, execução e pagamentos da ordem de serviço." },
      { property: "og:title", content: "OS — PatioFlow" },
      { property: "og:description", content: "Vistoria, orçamento, execução e pagamentos da ordem de serviço." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },{ title: "OS — PatioFlow" }] }),
  component: OsDetail,
});

function OsDetail() {
  const { id } = Route.useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { data: me } = useSession();
  const podeAtribuir = me?.role === "owner" || me?.role === "atendente" || me?.role === "super_admin";
  const canDelete = me?.role === "owner";
  const [excluindoOs, setExcluindoOs] = useState(false);

  const { data: os } = useQuery({
    queryKey: ["os", id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("ordens_servico")
        .select("*, veiculos(placa, modelo, ano, quilometragem, clientes(id, nome, whatsapp, status_credito))")
        .eq("id", id).single();
      if (error) throw error;
      return data;
    },
  });

  const { data: oficinaInfo } = useQuery({
    queryKey: ["oficina-info", (os as any)?.oficina_id],
    enabled: !!(os as any)?.oficina_id,
    queryFn: async () => {
      const { data } = await supabase
        .from("oficinas")
        .select("nome, cidade, whatsapp")
        .eq("id", (os as any).oficina_id)
        .maybeSingle();
      return data;
    },
  });

  const { data: mecanicos = [] } = useQuery({
    queryKey: ["mecanicos-oficina", (os as any)?.oficina_id],
    enabled: !!os,
    queryFn: async () => {
      // Apenas usuários com role 'mecanico' vinculados à MESMA oficina da OS.
      const { data: roles } = await supabase
        .from("user_roles")
        .select("user_id, role, oficina_id")
        .eq("role", "mecanico")
        .eq("oficina_id", (os as any).oficina_id);
      const ids = Array.from(new Set((roles ?? []).map((r: any) => r.user_id)));
      if (ids.length === 0) return [];
      const { data: profs } = await supabase
        .from("profiles")
        .select("id, nome, oficina_id")
        .in("id", ids)
        .eq("oficina_id", (os as any).oficina_id);
      const byId = new Map((profs ?? []).map((p: any) => [p.id, p]));
      return ids
        .filter((uid) => byId.has(uid))
        .map((uid) => ({ user_id: uid, role: "mecanico", profiles: byId.get(uid) }));
    },
  });

  const { data: fotos = [] } = useQuery({
    queryKey: ["vistoria", id],
    queryFn: async () => (await supabase.from("vistoria_fotos").select("*").eq("os_id", id)).data ?? [],
  });

  const { data: itens = [] } = useQuery({
    queryKey: ["itens", id],
    queryFn: async () => (await supabase.from("itens_orcamento").select("*").eq("os_id", id).order("created_at")).data ?? [],
  });

  const { data: financeiro } = useQuery({
    queryKey: ["financeiro", id],
    queryFn: async () => (await supabase.from("financeiro_receber").select("*").eq("os_id", id).maybeSingle()).data,
  });

  if (!os) return <div className="p-4 sm:p-8 text-muted-foreground">Carregando...</div>;

  async function updateStatus(status: string) {
    const { error } = await supabase.from("ordens_servico").update({ status }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success("Status atualizado");
    qc.invalidateQueries({ queryKey: ["os", id] });
    qc.invalidateQueries({ queryKey: ["os-list"] });
  }

  async function handleDeleteOs() {
    setExcluindoOs(true);
    try {
      await deleteOrdemServico(id);
      toast.success(`OS ${os?.veiculos?.placa ?? ""} excluída`);
      qc.invalidateQueries({ queryKey: ["os-list"] });
      qc.invalidateQueries({ queryKey: ["pecas"] });
      qc.invalidateQueries({ queryKey: ["alertas-estoque"] });
      qc.invalidateQueries({ queryKey: ["alertas-estoque-count"] });
      qc.invalidateQueries({ queryKey: ["financeiro-all"] });
      qc.invalidateQueries({ queryKey: ["rel-os"] });
      qc.invalidateQueries({ queryKey: ["rel-financeiro"] });
      navigate({ to: "/dashboard", replace: true });
    } catch (e: any) {
      toast.error(e.message ?? "Falha ao excluir OS");
    } finally {
      setExcluindoOs(false);
    }
  }

  const trackUrl = typeof window !== "undefined"
    ? `${window.location.origin}/r/${encodeURIComponent(os.veiculos?.placa ?? "")}`
    : "";
  const waNotify = waLink(
    os.veiculos?.clientes?.whatsapp,
    `Olá, ${os.veiculos?.clientes?.nome ?? ""}! Atualização do seu ${os.veiculos?.placa}: status "${os.status}". Acompanhe em: ${trackUrl}`
  );

  async function marcarWhatsappEnviado() {
    await supabase.from("ordens_servico").update({ whatsapp_enviado_em: new Date().toISOString() }).eq("id", id);
    qc.invalidateQueries({ queryKey: ["os", id] });
  }

  const waEnv = os.whatsapp_enviado_em ? new Date(os.whatsapp_enviado_em) : null;

  async function atribuirMecanico(userId: string) {
    if (!podeAtribuir) return toast.error("Apenas atendente ou dono pode alterar o mecânico");
    const value = userId === "__none__" ? null : userId;
    const { error } = await supabase.from("ordens_servico").update({ mecanico_id: value }).eq("id", id);
    if (error) return toast.error(error.message);
    toast.success(value ? "Mecânico atribuído" : "Atribuição removida");
    qc.invalidateQueries({ queryKey: ["os", id] });
  }

  const mecanicoAtual = (mecanicos as any[]).find((m) => m.user_id === (os as any).mecanico_id);
  const totalAprovado = itens.filter((i: any) => i.status_item === "Aprovado").reduce((s: number, i: any) => s + Number(i.valor), 0);

  return (
    <div className="p-4 sm:p-8 max-w-6xl mx-auto space-y-6">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground hover:text-foreground">
            <Link to="/dashboard">
              <ArrowLeft className="h-4 w-4 mr-1.5" /> Voltar ao Pátio
            </Link>
          </Button>
          {canDelete && (
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button size="sm" variant="destructive" className="gap-1.5">
                  <Trash2 className="h-4 w-4" /> Excluir OS
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Excluir OS · {os.veiculos?.placa}?</AlertDialogTitle>
                  <AlertDialogDescription>
                    Esta ação remove permanentemente a ordem de serviço de{" "}
                    <strong>{os.veiculos?.clientes?.nome ?? "cliente"}</strong> ({os.veiculos?.modelo ?? "veículo"}),
                    junto com fotos da vistoria, itens de orçamento, versões e cobranças vinculadas. Não é possível desfazer.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel disabled={excluindoOs}>Cancelar</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={handleDeleteOs}
                    disabled={excluindoOs}
                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                  >
                    {excluindoOs ? "Excluindo..." : "Confirmar exclusão"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          )}
        </div>

        <Card className="p-5">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="flex items-center gap-2.5 flex-wrap">
                <VehiclePlate placa={os.veiculos?.placa} size="md" />
                <h1 className="text-xl sm:text-2xl font-bold tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>
                  {os.veiculos?.modelo ?? "Ordem de Serviço"}{os.veiculos?.ano ? ` (${os.veiculos.ano})` : ""}
                </h1>
                <Badge variant="outline" className="font-mono text-xs">v{os.versao ?? 1}</Badge>
                <Badge>{os.status}</Badge>
                {os.assinatura_url && <Badge variant="secondary">Assinado</Badge>}
                {waEnv && (
                  <Badge variant="secondary" className="gap-1">
                    <Check className="h-3 w-3" /> WhatsApp {waEnv.toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                  </Badge>
                )}
              </div>
              <p className="text-sm text-muted-foreground">
                Cliente: <span className="text-foreground/90 font-medium">{os.veiculos?.clientes?.nome}</span> · {os.veiculos?.clientes?.whatsapp}
              </p>
              <p className="text-xs text-muted-foreground flex items-center gap-1.5">
                <Wrench className="h-3.5 w-3.5 text-primary" />
                Mecânico responsável: <span className="text-foreground/90 font-medium">{mecanicoAtual?.profiles?.nome ?? "Não atribuído"}</span>
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <Select value={(os as any).mecanico_id ?? "__none__"} onValueChange={atribuirMecanico} disabled={!podeAtribuir}>
                <SelectTrigger className="w-44 bg-background"><SelectValue placeholder="Atribuir mecânico" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Sem mecânico</SelectItem>
                  {(mecanicos as any[]).map((m) => (
                    <SelectItem key={m.user_id} value={m.user_id}>
                      {m.profiles?.nome ?? "(sem nome)"}
                    </SelectItem>
                  ))}
                  {(mecanicos as any[]).length === 0 && (
                    <div className="px-2 py-2 text-xs text-muted-foreground">
                      Nenhum mecânico cadastrado nesta oficina. Convide em <b>Equipe</b>.
                    </div>
                  )}
                </SelectContent>
              </Select>
              <Select value={os.status} onValueChange={updateStatus}>
                <SelectTrigger className="w-44 bg-background"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {OS_STATUSES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                </SelectContent>
              </Select>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  exportOsPdf({
                    os,
                    itens,
                    fotos,
                    financeiro,
                    oficina: oficinaInfo?.nome,
                    oficinaInfo,
                    mecanico: mecanicoAtual?.profiles?.nome,
                  })
                }
              >
                <FileDown className="h-4 w-4 mr-1.5" /> PDF
              </Button>
              <Button asChild size="sm" variant="outline">
                <Link to="/notas-fiscais" search={{ os: os.id }}>
                  <FileText className="h-4 w-4 mr-1.5" /> Emitir NF
                </Link>
              </Button>
              {os.veiculos?.placa && (
                <Button asChild size="sm" variant="outline">
                  <Link to="/prontuario/$placa" params={{ placa: String(os.veiculos.placa).toUpperCase().replace(/[^A-Z0-9]/g, "") }}>
                    <History className="h-4 w-4 mr-1.5" /> Prontuário
                  </Link>
                </Button>
              )}
              <a href={waNotify} target="_blank" rel="noopener noreferrer" onClick={marcarWhatsappEnviado}>
                <Button size="sm" variant="outline"><MessageCircle className="h-4 w-4 mr-1.5" /> Notificar cliente</Button>
              </a>
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border rounded-md border border-border bg-background/50 overflow-hidden">
            <div className="px-3.5 py-2.5">
              <div className="text-[11px] font-medium text-muted-foreground">Total aprovado</div>
              <div className="text-lg font-bold tracking-tight tabular-nums mt-0.5" style={{ fontFamily: "Sora, sans-serif" }}>
                R$ {totalAprovado.toFixed(2)}
              </div>
            </div>
            <div className="px-3.5 py-2.5">
              <div className="text-[11px] font-medium text-muted-foreground">Itens orçamento</div>
              <div className="text-lg font-bold tracking-tight tabular-nums mt-0.5" style={{ fontFamily: "Sora, sans-serif" }}>{itens.length}</div>
            </div>
            <div className="px-3.5 py-2.5">
              <div className="text-[11px] font-medium text-muted-foreground">Fotos vistoria</div>
              <div className="text-lg font-bold tracking-tight tabular-nums mt-0.5" style={{ fontFamily: "Sora, sans-serif" }}>{fotos.length} / 4</div>
            </div>
            <div className="px-3.5 py-2.5">
              <div className="text-[11px] font-medium text-muted-foreground">Pagamento</div>
              <div className="text-lg font-bold tracking-tight truncate mt-0.5" style={{ fontFamily: "Sora, sans-serif" }}>
                {financeiro?.status_pagamento ?? "Em aberto"}
              </div>
            </div>
          </div>
        </Card>
      </div>

      <Tabs defaultValue="vistoria" className="space-y-4">
        <TabsList>
          <TabsTrigger value="vistoria">
            <Camera className="h-4 w-4" />
            <span>Vistoria</span>
            <Badge variant="secondary" className="ml-0.5 rounded-full px-1.5 h-5 text-[11px]">{fotos.length}</Badge>
          </TabsTrigger>
          <TabsTrigger value="orcamento">
            <ClipboardList className="h-4 w-4" />
            <span>Orçamento</span>
            <Badge variant="secondary" className="ml-0.5 rounded-full px-1.5 h-5 text-[11px]">{itens.length}</Badge>
          </TabsTrigger>
          <TabsTrigger value="financeiro">
            <Wallet className="h-4 w-4" />
            <span>Financeiro</span>
          </TabsTrigger>
          <TabsTrigger value="timeline">
            <History className="h-4 w-4" />
            <span>Timeline</span>
          </TabsTrigger>
          <TabsTrigger value="versoes">
            <GitBranch className="h-4 w-4" />
            <span>Versões</span>
          </TabsTrigger>
        </TabsList>
        <TabsContent value="vistoria">
          <VistoriaPanel osId={id} fotos={fotos} avarias={os.avarias_texto} sintomas={os.sintomas} />
        </TabsContent>
        <TabsContent value="orcamento">
          <OrcamentoPanel osId={id} itens={itens} os={os} />
        </TabsContent>
        <TabsContent value="financeiro">
          <FinanceiroPanel osId={id} itens={itens} financeiro={financeiro} os={os} />
        </TabsContent>
        <TabsContent value="timeline">
          <TimelinePanel os={os} itens={itens} financeiro={financeiro} />
        </TabsContent>
        <TabsContent value="versoes">
          <VersoesPanel osId={id} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function VersoesPanel({ osId }: { osId: string }) {
  const { data: versoes = [] } = useQuery({
    queryKey: ["os-versoes", osId],
    queryFn: async () =>
      (await supabase.from("os_versoes").select("*").eq("os_id", osId).order("versao", { ascending: false })).data ?? [],
  });
  const [a, setA] = useState<string>("");
  const [b, setB] = useState<string>("");
  const va = versoes.find((v: any) => v.id === a);
  const vb = versoes.find((v: any) => v.id === b);

  function diffItens(x: any, y: any) {
    const xi: any[] = x?.itens ?? []; const yi: any[] = y?.itens ?? [];
    const map = new Map<string, { a?: any; b?: any }>();
    xi.forEach((it) => map.set(it.id, { ...(map.get(it.id) ?? {}), a: it }));
    yi.forEach((it) => map.set(it.id, { ...(map.get(it.id) ?? {}), b: it }));
    return Array.from(map.entries()).map(([id, pair]) => {
      let tag: "igual" | "adicionado" | "removido" | "alterado" = "igual";
      if (!pair.a) tag = "adicionado";
      else if (!pair.b) tag = "removido";
      else if (JSON.stringify(pair.a) !== JSON.stringify(pair.b)) tag = "alterado";
      return { id, tag, a: pair.a, b: pair.b };
    });
  }

  return (
    <Card>
      <CardHeader><CardTitle>Histórico de versões</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {versoes.length === 0 && <p className="text-sm text-muted-foreground">Sem versões registradas.</p>}
        <div className="space-y-2">
          {versoes.map((v: any) => (
            <div key={v.id} className="flex items-center justify-between border border-border rounded p-2 text-sm">
              <div>
                <Badge variant="outline" className="mr-2">v{v.versao}</Badge>
                <span className="text-muted-foreground">{new Date(v.created_at).toLocaleString("pt-BR")}</span>
                <span className="ml-2">· {v.status} · {(v.itens ?? []).length} itens · R$ {Number(v.total_aprovado).toFixed(2)}</span>
              </div>
            </div>
          ))}
        </div>

        {versoes.length >= 2 && (
          <div className="pt-3 border-t border-border space-y-3">
            <div className="text-xs uppercase tracking-widest text-muted-foreground">Comparar duas versões</div>
            <div className="grid gap-2 md:grid-cols-2">
              <Select value={a} onValueChange={setA}>
                <SelectTrigger><SelectValue placeholder="Versão A" /></SelectTrigger>
                <SelectContent>
                  {versoes.map((v: any) => <SelectItem key={v.id} value={v.id}>v{v.versao} — {new Date(v.created_at).toLocaleDateString("pt-BR")}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={b} onValueChange={setB}>
                <SelectTrigger><SelectValue placeholder="Versão B" /></SelectTrigger>
                <SelectContent>
                  {versoes.map((v: any) => <SelectItem key={v.id} value={v.id}>v{v.versao} — {new Date(v.created_at).toLocaleDateString("pt-BR")}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>

            {va && vb && (
              <div className="space-y-1 text-sm">
                {diffItens(va, vb).map((d) => {
                  const item = d.b ?? d.a;
                  const cor = d.tag === "adicionado" ? "bg-green-500/10 text-green-500" :
                              d.tag === "removido" ? "bg-red-500/10 text-red-500" :
                              d.tag === "alterado" ? "bg-yellow-500/10 text-yellow-500" :
                              "bg-muted text-muted-foreground";
                  return (
                    <div key={d.id} className="flex items-center justify-between border border-border/40 rounded p-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className={`text-[10px] px-1.5 py-0.5 rounded ${cor}`}>{d.tag}</span>
                        <span className="truncate">{item.nome_item}</span>
                      </div>
                      <div className="text-xs text-muted-foreground shrink-0">
                        {d.tag === "alterado" && d.a && d.b
                          ? `R$ ${Number(d.a.valor).toFixed(2)} → R$ ${Number(d.b.valor).toFixed(2)} · ${d.a.status_item} → ${d.b.status_item}`
                          : `R$ ${Number(item.valor).toFixed(2)} · ${item.status_item}`}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function TimelinePanel({ os, itens, financeiro }: { os: any; itens: any[]; financeiro: any }) {
  const events = buildTimeline(os, itens, financeiro);
  return (
    <Card>
      <CardHeader><CardTitle>Linha do tempo</CardTitle></CardHeader>
      <CardContent>
        {events.length === 0 ? <p className="text-sm text-muted-foreground">Sem eventos ainda.</p> : (
          <ol className="relative border-l border-border/60 ml-3 space-y-4">
            {events.map((e, i) => (
              <li key={i} className="ml-4">
                <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full bg-primary" />
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <Clock className="h-3 w-3" /> {new Date(e.at).toLocaleString("pt-BR")}
                </div>
                <div className="font-medium">{e.label}</div>
                {e.detail && <div className="text-sm text-muted-foreground">{e.detail}</div>}
              </li>
            ))}
          </ol>
        )}
      </CardContent>
    </Card>
  );
}

function VistoriaPanel({ osId, fotos, avarias, sintomas }: { osId: string; fotos: any[]; avarias: string | null; sintomas: string | null }) {
  const qc = useQueryClient();
  const [uploading, setUploading] = useState<string | null>(null);
  const [avariasTxt, setAvariasTxt] = useState(avarias ?? "");
  const [sintomasTxt, setSintomasTxt] = useState(sintomas ?? "");
  const lados = ["Frente", "Traseira", "Lateral Esq.", "Lateral Dir."];
  const [analisando, setAnalisando] = useState(false);
  const [sugestoes, setSugestoes] = useState<Array<{ nome_item: string; valor: number; justificativa: string }>>([]);
  const analisar = useServerFn(analisarVistoria);

  async function analisarIA() {
    if (fotos.length === 0) return toast.error("Adicione fotos primeiro");
    setAnalisando(true);
    try {
      const res = await analisar({ data: { osId, fotos: fotos.map((f) => ({ lado: f.lado, url: f.url })), sintomas: sintomasTxt } });
      if (res.avarias) setAvariasTxt(res.avarias);
      setSugestoes(res.itens ?? []);
      toast.success("Análise concluída");
    } catch (e: any) {
      toast.error(e.message ?? "Falha na análise");
    } finally {
      setAnalisando(false);
    }
  }

  async function aplicarSugestao(s: { nome_item: string; valor: number }) {
    const oficina_id = await getOficinaId();
    const { error } = await supabase.from("itens_orcamento").insert({ oficina_id, os_id: osId, nome_item: s.nome_item, valor: s.valor });
    if (error) return toast.error(error.message);
    setSugestoes((prev) => prev.filter((x) => x.nome_item !== s.nome_item));
    qc.invalidateQueries({ queryKey: ["itens", osId] });
    toast.success("Item adicionado ao orçamento");
  }

  async function handleUpload(lado: string, file: File | null) {
    if (!file) return;
    setUploading(lado);
    try {
      const url = await uploadEvidence(file, `vistoria/${osId}/${lado}`);
      const oficina_id = await getOficinaId();
      const { error } = await supabase.from("vistoria_fotos").insert({ oficina_id, os_id: osId, lado, url });
      if (error) throw error;
      qc.invalidateQueries({ queryKey: ["vistoria", osId] });
      toast.success(`Foto ${lado} enviada`);
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setUploading(null);
    }
  }

  async function saveNotes() {
    const { error } = await supabase.from("ordens_servico").update({ avarias_texto: avariasTxt, sintomas: sintomasTxt }).eq("id", osId);
    if (error) return toast.error(error.message);
    toast.success("Notas salvas");
    qc.invalidateQueries({ queryKey: ["os", osId] });
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <CardHeader><CardTitle>Fotos dos 4 lados</CardTitle></CardHeader>
        <CardContent className="grid grid-cols-2 gap-3">
          {lados.map((lado) => {
            const foto = fotos.find((f) => f.lado === lado);
            return (
              <div key={lado} className="space-y-1">
                <Label className="text-xs">{lado}</Label>
                {foto ? (
                  <img src={foto.url} alt={lado} className="w-full h-32 object-cover rounded border" />
                ) : (
                  <label className="flex flex-col items-center justify-center h-32 border-2 border-dashed border-border rounded cursor-pointer hover:bg-muted">
                    <Camera className="h-6 w-6 text-muted-foreground" />
                    <span className="text-xs text-muted-foreground mt-1">
                      {uploading === lado ? "Enviando..." : "Adicionar"}
                    </span>
                    <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => handleUpload(lado, e.target.files?.[0] ?? null)} />
                  </label>
                )}
              </div>
            );
          })}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle>Sintomas e avarias</CardTitle></CardHeader>
        <CardContent className="space-y-3">
          <div>
            <Label>Sintomas relatados</Label>
            <Textarea rows={3} value={sintomasTxt} onChange={(e) => setSintomasTxt(e.target.value)} />
          </div>
          <div>
            <Label>Avarias visíveis</Label>
            <Textarea rows={5} value={avariasTxt} onChange={(e) => setAvariasTxt(e.target.value)} placeholder="Risco na porta, amassado no para-choque..." />
          </div>
          <div className="flex gap-2">
            <Button onClick={saveNotes} className="flex-1">Salvar</Button>
            <Button type="button" variant="secondary" onClick={analisarIA} disabled={analisando}>
              <Sparkles className="h-4 w-4 mr-1" /> {analisando ? "Analisando..." : "Analisar com IA"}
            </Button>
          </div>
          {sugestoes.length > 0 && (
            <div className="mt-3 space-y-2">
              <Label className="text-xs">Sugestões da IA — clique para adicionar ao orçamento</Label>
              {sugestoes.map((s, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => aplicarSugestao(s)}
                  className="w-full text-left p-2 rounded border border-border hover:bg-muted"
                >
                  <div className="flex justify-between font-medium text-sm">
                    <span>{s.nome_item}</span>
                    <span>R$ {Number(s.valor).toFixed(2)}</span>
                  </div>
                  <div className="text-xs text-muted-foreground">{s.justificativa}</div>
                </button>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function OrcamentoPanel({ osId, itens, os }: { osId: string; itens: any[]; os: any }) {
  const qc = useQueryClient();
  const [nome, setNome] = useState("");
  const [valor, setValor] = useState("");
  const [pecaId, setPecaId] = useState<string>("");
  const [qtd, setQtd] = useState("1");
  const [pecaOpen, setPecaOpen] = useState(false);

  const { data: pecas = [] } = useQuery({
    queryKey: ["pecas"],
    queryFn: async () => (await supabase.from("pecas").select("id, nome, preco_venda, estoque_atual, codigo_barras, sku").order("nome")).data ?? [],
  });

  const pecaSelecionada: any = pecas.find((x: any) => x.id === pecaId);

  function onBarcode(code: string) {
    const p: any = pecas.find((x: any) => x.codigo_barras === code || x.sku === code);
    if (!p) return toast.error(`Nenhuma peça com código ${code}`);
    setPecaId(p.id);
    toast.success(`Peça: ${p.nome}`);
  }

  async function addItem() {
    const oficina_id = await getOficinaId();
    let payload: any = { oficina_id, os_id: osId, nome_item: nome, valor: +valor, quantidade: +qtd || 1 };
    if (pecaId) {
      const p: any = pecas.find((x: any) => x.id === pecaId);
      if (!p) return toast.error("Peça inválida");
      payload = { ...payload, peca_id: pecaId, nome_item: p.nome, valor: Number(p.preco_venda) * (+qtd || 1) };
    } else if (!nome || !valor) {
      return toast.error("Informe uma peça ou nome + valor");
    }
    const { error } = await supabase.from("itens_orcamento").insert(payload);
    if (error) return toast.error(error.message);
    setNome(""); setValor(""); setPecaId(""); setQtd("1");
    qc.invalidateQueries({ queryKey: ["itens", osId] });
  }

  async function updateStatus(itemId: string, status_item: string) {
    await supabase.from("itens_orcamento").update({ status_item }).eq("id", itemId);
    qc.invalidateQueries({ queryKey: ["itens", osId] });
  }

  async function uploadFoto(itemId: string, field: "foto_antiga_url" | "foto_nova_url", file: File | null) {
    if (!file) return;
    try {
      const url = await uploadEvidence(file, `itens/${osId}/${itemId}-${field}`);
      const patch = field === "foto_antiga_url" ? { foto_antiga_url: url } : { foto_nova_url: url };
      await supabase.from("itens_orcamento").update(patch).eq("id", itemId);
      qc.invalidateQueries({ queryKey: ["itens", osId] });
      toast.success("Foto salva");
    } catch (e: any) { toast.error(e.message); }
  }

  const total = itens.filter((i) => i.status_item === "Aprovado").reduce((s, i) => s + Number(i.valor), 0);
  const totalGeral = itens.reduce((s, i) => s + Number(i.valor), 0);
  const waHref = waLink(
    os?.veiculos?.clientes?.whatsapp,
    msgOrcamento({
      cliente: os?.veiculos?.clientes?.nome ?? "",
      placa: os?.veiculos?.placa ?? "",
      total: totalGeral,
    })
  );

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <CardTitle>Itens do orçamento</CardTitle>
        <a href={waHref} target="_blank" rel="noopener noreferrer">
          <Button size="sm" variant="outline" disabled={itens.length === 0}>
            <MessageCircle className="h-4 w-4 mr-1" /> Enviar orçamento
          </Button>
        </a>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-2 md:grid-cols-[1fr_1fr_90px_90px_auto]">
          <Popover open={pecaOpen} onOpenChange={setPecaOpen}>
            <PopoverTrigger asChild>
              <Button variant="outline" role="combobox" className="justify-between font-normal truncate">
                <span className="truncate max-w-[calc(100%-1.5rem)] text-left">
                  {pecaSelecionada
                    ? `${pecaSelecionada.nome} — R$ ${Number(pecaSelecionada.preco_venda).toFixed(2)}`
                    : "Peça do estoque (opcional)"}
                </span>
                <Search className="h-4 w-4 opacity-50 shrink-0 ml-2" />
              </Button>
            </PopoverTrigger>
            <PopoverContent className="p-0 w-[min(90vw,26rem)]" align="start">
              <Command>
                <CommandInput placeholder="Buscar por nome, SKU ou código..." />
                <CommandList>
                  <CommandEmpty>Nenhuma peça encontrada.</CommandEmpty>
                  <CommandGroup>
                    {pecaId && (
                      <CommandItem value="__clear__" onSelect={() => { setPecaId(""); setPecaOpen(false); }}>
                        <span className="text-muted-foreground">Limpar seleção</span>
                      </CommandItem>
                    )}
                    {pecas.map((p: any) => (
                      <CommandItem
                        key={p.id}
                        value={`${p.nome} ${p.sku ?? ""} ${p.codigo_barras ?? ""}`}
                        onSelect={() => { setPecaId(p.id); setPecaOpen(false); }}
                      >
                        <div className="flex flex-col min-w-0 flex-1">
                          <span className="truncate">{p.nome}</span>
                          <span className="text-[11px] text-muted-foreground truncate">
                            R$ {Number(p.preco_venda).toFixed(2)} · {p.estoque_atual} em estoque
                            {p.sku ? ` · ${p.sku}` : ""}
                          </span>
                        </div>
                      </CommandItem>
                    ))}
                  </CommandGroup>
                </CommandList>
              </Command>
            </PopoverContent>
          </Popover>
          <Input placeholder="ou serviço avulso" value={nome} onChange={(e) => setNome(e.target.value)} disabled={!!pecaId} />
          <Input type="number" step="0.01" placeholder="Valor" value={valor} onChange={(e) => setValor(e.target.value)} disabled={!!pecaId} />
          <Input type="number" min="1" placeholder="Qtd" value={qtd} onChange={(e) => setQtd(e.target.value)} />
          <Button onClick={addItem}>Adicionar</Button>
        </div>
        <div className="flex justify-end">
          <BarcodeScannerButton onDetected={onBarcode} label="Ler código de barras" />
        </div>

        {itens.length === 0 && <p className="text-sm text-muted-foreground">Nenhum item ainda.</p>}

        <div className="space-y-3">
          {itens.map((i) => (
            <ItemRow key={i.id} item={i} onStatus={updateStatus} onFoto={uploadFoto} />
          ))}
        </div>

        <div className="pt-3 border-t border-border flex items-center justify-between">
          <span className="text-muted-foreground">Total aprovado</span>
          <span className="text-2xl font-bold" style={{ fontFamily: "Sora, sans-serif" }}>
            R$ {total.toFixed(2)}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

function ItemRow({ item, onStatus, onFoto }: { item: any; onStatus: (id: string, s: string) => void; onFoto: (id: string, f: "foto_antiga_url" | "foto_nova_url", file: File | null) => void }) {
  const [open, setOpen] = useState(false);
  const events = buildItemTimeline(item);
  const travado = !!item.decidido_por_cliente;
  return (
    <div className="border border-border rounded-lg p-3 space-y-2">
      <div className="grid gap-3 md:grid-cols-[1fr_auto_auto_auto]">
        <div>
          <div className="font-medium truncate">{item.nome_item}</div>
          <div className="text-sm text-muted-foreground">
            R$ {Number(item.valor).toFixed(2)} {item.quantidade > 1 && `· ${item.quantidade} un`}
            {item.peca_id && <span className="ml-2 text-xs px-1.5 py-0.5 rounded bg-primary/15 text-primary">estoque</span>}
            {travado && (
              <span className="ml-2 text-xs px-1.5 py-0.5 rounded bg-status-warn/15 text-status-warn inline-flex items-center gap-1">
                <Lock className="h-3 w-3" /> decidido pelo cliente
              </span>
            )}
          </div>
        </div>
        <FotoUpload label="Antes" url={item.foto_antiga_url} onFile={(f) => onFoto(item.id, "foto_antiga_url", f)} />
        <FotoUpload label="Depois" url={item.foto_nova_url} onFile={(f) => onFoto(item.id, "foto_nova_url", f)} />
        <Select value={item.status_item} onValueChange={(v) => onStatus(item.id, v)} disabled={travado}>
          <SelectTrigger className="w-44" disabled={travado}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="Aguardando Aprovação">Aguardando</SelectItem>
            <SelectItem value="Aprovado">Aprovado</SelectItem>
            <SelectItem value="Recusado">Recusado</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <button type="button" onClick={() => setOpen((o) => !o)} className="text-xs text-muted-foreground hover:text-foreground flex items-center gap-1">
        <Clock className="h-3 w-3" /> {open ? "Ocultar" : "Ver"} timeline ({events.length})
      </button>
      {open && (
        <ol className="relative border-l border-border/60 ml-3 space-y-2 mt-2">
          {events.map((e, i) => (
            <li key={i} className="ml-4">
              <span className="absolute -left-1.5 mt-1.5 h-2 w-2 rounded-full bg-primary" />
              <div className="text-[11px] text-muted-foreground">{new Date(e.at).toLocaleString("pt-BR")}</div>
              <div className="text-sm">{e.label}{e.detail ? ` · ${e.detail}` : ""}</div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

function FotoUpload({ label, url, onFile }: { label: string; url: string | null; onFile: (f: File | null) => void }) {
  return (
    <label className="flex flex-col items-center justify-center w-24 h-24 border border-dashed border-border rounded cursor-pointer hover:bg-muted overflow-hidden">
      {url ? (
        <img src={url} alt={label} className="w-full h-full object-cover" />
      ) : (
        <>
          <ImagePlus className="h-5 w-5 text-muted-foreground" />
          <span className="text-[10px] text-muted-foreground mt-1">{label}</span>
        </>
      )}
      <input type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => onFile(e.target.files?.[0] ?? null)} />
    </label>
  );
}

function FinanceiroPanel({ osId, itens, financeiro, os }: { osId: string; itens: any[]; financeiro: any; os: any }) {
  const qc = useQueryClient();
  const total = itens.filter((i) => i.status_item === "Aprovado").reduce((s, i) => s + Number(i.valor), 0);
  const [venc, setVenc] = useState<string>("");

  async function criar(prazo: "Nenhuma" | "Aguardando Aprovação") {
    const oficina_id = await getOficinaId();
    const { error } = await supabase.from("financeiro_receber").insert({
      oficina_id, os_id: osId, valor_total: total,
      data_vencimento: prazo === "Aguardando Aprovação" && venc ? venc : null,
      solicitacao_prazo: prazo,
    });
    if (error) return toast.error(error.message);
    toast.success("Cobrança criada");
    qc.invalidateQueries({ queryKey: ["financeiro", osId] });
  }

  async function pagar() {
    await supabase.from("financeiro_receber").update({ status_pagamento: "Pago" }).eq("id", financeiro.id);
    qc.invalidateQueries({ queryKey: ["financeiro", osId] });
  }

  async function decidePrazo(decisao: "Aprovada" | "Recusada") {
    await supabase.from("financeiro_receber").update({ solicitacao_prazo: decisao }).eq("id", financeiro.id);
    qc.invalidateQueries({ queryKey: ["financeiro", osId] });
  }

  const waCobranca = waLink(
    os?.veiculos?.clientes?.whatsapp,
    msgCobranca({
      cliente: os?.veiculos?.clientes?.nome ?? "",
      placa: os?.veiculos?.placa ?? "",
      total: Number(financeiro?.valor_total ?? total),
      vencimento: financeiro?.data_vencimento,
    })
  );

  return (
    <Card>
      <CardHeader><CardTitle>Financeiro</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between p-4 rounded-lg bg-muted">
          <span>Total a cobrar</span>
          <span className="text-2xl font-bold">R$ {total.toFixed(2)}</span>
        </div>

        {!financeiro ? (
          <div className="grid gap-3 md:grid-cols-2">
            <Button onClick={() => criar("Nenhuma")} disabled={total === 0}>Cobrar à vista</Button>
            <div className="flex gap-2">
              <Input type="date" value={venc} onChange={(e) => setVenc(e.target.value)} />
              <Button variant="outline" onClick={() => criar("Aguardando Aprovação")} disabled={total === 0 || !venc}>Solicitar prazo</Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex gap-2 flex-wrap">
              <Badge>Status: {financeiro.status_pagamento}</Badge>
              <Badge variant="secondary">Prazo: {financeiro.solicitacao_prazo}</Badge>
              {financeiro.data_vencimento && <Badge variant="outline">Vence: {financeiro.data_vencimento}</Badge>}
            </div>
            {financeiro.solicitacao_prazo === "Aguardando Aprovação" && (
              <div className="flex gap-2">
                <Button size="sm" onClick={() => decidePrazo("Aprovada")}>Aprovar prazo</Button>
                <Button size="sm" variant="destructive" onClick={() => decidePrazo("Recusada")}>Recusar</Button>
              </div>
            )}
            {financeiro.status_pagamento !== "Pago" && (
              <div className="flex gap-2 flex-wrap">
                <Button onClick={pagar}>Marcar como pago</Button>
                <a href={waCobranca} target="_blank" rel="noopener noreferrer">
                  <Button variant="outline"><MessageCircle className="h-4 w-4 mr-1" /> Cobrar via WhatsApp</Button>
                </a>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}