import { RequireRole } from "@/components/RequireRole";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getOficinaId } from "@/lib/patio";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CalendarCheck, Clock, Check, X, MessageCircle, Link2 } from "lucide-react";
import { toast } from "sonner";
import { waLink } from "@/lib/messaging";

export const Route = createFileRoute("/_authenticated/agendamentos")({
  head: () => ({ meta: [
      { name: "description", content: "Agendamentos e horários de atendimento da sua oficina." },
      { property: "og:title", content: "Agendamentos — PatioFlow" },
      { property: "og:description", content: "Agendamentos e horários de atendimento da sua oficina." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },{ title: "Agendamentos — PatioFlow" }] }),
  component: () => (
    <RequireRole allow={["owner", "atendente"]}>
      <AgendamentosPage />
    </RequireRole>
  ),
});

function AgendamentosPage() {
  const qc = useQueryClient();

  const { data: agendamentos = [], isLoading } = useQuery({
    queryKey: ["agendamentos"],
    queryFn: async () => {
      const oficina_id = await getOficinaId();
      const { data } = await supabase
        .from("agendamentos")
        .select("*")
        .eq("oficina_id", oficina_id)
        .order("data_agendamento", { ascending: true });
      return data ?? [];
    },
    refetchInterval: 30000,
  });

  async function copiarLink() {
    const id = await getOficinaId();
    const url = `${window.location.origin}/agendar?oficina=${id}`;
    await navigator.clipboard.writeText(url).catch(() => {});
    toast.success("Link de agendamento copiado!", { description: url });
  }

  const pendentes = agendamentos.filter((a: any) => a.status === "pendente");
  const confirmados = agendamentos.filter((a: any) => a.status === "confirmado");
  const rejeitados = agendamentos.filter((a: any) => a.status === "rejeitado");

  async function responder(id: string, status: "confirmado" | "rejeitado") {
    const { error } = await supabase
      .from("agendamentos")
      .update({ status, respondido_em: new Date().toISOString() })
      .eq("id", id);
    if (error) return toast.error(error.message);
    qc.invalidateQueries({ queryKey: ["agendamentos"] });
    toast.success(status === "confirmado" ? "Agendamento confirmado!" : "Agendamento rejeitado.");
  }

  const CardAgendamento = ({ a, showActions }: { a: any; showActions?: boolean }) => {
    const dataFormatada = new Date(a.data_agendamento).toLocaleDateString("pt-BR", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
    const horaFormatada = new Date(a.data_agendamento).toLocaleTimeString("pt-BR", {
      hour: "2-digit",
      minute: "2-digit",
    });

    const statusVariant = ({
      pendente: "secondary",
      confirmado: "default",
      rejeitado: "destructive",
      cancelado: "outline",
    } as Record<string, any>)[a.status];

    return (
      <div className="border border-border rounded-lg p-4 space-y-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="font-semibold">{a.cliente_nome}</div>
            <div className="text-sm text-muted-foreground">{a.veiculo_placa} {a.veiculo_modelo ? `· ${a.veiculo_modelo}` : ""}</div>
          </div>
          <Badge variant={statusVariant} className="shrink-0 capitalize">{a.status}</Badge>
        </div>

        <div className="text-sm">
          <div className="flex items-center gap-2 text-muted-foreground">
            <CalendarCheck className="h-4 w-4" /> {dataFormatada}
          </div>
          <div className="flex items-center gap-2 text-muted-foreground mt-1">
            <Clock className="h-4 w-4" /> {horaFormatada}
          </div>
        </div>

        <div className="text-sm bg-muted/50 rounded-md p-2">
          {a.servico_descricao}
        </div>

        {a.observacao && (
          <div className="text-xs text-muted-foreground italic">Obs: {a.observacao}</div>
        )}

        {showActions && a.status === "pendente" && (
          <div className="flex items-center gap-2 pt-2 border-t border-border">
            <Button size="sm" onClick={() => responder(a.id, "confirmado")}>
              <Check className="h-4 w-4 mr-1" /> Confirmar
            </Button>
            <Button size="sm" variant="destructive" onClick={() => responder(a.id, "rejeitado")}>
              <X className="h-4 w-4 mr-1" /> Rejeitar
            </Button>
            <a
              href={waLink(a.cliente_whatsapp, `Olá ${a.cliente_nome}! Sobre o agendamento para ${a.veiculo_placa}...`)}
              target="_blank"
              rel="noopener noreferrer"
              className="ml-auto"
            >
              <Button size="sm" variant="outline">
                <MessageCircle className="h-4 w-4" />
              </Button>
            </a>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="p-4 sm:p-6 max-w-4xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold" style={{ fontFamily: "Sora, sans-serif" }}>Agendamentos</h1>
        <p className="text-muted-foreground text-sm mt-1">Gerencie solicitações de horário dos clientes.</p>
        <Button size="sm" variant="outline" className="mt-3" onClick={copiarLink}>
          <Link2 className="h-4 w-4 mr-1" /> Copiar link de agendamento da oficina
        </Button>
      </div>

      {isLoading ? (
        <p className="text-muted-foreground">Carregando...</p>
      ) : (
        <>
          <Card>
            <CardHeader className="flex-row items-center justify-between space-y-0">
              <CardTitle>Pendentes ({pendentes.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {pendentes.length === 0 && <p className="text-sm text-muted-foreground">Nenhuma solicitação pendente.</p>}
              {pendentes.map((a: any) => <CardAgendamento key={a.id} a={a} showActions />)}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Confirmados ({confirmados.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {confirmados.length === 0 && <p className="text-sm text-muted-foreground">Nenhum agendamento confirmado.</p>}
              {confirmados.map((a: any) => <CardAgendamento key={a.id} a={a} />)}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Rejeitados / Cancelados ({rejeitados.length})</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {rejeitados.length === 0 && <p className="text-sm text-muted-foreground">Nenhum registro.</p>}
              {rejeitados.map((a: any) => <CardAgendamento key={a.id} a={a} />)}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
