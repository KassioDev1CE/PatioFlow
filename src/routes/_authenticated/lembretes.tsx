import { RequireRole } from "@/components/RequireRole";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { MessageCircle, Check, Send } from "lucide-react";
import { waLink, msgLembrete } from "@/lib/messaging";
import { toast } from "sonner";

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
      (await supabase
        .from("lembretes")
        .select("*, clientes(nome, whatsapp), veiculos(placa, modelo)")
        .order("agendado_para", { ascending: true })).data ?? [],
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
      <div className="flex items-center justify-between gap-3 p-3 border border-border rounded-lg">
        <div>
          <div className="font-medium flex items-center gap-2">
            {l.clientes?.nome} · {l.veiculos?.placa ?? "—"}
            <Badge variant="outline" className="text-[10px]">{l.tipo}</Badge>
          </div>
          <div className="text-sm text-muted-foreground">{l.mensagem}</div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline">{l.agendado_para}</Badge>
          {!l.enviado && (
            <>
              <a href={link} target="_blank" rel="noopener noreferrer">
                <Button size="sm" variant="outline"><MessageCircle className="h-4 w-4 mr-1" /> WhatsApp</Button>
              </a>
              <Button size="sm" onClick={() => marcarEnviado(l.id)}><Check className="h-4 w-4" /></Button>
            </>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="p-6 max-w-5xl space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <h1 className="text-3xl font-bold" style={{ fontFamily: "Sora, sans-serif" }}>Lembretes</h1>
        <Button size="sm" onClick={() => enviarLote(vencidos)} disabled={vencidos.length === 0}>
          <Send className="h-4 w-4 mr-1" /> Enviar todos de hoje ({vencidos.length})
        </Button>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <CardTitle>Para hoje ({vencidos.length})</CardTitle>
          {vencidos.length > 0 && (
            <Button size="sm" variant="outline" onClick={() => enviarLote(vencidos)}>
              <Send className="h-4 w-4 mr-1" /> Enviar em lote
            </Button>
          )}
        </CardHeader>
        <CardContent className="space-y-2">
          {vencidos.length === 0 && <p className="text-sm text-muted-foreground">Nada para hoje.</p>}
          {vencidos.map((l: any) => <Row key={l.id} l={l} />)}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Agendados ({futuros.length})</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {futuros.length === 0 && <p className="text-sm text-muted-foreground">Sem agendamentos futuros.</p>}
          {futuros.map((l: any) => <Row key={l.id} l={l} />)}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Enviados ({enviados.length})</CardTitle></CardHeader>
        <CardContent className="space-y-2">
          {enviados.map((l: any) => <Row key={l.id} l={l} />)}
        </CardContent>
      </Card>
    </div>
  );
}
