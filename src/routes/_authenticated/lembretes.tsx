import { RequireRole } from "@/components/RequireRole";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MessageCircle, Check, Send, BellRing, Calendar, CheckCheck } from "lucide-react";
import { waLink, msgLembrete } from "@/lib/messaging";
import { toast } from "sonner";
import { VehiclePlate } from "@/components/VehiclePlate";

export const Route = createFileRoute("/_authenticated/lembretes")({
  head: () => ({
    meta: [
      { property: "og:title", content: "Lembretes — PatioFlow" },
      { property: "og:description", content: "Pós-venda preditivo: revisões e retornos agendados." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Lembretes — PatioFlow" },
      { name: "description", content: "Pós-venda preditivo: revisões e retornos agendados." },
    ],
  }),
  component: () => (
    <RequireRole allow={["owner", "atendente"]}>
      <Lembretes />
    </RequireRole>
  ),
});

function Lembretes() {
  const qc = useQueryClient();
  const { data: lembretes = [] } = useQuery({
    queryKey: ["lembretes"],
    queryFn: async () =>
      (
        await supabase
          .from("lembretes")
          .select("*, clientes(nome, whatsapp), veiculos(placa, modelo)")
          .order("agendado_para", { ascending: true })
      ).data ?? [],
  });

  const hoje = new Date().toISOString().slice(0, 10);
  const vencidos = lembretes.filter((l: any) => !l.enviado && l.agendado_para <= hoje);
  const futuros = lembretes.filter((l: any) => !l.enviado && l.agendado_para > hoje);
  const enviados = lembretes.filter((l: any) => l.enviado);

  async function marcarEnviado(id: string) {
    const { error } = await supabase.from("lembretes").update({ enviado: true }).eq("id", id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["lembretes"] });
  }

  function mensagemPara(l: any) {
    if (l.mensagem) return l.mensagem;
    return msgLembrete({ cliente: l.clientes?.nome ?? "", placa: l.veiculos?.placa ?? "seu veículo" });
  }

  async function enviarLote(lista: any[]) {
    if (lista.length === 0) return;
    const ids: string[] = [];
    for (const l of lista) {
      if (!l.clientes?.whatsapp) continue;
      const url = waLink(l.clientes.whatsapp, mensagemPara(l));
      window.open(url, "_blank", "noopener,noreferrer");
      ids.push(l.id);
      await new Promise((r) => setTimeout(r, 350));
    }
    if (ids.length) {
      await supabase.from("lembretes").update({ enviado: true }).in("id", ids);
      qc.invalidateQueries({ queryKey: ["lembretes"] });
      toast.success(`${ids.length} lembrete(s) enviados`);
    }
  }

  const Row = ({ l }: { l: any }) => {
    const link = waLink(l.clientes?.whatsapp, mensagemPara(l));
    return (
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 border border-border bg-surface-subtle/50 rounded-lg">
        <div className="flex items-center gap-3 min-w-0">
          {l.veiculos?.placa && <VehiclePlate placa={l.veiculos.placa} />}
          <div className="min-w-0">
            <div className="font-semibold text-sm flex items-center gap-2 flex-wrap">
              <span>{l.clientes?.nome}</span>
              <Badge variant="outline" className="text-[10px]">{l.tipo}</Badge>
            </div>
            <div className="text-xs text-muted-foreground mt-0.5">{l.mensagem}</div>
          </div>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <Badge variant="outline">{l.agendado_para}</Badge>
          {!l.enviado && (
            <>
              <a href={link} target="_blank" rel="noopener noreferrer">
                <Button size="sm" variant="outline"><MessageCircle className="h-4 w-4 mr-1.5" /> WhatsApp</Button>
              </a>
              <Button size="sm" onClick={() => marcarEnviado(l.id)} title="Marcar como enviado"><Check className="h-4 w-4" /></Button>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="p-4 sm:p-8 max-w-5xl mx-auto space-y-6">
      <div className="flex items-end justify-between flex-wrap gap-4">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground/80 mb-1">Pós-venda preditivo</p>
          <h1 className="text-3xl font-bold tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>Lembretes</h1>
        </div>
        <Button size="sm" onClick={() => enviarLote(vencidos)} disabled={vencidos.length === 0}>
          <Send className="h-4 w-4 mr-1.5" /> Enviar todos de hoje ({vencidos.length})
        </Button>
      </div>

      <Tabs defaultValue="hoje" className="space-y-4">
        <TabsList>
          <TabsTrigger value="hoje">
            <BellRing className="h-4 w-4" />
            <span>Para hoje</span>
            <Badge variant={vencidos.length > 0 ? "default" : "secondary"} className="ml-0.5 rounded-full px-1.5 h-5 text-[11px]">
              {vencidos.length}
            </Badge>
          </TabsTrigger>
          <TabsTrigger value="agendados">
            <Calendar className="h-4 w-4" />
            <span>Agendados</span>
            <Badge variant="secondary" className="ml-0.5 rounded-full px-1.5 h-5 text-[11px]">{futuros.length}</Badge>
          </TabsTrigger>
          <TabsTrigger value="enviados">
            <CheckCheck className="h-4 w-4" />
            <span>Enviados</span>
            <Badge variant="secondary" className="ml-0.5 rounded-full px-1.5 h-5 text-[11px]">{enviados.length}</Badge>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="hoje">
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base">Lembretes para hoje</CardTitle>
              {vencidos.length > 0 && (
                <Button size="sm" variant="outline" onClick={() => enviarLote(vencidos)}>
                  <Send className="h-4 w-4 mr-1.5" /> Enviar em lote
                </Button>
              )}
            </CardHeader>
            <CardContent className="space-y-2.5">
              {vencidos.length === 0 && <p className="text-sm text-muted-foreground">Nada para hoje.</p>}
              {vencidos.map((l: any) => <Row key={l.id} l={l} />)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="agendados">
          <Card>
            <CardHeader><CardTitle className="text-base">Próximos retornos agendados</CardTitle></CardHeader>
            <CardContent className="space-y-2.5">
              {futuros.length === 0 && <p className="text-sm text-muted-foreground">Sem agendamentos futuros.</p>}
              {futuros.map((l: any) => <Row key={l.id} l={l} />)}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="enviados">
          <Card>
            <CardHeader><CardTitle className="text-base">Histórico de envios</CardTitle></CardHeader>
            <CardContent className="space-y-2.5">
              {enviados.length === 0 && <p className="text-sm text-muted-foreground">Nenhum lembrete enviado ainda.</p>}
              {enviados.map((l: any) => <Row key={l.id} l={l} />)}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
