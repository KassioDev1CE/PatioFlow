import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { VehiclePlate } from "@/components/VehiclePlate";
import { buscarProntuarioPorPlaca, normalizePlaca } from "@/lib/veiculos";
import {
  ArrowLeft,
  ArrowRightLeft,
  ArrowUpRight,
  Calendar,
  Car,
  Gauge,
  History,
  Plus,
  User,
  Wrench,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/prontuario/$placa")({
  head: () => ({
    meta: [
      { name: "description", content: "Prontuário completo do veículo vinculado à placa." },
      { property: "og:title", content: "Prontuário do Veículo — PatioFlow" },
      { property: "og:description", content: "Histórico de serviços, peças trocadas, quilometragem e donos anteriores." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Prontuário do Veículo — PatioFlow" },
    ],
  }),
  component: ProntuarioDetalhePage,
});

const brl = (n: number) =>
  new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(Number(n ?? 0));

function ProntuarioDetalhePage() {
  const { placa: rawPlaca } = Route.useParams();
  const placa = normalizePlaca(rawPlaca);

  const { data: pront, isLoading } = useQuery({
    queryKey: ["prontuario", placa],
    queryFn: () => buscarProntuarioPorPlaca(placa),
  });

  if (isLoading) {
    return <div className="p-6 max-w-5xl mx-auto text-sm text-muted-foreground">Carregando prontuário de {placa}...</div>;
  }

  if (!pront || !pront.veiculo) {
    return (
      <div className="p-6 max-w-3xl mx-auto space-y-4">
        <Button asChild variant="ghost" size="sm" className="-ml-2 text-muted-foreground">
          <Link to="/prontuario">
            <ArrowLeft className="h-4 w-4 mr-1.5" /> Voltar ao Prontuário
          </Link>
        </Button>
        <Card>
          <CardContent className="py-12 text-center space-y-4">
            <VehiclePlate placa={placa} size="md" className="mx-auto" />
            <div className="space-y-1">
              <h1 className="text-xl font-bold" style={{ fontFamily: "Sora, sans-serif" }}>
                Veículo ainda sem ficha nesta oficina
              </h1>
              <p className="text-sm text-muted-foreground">
                Nenhuma ordem de serviço foi registrada para a placa <strong>{placa}</strong> ainda.
              </p>
            </div>
            <Button asChild>
              <Link to="/os/nova" search={{ placa }}>
                <Plus className="h-4 w-4 mr-1.5" /> Abrir primeira OS para {placa}
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  const v = pront.veiculo;

  return (
    <div className="p-4 sm:p-8 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <Button asChild variant="ghost" size="sm" className="-ml-2 mb-1 text-muted-foreground hover:text-foreground">
            <Link to="/prontuario">
              <ArrowLeft className="h-4 w-4 mr-1.5" /> Todos os veículos
            </Link>
          </Button>
          <div className="flex flex-wrap items-center gap-3 mt-1">
            <VehiclePlate placa={pront.placa} size="md" />
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>
                {[v.marca, v.modelo].filter(Boolean).join(" ") || "Veículo"}
              </h1>
              <p className="text-sm text-muted-foreground">
                {[v.ano ? `Ano ${v.ano}` : "", v.cor ? `Cor ${v.cor}` : "", `Dono atual: ${v.cliente_nome}`]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>
          </div>
        </div>
        <Button asChild className="shrink-0">
          <Link to="/os/nova" search={{ placa: pront.placa }}>
            <Plus className="h-4 w-4 mr-1.5" /> Nova OS para esta placa
          </Link>
        </Button>
      </div>

      {/* KPIs do Veículo */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-px bg-border rounded-lg border border-border overflow-hidden shadow-[var(--shadow-card)]">
        <div className="bg-card px-4 py-3.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Passagens na oficina</span>
            <History className="h-3.5 w-3.5 text-primary" />
          </div>
          <div className="text-2xl font-bold mt-1 tabular-nums" style={{ fontFamily: "Sora, sans-serif" }}>
            {pront.total_passagens}
          </div>
        </div>
        <div className="bg-card px-4 py-3.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Última visita</span>
            <Calendar className="h-3.5 w-3.5 text-primary" />
          </div>
          <div className="text-xl font-bold mt-1 tabular-nums" style={{ fontFamily: "Sora, sans-serif" }}>
            {pront.ultima_passagem ? new Date(pront.ultima_passagem).toLocaleDateString("pt-BR") : "—"}
          </div>
        </div>
        <div className="bg-card px-4 py-3.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Maior quilometragem</span>
            <Gauge className="h-3.5 w-3.5 text-primary" />
          </div>
          <div className="text-xl font-bold mt-1 tabular-nums" style={{ fontFamily: "Sora, sans-serif" }}>
            {pront.maior_km != null ? `${pront.maior_km.toLocaleString("pt-BR")} km` : "—"}
          </div>
        </div>
        <div className="bg-card px-4 py-3.5">
          <div className="flex items-center justify-between text-xs text-muted-foreground">
            <span>Total aprovado (histórico)</span>
            <Wrench className="h-3.5 w-3.5 text-status-ok" />
          </div>
          <div className="text-xl font-bold mt-1 tabular-nums" style={{ fontFamily: "Sora, sans-serif" }}>
            {brl(pront.total_investido)}
          </div>
        </div>
      </div>

      {/* Proprietário atual & Histórico de transferências */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <ArrowRightLeft className="h-4 w-4 text-primary" /> Linha de proprietários
          </CardTitle>
          <CardDescription>
            O histórico permanece vinculado à placa {pront.placa}, mesmo após venda ou troca de proprietário.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-primary/25 bg-primary/5 px-3.5 py-2.5 text-sm">
            <div className="flex items-center gap-2">
              <User className="h-4 w-4 text-primary" />
              <span>
                Proprietário atual: <strong>{v.cliente_nome}</strong>
              </span>
              {v.cliente_whatsapp && <span className="text-xs text-muted-foreground">· {v.cliente_whatsapp}</span>}
            </div>
            <Button asChild size="sm" variant="outline" className="h-7 text-xs">
              <Link to="/clientes/$id" params={{ id: v.cliente_id }}>
                Ver cliente <ArrowUpRight className="h-3 w-3 ml-1" />
              </Link>
            </Button>
          </div>

          {pront.transferencias.length > 0 && (
            <div className="space-y-2 pt-1">
              {pront.transferencias.map((t) => (
                <div
                  key={t.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-background/40 px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant="outline" className="text-[10px]">
                      Transferência
                    </Badge>
                    <span>
                      <strong>{t.cliente_anterior_nome || "Proprietário anterior"}</strong> →{" "}
                      <strong>{t.cliente_novo_nome}</strong>
                    </span>
                    {t.quilometragem_transferencia != null && (
                      <span className="text-muted-foreground">
                        · {t.quilometragem_transferencia.toLocaleString("pt-BR")} km
                      </span>
                    )}
                  </div>
                  <span className="text-muted-foreground tabular-nums">
                    {new Date(t.created_at).toLocaleDateString("pt-BR")}
                  </span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Linha do tempo completa de Ordens de Serviço */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Car className="h-4 w-4 text-primary" /> Histórico completo de passagens ({pront.total_passagens})
          </CardTitle>
          <CardDescription>Serviços realizados, peças trocadas, fotos de evidência e quilometragem em cada visita.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {pront.ordens.length === 0 ? (
            <p className="text-sm text-muted-foreground py-6 text-center">Nenhuma OS registrada para esta placa.</p>
          ) : (
            <div className="relative space-y-4 before:absolute before:left-[15px] before:top-2 before:bottom-2 before:w-px before:bg-border">
              {pront.ordens.map((o) => (
                <div key={o.id} className="relative pl-10">
                  <span className="absolute left-[10px] top-4 h-2.5 w-2.5 rounded-full bg-primary ring-4 ring-background" />
                  <div className="rounded-lg border border-border bg-background/50 p-4 space-y-3">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-bold text-sm tabular-nums" style={{ fontFamily: "Sora, sans-serif" }}>
                            {new Date(o.created_at).toLocaleDateString("pt-BR")}
                          </span>
                          <Badge variant={o.status === "Finalizado" ? "default" : "secondary"} className="text-[11px]">
                            {o.status}
                          </Badge>
                          {o.quilometragem_os != null && (
                            <Badge variant="outline" className="text-[11px] tabular-nums">
                              {o.quilometragem_os.toLocaleString("pt-BR")} km
                            </Badge>
                          )}
                          <span className="text-xs text-muted-foreground">
                            OS #{String(o.id).slice(0, 8).toUpperCase()}
                          </span>
                        </div>
                        <div className="text-xs text-muted-foreground">
                          Dono na época: <strong className="text-foreground">{o.cliente_nome_na_epoca}</strong>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="font-bold text-sm text-primary tabular-nums">{brl(o.total_aprovado)}</span>
                        <Button asChild size="sm" variant="outline" className="h-7 text-xs">
                          <Link to="/os/$id" params={{ id: o.id }}>
                            Ver OS <ArrowUpRight className="h-3 w-3 ml-1" />
                          </Link>
                        </Button>
                      </div>
                    </div>

                    {(o.sintomas || o.avarias_texto) && (
                      <div className="text-xs text-muted-foreground space-y-1 bg-muted/30 rounded-md px-3 py-2">
                        {o.sintomas && (
                          <p>
                            <strong className="text-foreground">Relato:</strong> {o.sintomas}
                          </p>
                        )}
                        {o.avarias_texto && (
                          <p>
                            <strong className="text-foreground">Vistoria / Avarias:</strong> {o.avarias_texto}
                          </p>
                        )}
                      </div>
                    )}

                    {o.itens.length > 0 && (
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                          Serviços & Peças ({o.itens.length})
                        </div>
                        <div className="grid gap-1.5 sm:grid-cols-2">
                          {o.itens.map((it) => (
                            <div
                              key={it.id}
                              className="flex items-center justify-between gap-2 rounded-md border border-border/70 bg-card px-2.5 py-1.5 text-xs"
                            >
                              <div className="min-w-0">
                                <div className="font-medium truncate">
                                  {it.quantidade > 1 ? `${it.quantidade}x ` : ""}
                                  {it.nome_item}
                                </div>
                                <div className="text-[10px] text-muted-foreground">{it.status_item}</div>
                              </div>
                              <span className="font-semibold tabular-nums shrink-0">{brl(it.valor)}</span>
                            </div>
                          ))}
                        </div>

                        {/* Miniaturas antes/depois das peças trocadas */}
                        {o.itens.some((i) => i.foto_antiga_url || i.foto_nova_url) && (
                          <div className="flex flex-wrap gap-2 pt-1">
                            {o.itens
                              .filter((i) => i.foto_antiga_url || i.foto_nova_url)
                              .map((i) => (
                                <div
                                  key={`ev-${i.id}`}
                                  className="flex items-center gap-1.5 rounded-md border border-border bg-muted/20 p-1.5 text-[10px]"
                                >
                                  {i.foto_antiga_url && (
                                    <img
                                      src={i.foto_antiga_url}
                                      alt={`Antes - ${i.nome_item}`}
                                      className="h-10 w-10 rounded object-cover"
                                    />
                                  )}
                                  {i.foto_nova_url && (
                                    <img
                                      src={i.foto_nova_url}
                                      alt={`Depois - ${i.nome_item}`}
                                      className="h-10 w-10 rounded object-cover"
                                    />
                                  )}
                                  <span className="max-w-28 truncate text-muted-foreground">{i.nome_item}</span>
                                </div>
                              ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
