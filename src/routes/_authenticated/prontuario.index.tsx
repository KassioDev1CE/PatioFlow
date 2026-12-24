import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { VehiclePlate } from "@/components/VehiclePlate";
import { listarVeiculosComResumo, normalizePlaca } from "@/lib/veiculos";
import { ArrowUpRight, Car, History, Plus, Search } from "lucide-react";

export const Route = createFileRoute("/_authenticated/prontuario/")({
  head: () => ({
    meta: [
      { name: "description", content: "Prontuário completo de veículos por placa na oficina." },
      { property: "og:title", content: "Prontuário de Veículos — PatioFlow" },
      { property: "og:description", content: "Consulte o histórico de serviços, peças trocadas e proprietários por placa." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Prontuário — PatioFlow" },
    ],
  }),
  component: ProntuarioIndexPage,
});

function ProntuarioIndexPage() {
  const navigate = useNavigate();
  const [busca, setBusca] = useState("");

  const { data: veiculos = [], isLoading } = useQuery({
    queryKey: ["prontuario-veiculos-list"],
    queryFn: listarVeiculosComResumo,
  });

  const filtrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    const qPlaca = normalizePlaca(busca);
    if (!q) return veiculos;
    return veiculos.filter(
      (v) =>
        (qPlaca && v.placa.includes(qPlaca)) ||
        v.modelo.toLowerCase().includes(q) ||
        v.marca.toLowerCase().includes(q) ||
        v.cliente_nome.toLowerCase().includes(q),
    );
  }, [veiculos, busca]);

  function handleBuscarSubmit(e: React.FormEvent) {
    e.preventDefault();
    const p = normalizePlaca(busca);
    if (p.length >= 7) {
      navigate({ to: "/prontuario/$placa", params: { placa: p } });
    }
  }

  return (
    <div className="p-4 sm:p-8 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-widest text-muted-foreground/80 mb-1">
            Histórico vinculado à placa
          </p>
          <h1 className="text-3xl font-bold tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>
            Prontuário de Veículos
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            Quem tem ficha é o carro: mesmo que o veículo seja vendido para outro dono, todo o histórico segue com a
            placa.
          </p>
        </div>
        <Button asChild>
          <Link to="/os/nova">
            <Plus className="h-4 w-4 mr-1.5" /> Nova OS
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base flex items-center gap-2">
              <History className="h-4 w-4 text-primary" /> Buscar prontuário por placa
            </CardTitle>
            <CardDescription>
              Digite a placa (antiga ou Mercosul), marca, modelo ou nome do proprietário atual.
            </CardDescription>
          </div>
          <form onSubmit={handleBuscarSubmit} className="flex items-center gap-2 w-full sm:w-auto">
            <div className="relative flex-1 sm:w-72">
              <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={busca}
                onChange={(e) => setBusca(e.target.value)}
                placeholder="Ex: ABC1D23, Corolla, João..."
                className="pl-9"
              />
            </div>
            {normalizePlaca(busca).length >= 7 && (
              <Button type="submit" size="sm">
                Abrir
              </Button>
            )}
          </form>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {isLoading ? (
            <p className="text-sm text-muted-foreground py-6 text-center">Carregando veículos...</p>
          ) : filtrados.length === 0 ? (
            <div className="py-10 text-center space-y-2 text-muted-foreground">
              <Car className="h-10 w-10 mx-auto opacity-30" />
              <p className="text-sm">Nenhum veículo encontrado para essa busca.</p>
            </div>
          ) : (
            filtrados.map((v) => (
              <Link
                key={v.placa}
                to="/prontuario/$placa"
                params={{ placa: v.placa }}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 border border-border rounded-lg bg-background/40 hover:border-primary/40 hover:bg-hover-surface transition-colors"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <VehiclePlate placa={v.placa} />
                  <div className="min-w-0">
                    <div className="font-semibold text-sm truncate">
                      {[v.marca, v.modelo].filter(Boolean).join(" ") || "Veículo sem modelo"}
                      {v.ano ? ` (${v.ano})` : ""}
                      {v.cor ? ` · ${v.cor}` : ""}
                    </div>
                    <div className="text-xs text-muted-foreground truncate mt-0.5">
                      Dono atual: <strong className="text-foreground">{v.cliente_nome}</strong>
                      {v.quilometragem != null ? ` · ${v.quilometragem.toLocaleString("pt-BR")} km` : ""}
                      {v.ultima_passagem
                        ? ` · Última visita: ${new Date(v.ultima_passagem).toLocaleDateString("pt-BR")}`
                        : ""}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge variant="secondary" className="tabular-nums">
                    {v.passagens} passagem{v.passagens === 1 ? "" : "ns"}
                  </Badge>
                  <span className="inline-flex items-center text-xs font-medium text-primary">
                    Abrir ficha <ArrowUpRight className="h-3.5 w-3.5 ml-0.5" />
                  </span>
                </div>
              </Link>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
