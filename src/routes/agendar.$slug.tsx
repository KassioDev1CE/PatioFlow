import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { toast } from "sonner";
import { Wrench, CheckCircle, MapPin, Clock, MessageCircle } from "lucide-react";
import { waLink } from "@/lib/messaging";

export const Route = createFileRoute("/agendar/$slug")({
  head: () => ({
    meta: [
      { title: "Agendar horário na oficina — PatioFlow" },
      { name: "description", content: "Escolha dia e horário disponíveis e garanta seu atendimento na hora." },
      { property: "og:title", content: "Agendar horário na oficina — PatioFlow" },
      { property: "og:description", content: "Escolha dia e horário e garanta seu atendimento." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AgendarOficina,
});

const isoDia = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function AgendarOficina() {
  const { slug } = Route.useParams();
  const [nome, setNome] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [placa, setPlaca] = useState("");
  const [modelo, setModelo] = useState("");
  const [servico, setServico] = useState("");
  const [dia, setDia] = useState<Date | undefined>();
  const [hora, setHora] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resultado, setResultado] = useState<{ status: string; quando: string } | null>(null);

  const { data: oficina, isLoading } = useQuery({
    queryKey: ["oficina-slug", slug],
    queryFn: async () => ((await supabase.rpc("oficina_por_slug", { _slug: slug })).data as any)?.[0] ?? null,
  });

  const { data: horarios = [], isFetching: carregandoHoras, refetch } = useQuery({
    queryKey: ["horarios", oficina?.id, dia && isoDia(dia)],
    enabled: !!oficina && !!dia,
    queryFn: async () => ((await supabase.rpc("horarios_disponiveis", { _oficina_id: oficina.id, _dia: isoDia(dia!) })).data ?? []).map((r: any) => r.hora as string),
  });

  async function enviar(e: React.FormEvent) {
    e.preventDefault();
    if (!dia || !hora) return toast.error("Escolha dia e horário");
    setLoading(true);
    const { data, error } = await supabase.rpc("criar_agendamento", {
      _oficina_id: oficina.id, _nome: nome, _whatsapp: whatsapp, _placa: placa, _modelo: modelo, _servico: servico, _dia: isoDia(dia), _hora: hora,
    });
    setLoading(false);
    if (error) { toast.error(error.message); setHora(null); refetch(); return; }
    const quando = `${dia.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long" })} às ${hora}`;
    setResultado({ status: (data as any)?.[0]?.status ?? "pendente", quando });
  }

  if (isLoading) return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Carregando...</div>;

  if (!oficina) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="max-w-md w-full text-center"><CardContent className="py-8 space-y-3">
          <h1 className="text-2xl font-bold" style={{ fontFamily: "Sora, sans-serif" }}>Oficina não encontrada</h1>
          <p className="text-muted-foreground">Esta oficina não está recebendo agendamentos online.</p>
          <Button asChild variant="outline"><Link to="/agendar">Procurar outra oficina</Link></Button>
        </CardContent></Card>
      </div>
    );
  }

  if (resultado) {
    const confirmado = resultado.status === "confirmado";
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <Card className="max-w-md w-full text-center"><CardContent className="py-8 space-y-3">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
            <CheckCircle className="h-8 w-8 text-primary" />
          </div>
          <h1 className="text-2xl font-bold" style={{ fontFamily: "Sora, sans-serif" }}>{confirmado ? "Horário confirmado!" : "Solicitação enviada!"}</h1>
          <p className="text-muted-foreground">
            <strong className="text-foreground">{oficina.nome}</strong> — {resultado.quando}.
            {confirmado ? " Seu horário já está reservado." : " A oficina vai confirmar em breve pelo WhatsApp."}
          </p>
          {oficina.whatsapp && (
            <Button asChild variant="outline"><a href={waLink(oficina.whatsapp, `Olá! Agendei ${resultado.quando} para o veículo ${placa.toUpperCase()}.`)} target="_blank" rel="noopener noreferrer"><MessageCircle className="h-4 w-4 mr-1" /> Falar com a oficina</a></Button>
          )}
        </CardContent></Card>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/60">
        <div className="max-w-2xl mx-auto px-4 py-4 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg text-primary-foreground shrink-0" style={{ background: "var(--gradient-primary)" }}>
            <Wrench className="h-5 w-5" />
          </div>
          <div className="min-w-0">
            <div className="font-bold text-lg truncate" style={{ fontFamily: "Sora, sans-serif" }}>{oficina.nome}</div>
            <div className="text-xs text-muted-foreground flex flex-wrap gap-x-3">
              {oficina.cidade && <span className="flex items-center gap-1"><MapPin className="h-3 w-3" />{oficina.cidade}</span>}
              <span className="flex items-center gap-1"><Clock className="h-3 w-3" />{String(oficina.abertura).slice(0, 5)}–{String(oficina.fechamento).slice(0, 5)}{oficina.sabado ? " · seg a sáb" : " · seg a sex"}</span>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-8 space-y-6">
        <div>
          <h1 className="text-3xl font-bold mb-1" style={{ fontFamily: "Sora, sans-serif" }}>Reserve seu horário</h1>
          <p className="text-muted-foreground">{oficina.descricao || (oficina.auto_confirmar ? "Escolha um horário livre e ele já fica garantido." : "Escolha um horário e a oficina confirma pelo WhatsApp.")}</p>
        </div>

        <form onSubmit={enviar} className="space-y-6">
          <Card>
            <CardHeader><CardTitle>1. Dia e horário</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="flex justify-center">
                <Calendar mode="single" selected={dia} onSelect={(d) => { setDia(d); setHora(null); }}
                  disabled={(d) => { const hoje = new Date(); hoje.setHours(0, 0, 0, 0); return d < hoje || d.getDay() === 0 || (d.getDay() === 6 && !oficina.sabado); }}
                  className="rounded-md border" />
              </div>
              {dia && (
                carregandoHoras ? <p className="text-sm text-muted-foreground">Buscando horários...</p> :
                horarios.length === 0 ? <p className="text-sm text-muted-foreground">Sem horários livres neste dia. Escolha outro.</p> :
                <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
                  {horarios.map((h: string) => (
                    <Button key={h} type="button" variant={hora === h ? "default" : "outline"} onClick={() => setHora(h)}>{h}</Button>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>2. Seus dados</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-4">
                <div><Label htmlFor="nome">Seu nome *</Label><Input id="nome" required value={nome} onChange={(e) => setNome(e.target.value)} className="mt-1" /></div>
                <div><Label htmlFor="wa">WhatsApp *</Label><Input id="wa" type="tel" required placeholder="(11) 99999-9999" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} className="mt-1" /></div>
                <div><Label htmlFor="placa">Placa *</Label><Input id="placa" required placeholder="ABC1D23" value={placa} onChange={(e) => setPlaca(e.target.value)} className="mt-1" /></div>
                <div><Label htmlFor="modelo">Modelo</Label><Input id="modelo" placeholder="Honda Civic" value={modelo} onChange={(e) => setModelo(e.target.value)} className="mt-1" /></div>
              </div>
              <div><Label htmlFor="serv">Serviço desejado *</Label><Textarea id="serv" required rows={3} placeholder="Ex.: revisão, troca de óleo, barulho no freio..." value={servico} onChange={(e) => setServico(e.target.value)} className="mt-1" /></div>
            </CardContent>
          </Card>

          <Button type="submit" size="lg" className="w-full" disabled={loading || !hora}>
            {loading ? "Reservando..." : hora ? `Confirmar ${hora}` : "Escolha um horário"}
          </Button>
        </form>
      </main>
    </div>
  );
}
