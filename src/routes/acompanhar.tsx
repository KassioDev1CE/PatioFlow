import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { rastrearOS } from "@/lib/tracking.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Wrench, Search, Car, Clock, CheckCircle2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { buildTimeline } from "@/lib/timeline";

export const Route = createFileRoute("/acompanhar")({
  head: () => ({
    meta: [
      { title: "Acompanhar serviço — PatioFlow" },
      { name: "description", content: "Consulte o status do seu veículo pela placa." },
      { property: "og:title", content: "Acompanhar serviço — PatioFlow" },
      { property: "og:description", content: "Consulte o status do seu veículo pela placa." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Acompanhar,
});

function Acompanhar() {
  const rastrear = useServerFn(rastrearOS);
  const [placa, setPlaca] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);

  async function buscar(e: React.FormEvent) {
    e.preventDefault();
    if (!placa.trim()) return;
    setLoading(true);
    try {
      const r = await rastrear({ data: { placa } });
      setResult(r);
      if (!r.encontrado) toast.error("Placa não encontrada");
    } catch (err: any) {
      toast.error(err.message ?? "Falha na consulta");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen text-foreground">
      <header className="border-b border-border/40 backdrop-blur-md sticky top-0 z-40 bg-background/60">
        <div className="mx-auto flex max-w-4xl items-center justify-between px-4 sm:px-6 py-4">
          <Link to="/" className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg text-primary-foreground shadow-lg"
                 style={{ background: "var(--gradient-primary)" }}>
              <Wrench className="h-5 w-5" />
            </div>
            <span className="text-lg font-semibold" style={{ fontFamily: "Sora, sans-serif" }}>PatioFlow</span>
          </Link>
          <Link to="/auth"><Button variant="ghost" size="sm">Sou da oficina</Button></Link>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 sm:px-6 py-10 sm:py-16">
        <div className="text-center mb-8">
          <p className="text-xs uppercase tracking-widest text-muted-foreground mb-2">Área do cliente</p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>
            Acompanhe seu veículo
          </h1>
          <p className="text-muted-foreground mt-2">Digite a placa para ver o status do serviço em tempo real.</p>
        </div>

        <form onSubmit={buscar} className="flex flex-col sm:flex-row gap-2 max-w-lg mx-auto">
          <Input
            placeholder="ABC1D23"
            value={placa}
            onChange={(e) => setPlaca(e.target.value.toUpperCase())}
            className="text-center text-lg tracking-widest font-mono uppercase h-12"
            maxLength={8}
          />
          <Button type="submit" disabled={loading} className="h-12 gap-2" style={{ background: "var(--gradient-primary)" }}>
            <Search className="h-4 w-4" /> {loading ? "Buscando..." : "Consultar"}
          </Button>
        </form>

        {result?.encontrado && (
          <div className="mt-8 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-xl">
                  <Car className="h-5 w-5 text-primary" />
                  {result.veiculo.placa} · {result.veiculo.modelo}
                </CardTitle>
                <p className="text-sm text-muted-foreground">Cliente: {result.veiculo.cliente ?? "—"}</p>
              </CardHeader>
            </Card>

            {result.ordens.length === 0 && (
              <p className="text-center text-muted-foreground">Nenhuma ordem de serviço para este veículo.</p>
            )}

            {result.ordens.map((o: any) => {
              const aprovados = o.itens.filter((i: any) => i.status_item === "Aprovado");
              const total = aprovados.reduce((s: number, i: any) => s + Number(i.valor), 0);
              const finalizado = o.status === "Finalizado";
              return (
                <Card key={o.id}>
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <CardTitle className="text-base">OS aberta em {new Date(o.created_at).toLocaleDateString("pt-BR")}</CardTitle>
                      <Badge className="gap-1">
                        {finalizado ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                        {o.status}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {o.sintomas && (
                      <div className="text-sm">
                        <span className="text-muted-foreground">Relato: </span>{o.sintomas}
                      </div>
                    )}
                    {o.itens.length > 0 ? (
                      <div className="space-y-2">
                        <div className="text-xs uppercase tracking-widest text-muted-foreground">Itens do orçamento</div>
                        {o.itens.map((i: any) => (
                          <div key={i.id} className="border-b border-border/40 pb-2 last:border-0 space-y-2">
                            <div className="flex items-center justify-between text-sm">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="truncate">{i.nome_item}</span>
                                <Badge variant={i.status_item === "Aprovado" ? "default" : i.status_item === "Recusado" ? "destructive" : "secondary"} className="text-[10px] shrink-0">
                                  {i.status_item}
                                </Badge>
                              </div>
                              <span className="font-medium shrink-0">R$ {Number(i.valor).toFixed(2)}</span>
                            </div>
                            {(i.foto_antiga_url || i.foto_nova_url) && (
                              <div className="grid grid-cols-2 gap-2">
                                {i.foto_antiga_url && (
                                  <figure><img src={i.foto_antiga_url} alt="Antes" className="w-full h-28 object-cover rounded" /><figcaption className="text-[10px] text-muted-foreground mt-1">Antes</figcaption></figure>
                                )}
                                {i.foto_nova_url && (
                                  <figure><img src={i.foto_nova_url} alt="Depois" className="w-full h-28 object-cover rounded" /><figcaption className="text-[10px] text-muted-foreground mt-1">Depois</figcaption></figure>
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                        <div className="flex justify-between pt-2 border-t border-border font-semibold">
                          <span>Total aprovado</span>
                          <span>R$ {total.toFixed(2)}</span>
                        </div>
                      </div>
                    ) : (
                      <p className="text-sm text-muted-foreground flex items-center gap-1">
                        <AlertTriangle className="h-3 w-3" /> Orçamento ainda não enviado.
                      </p>
                    )}

                    {o.fotos?.length > 0 && (
                      <div className="space-y-2 pt-2">
                        <div className="text-xs uppercase tracking-widest text-muted-foreground">Vistoria do veículo</div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {o.fotos.map((f: any, idx: number) => (
                            <figure key={idx}><img src={f.url} alt={f.lado} className="w-full h-24 object-cover rounded" /><figcaption className="text-[10px] text-muted-foreground mt-1">{f.lado}</figcaption></figure>
                          ))}
                        </div>
                      </div>
                    )}

                    <div className="pt-2">
                      <div className="text-xs uppercase tracking-widest text-muted-foreground mb-2">Linha do tempo</div>
                      <ol className="relative border-l border-border/60 ml-3 space-y-2">
                        {buildTimeline(o, o.itens, o.financeiro).map((ev, idx) => (
                          <li key={idx} className="ml-4">
                            <span className="absolute -left-1.5 mt-1.5 h-2.5 w-2.5 rounded-full bg-primary" />
                            <div className="text-[11px] text-muted-foreground">{new Date(ev.at).toLocaleString("pt-BR")}</div>
                            <div className="text-sm">{ev.label}{ev.detail ? ` — ${ev.detail}` : ""}</div>
                          </li>
                        ))}
                      </ol>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {result && !result.encontrado && (
          <p className="mt-8 text-center text-muted-foreground">
            Nenhum veículo encontrado com a placa <strong>{placa}</strong>.
          </p>
        )}
      </main>
    </div>
  );
}