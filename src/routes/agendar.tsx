import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { toast } from "sonner";
import { Wrench, CalendarDays, CheckCircle } from "lucide-react";

export const Route = createFileRoute("/agendar")({
  head: () => ({
    meta: [
      { title: "Agendar Serviço — PatioFlow" },
      { name: "description", content: "Agende um horário para o serviço do seu veículo." },
    ],
  }),
  validateSearch: (s: Record<string, unknown>): { oficina?: string } => ({ oficina: typeof s.oficina === "string" ? s.oficina : undefined }),
  component: AgendarPage,
});

function AgendarPage() {
  const [step, setStep] = useState<"form" | "success">("form");
  const [loading, setLoading] = useState(false);
  const [nome, setNome] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [placa, setPlaca] = useState("");
  const [modelo, setModelo] = useState("");
  const [servico, setServico] = useState("");
  const [data, setData] = useState<Date | undefined>(undefined);
  const [hora, setHora] = useState("09:00");
  const { oficina: oficinaId } = Route.useSearch();
  const [oficina, setOficina] = useState<{ id: string; nome: string } | null | undefined>(undefined);

  useEffect(() => {
    if (!oficinaId || !/^[0-9a-f-]{36}$/i.test(oficinaId)) { setOficina(null); return; }
    supabase.rpc("oficina_publica", { _id: oficinaId }).then(({ data }) => setOficina((data as any)?.[0] ?? null));
  }, [oficinaId]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!data) return toast.error("Selecione uma data");

    setLoading(true);
    try {
      const dataAgendamento = new Date(data);
      const [h, m] = hora.split(":").map(Number);
      dataAgendamento.setHours(h, m, 0, 0);

      if (!oficina) throw new Error("Oficina não identificada");
      const { error } = await supabase.rpc("criar_agendamento", {
        _oficina_id: oficina.id,
        _nome: nome,
        _whatsapp: whatsapp,
        _placa: placa,
        _modelo: modelo,
        _servico: servico,
        _data: dataAgendamento.toISOString(),
      });

      if (error) throw error;
      setStep("success");
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  if (step === "success") {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md text-center">
          <CardContent className="pt-8 pb-8">
            <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
              <CheckCircle className="h-8 w-8 text-primary" />
            </div>
            <h1 className="text-2xl font-bold mb-2" style={{ fontFamily: "Sora, sans-serif" }}>
              Solicitação Enviada!
            </h1>
            <p className="text-muted-foreground mb-6">
              Sua solicitação foi recebida. A oficina entrará em contato pelo WhatsApp para confirmar.
            </p>
            <Button asChild variant="outline">
              <a href="/">Voltar ao início</a>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (oficina === undefined) {
    return <div className="min-h-screen bg-background flex items-center justify-center text-muted-foreground">Carregando...</div>;
  }

  if (oficina === null) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center p-4">
        <Card className="w-full max-w-md text-center">
          <CardContent className="pt-8 pb-8 space-y-3">
            <h1 className="text-2xl font-bold" style={{ fontFamily: "Sora, sans-serif" }}>Link de agendamento inválido</h1>
            <p className="text-muted-foreground">Peça à sua oficina o link de agendamento dela para reservar um horário.</p>
            <Button asChild variant="outline"><a href="/">Voltar ao início</a></Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/60 bg-background/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center gap-3">
          <div
            className="flex h-9 w-9 items-center justify-center rounded-lg text-primary-foreground"
            style={{ background: "var(--gradient-primary)" }}
          >
            <Wrench className="h-4.5 w-4.5" />
          </div>
          <span className="font-bold text-lg" style={{ fontFamily: "Sora, sans-serif" }}>{oficina.nome}</span>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-8">
        <div className="mb-8 text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 text-primary px-4 py-1.5 text-sm font-medium mb-4">
            <CalendarDays className="h-4 w-4" /> Agendamento de Serviço
          </div>
          <h1 className="text-3xl font-bold mb-2" style={{ fontFamily: "Sora, sans-serif" }}>
            Reserve seu horário
          </h1>
          <p className="text-muted-foreground">
            Preencha os dados abaixo e a oficina entrará em contato para confirmar.
          </p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Dados do agendamento</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-5">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="nome">Seu nome *</Label>
                  <Input id="nome" required value={nome} onChange={(e) => setNome(e.target.value)} className="mt-1" />
                </div>
                <div>
                  <Label htmlFor="whatsapp">WhatsApp *</Label>
                  <Input id="whatsapp" type="tel" required placeholder="11999999999" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} className="mt-1" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="placa">Placa do veículo *</Label>
                  <Input id="placa" required placeholder="ABC-1234" value={placa} onChange={(e) => setPlaca(e.target.value)} className="mt-1" />
                </div>
                <div>
                  <Label htmlFor="modelo">Modelo</Label>
                  <Input id="modelo" placeholder="Honda Civic" value={modelo} onChange={(e) => setModelo(e.target.value)} className="mt-1" />
                </div>
              </div>

              <div>
                <Label htmlFor="servico">Serviço desejado *</Label>
                <Textarea
                  id="servico"
                  required
                  rows={3}
                  placeholder="Descreva o serviço ou problema..."
                  value={servico}
                  onChange={(e) => setServico(e.target.value)}
                  className="mt-1"
                />
              </div>

              <div>
                <Label>Data preferencial *</Label>
                <div className="mt-2 flex flex-col items-center">
                  <Calendar
                    mode="single"
                    selected={data}
                    onSelect={setData}
                    fromDate={new Date()}
                    disabled={(d) => d.getDay() === 0}
                    className="rounded-md border"
                  />
                </div>
              </div>

              {data && (
                <div>
                  <Label htmlFor="hora">Horário preferencial *</Label>
                  <select
                    id="hora"
                    value={hora}
                    onChange={(e) => setHora(e.target.value)}
                    className="mt-1 flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                  >
                    {["08:00", "09:00", "10:00", "11:00", "13:00", "14:00", "15:00", "16:00", "17:00"].map((h) => (
                      <option key={h} value={h}>{h}</option>
                    ))}
                  </select>
                </div>
              )}

              <Button type="submit" className="w-full" disabled={loading || !data}>
                {loading ? "Enviando..." : "Solicitar Agendamento"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <p className="text-center text-sm text-muted-foreground mt-6">
          Já é cliente? <a href="/acompanhar" className="text-primary hover:underline">Acompanhe sua OS</a>
        </p>
      </main>
    </div>
  );
}
