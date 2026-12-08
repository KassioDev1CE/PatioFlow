import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getOficinaId } from "@/lib/patio";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { VehiclePlate } from "@/components/VehiclePlate";
import { toast } from "sonner";
import { RequireRole } from "@/components/RequireRole";
import { ArrowLeft, Car, Clock, Plus, Search, User, Wrench } from "lucide-react";

export const Route = createFileRoute("/_authenticated/os/nova")({
  head: () => ({
    meta: [
      { name: "description", content: "Abertura de ordem de serviço para clientes e veículos." },
      { property: "og:title", content: "Nova OS — PatioFlow" },
      { property: "og:description", content: "Abertura de ordem de serviço para clientes e veículos." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Nova OS — PatioFlow" },
    ],
  }),
  component: () => (
    <RequireRole allow={["owner", "atendente"]}>
      <NovaOS />
    </RequireRole>
  ),
});

const SLA_PRESETS = [
  { label: "1h · Rápida", value: "60" },
  { label: "2h · Padrão", value: "120" },
  { label: "4h · Complexa", value: "240" },
  { label: "8h · Dia todo", value: "480" },
];

const onlyDigits = (v: string) => v.replace(/\D/g, "");

function NovaOS() {
  const navigate = useNavigate();
  const qc = useQueryClient();

  const [clientePickerOpen, setClientePickerOpen] = useState(false);
  const [selectedClienteId, setSelectedClienteId] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [placa, setPlaca] = useState("");
  const [modelo, setModelo] = useState("");
  const [ano, setAno] = useState<string>("");
  const [km, setKm] = useState<string>("");
  const [sintomas, setSintomas] = useState("");
  const [limite, setLimite] = useState("120");
  const [saving, setSaving] = useState(false);

  const { data: clientes = [] } = useQuery({
    queryKey: ["clientes"],
    queryFn: async () => (await supabase.from("clientes").select("id, nome, whatsapp").order("nome")).data ?? [],
  });

  const { data: veiculosCliente = [] } = useQuery({
    queryKey: ["veiculos-cliente-nova-os", selectedClienteId],
    enabled: !!selectedClienteId,
    queryFn: async () =>
      (await supabase
        .from("veiculos")
        .select("id, placa, modelo, ano, quilometragem")
        .eq("cliente_id", selectedClienteId!)
        .order("created_at", { ascending: false })).data ?? [],
  });

  const matchedCliente = useMemo(() => {
    if (selectedClienteId) return (clientes as any[]).find((c) => c.id === selectedClienteId);
    const digits = onlyDigits(whatsapp);
    if (!digits) return null;
    return (clientes as any[]).find((c) => onlyDigits(c.whatsapp ?? "") === digits) ?? null;
  }, [clientes, selectedClienteId, whatsapp]);

  function selecionarCliente(c: any) {
    setSelectedClienteId(c.id);
    setNome(c.nome ?? "");
    setWhatsapp(c.whatsapp ?? "");
    setClientePickerOpen(false);
  }

  function limparCliente() {
    setSelectedClienteId(null);
    setNome("");
    setWhatsapp("");
  }

  function preencherVeiculo(v: any) {
    setPlaca((v.placa ?? "").toUpperCase());
    setModelo(v.modelo ?? "");
    setAno(v.ano ? String(v.ano) : "");
    setKm(v.quilometragem ? String(v.quilometragem) : "");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const placaNorm = placa.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!placaNorm || placaNorm.length < 7) {
      return toast.error("Informe uma placa válida");
    }
    setSaving(true);
    try {
      const oficina_id = await getOficinaId();
      let cliente_id = matchedCliente?.id;
      if (!cliente_id) {
        const { data, error } = await supabase
          .from("clientes")
          .insert({ oficina_id, nome: nome.trim(), whatsapp: whatsapp.trim() })
          .select("id")
          .single();
        if (error) throw error;
        cliente_id = data.id;
      }
      const { data: veic, error: veicErr } = await supabase
        .from("veiculos")
        .upsert(
          {
            oficina_id,
            cliente_id,
            placa: placaNorm,
            modelo: modelo.trim(),
            ano: ano ? +ano : null,
            quilometragem: km ? +km : null,
          },
          { onConflict: "oficina_id,placa" },
        )
        .select("id")
        .single();
      if (veicErr) throw veicErr;

      const { data: os, error: osErr } = await supabase
        .from("ordens_servico")
        .insert({
          oficina_id,
          veiculo_id: veic.id,
          sintomas: sintomas.trim() || null,
          tempo_limite_minutos: Math.max(15, +limite || 120),
        })
        .select("id")
        .single();
      if (osErr) throw osErr;

      toast.success(`OS aberta para ${placaNorm}`);
      qc.invalidateQueries({ queryKey: ["os-list"] });
      qc.invalidateQueries({ queryKey: ["clientes"] });
      navigate({ to: "/os/$id", params: { id: os.id } });
    } catch (err: any) {
      toast.error(err.message ?? "Erro ao abrir OS");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="p-4 sm:p-8 max-w-5xl mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Button asChild variant="ghost" size="sm" className="-ml-2 mb-1 text-muted-foreground hover:text-foreground">
            <Link to="/dashboard">
              <ArrowLeft className="h-4 w-4 mr-1.5" /> Voltar ao Pátio
            </Link>
          </Button>
          <p className="text-xs uppercase tracking-widest text-muted-foreground/80">Entrada no pátio</p>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>
            Nova Ordem de Serviço
          </h1>
        </div>
        {placa.trim() && <VehiclePlate placa={placa} size="md" />}
      </div>

      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-[1.15fr_0.85fr] items-start">
        <div className="space-y-6">
          {/* Card Cliente */}
          <Card>
            <CardHeader className="pb-4 flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base flex items-center gap-2">
                <User className="h-4 w-4 text-primary" /> Dados do cliente
              </CardTitle>
              <Popover open={clientePickerOpen} onOpenChange={setClientePickerOpen}>
                <PopoverTrigger asChild>
                  <Button type="button" size="sm" variant="outline" className="h-8 text-xs gap-1.5">
                    <Search className="h-3.5 w-3.5" />
                    {matchedCliente ? "Trocar cliente" : "Buscar cadastrado"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="p-0 w-[min(90vw,22rem)]" align="end">
                  <Command>
                    <CommandInput placeholder="Buscar por nome ou WhatsApp..." />
                    <CommandList>
                      <CommandEmpty>Nenhum cliente encontrado.</CommandEmpty>
                      <CommandGroup>
                        {selectedClienteId && (
                          <CommandItem value="__novo__" onSelect={() => { limparCliente(); setClientePickerOpen(false); }}>
                            <span className="text-primary font-medium">+ Cadastrar novo cliente</span>
                          </CommandItem>
                        )}
                        {(clientes as any[]).map((c) => (
                          <CommandItem
                            key={c.id}
                            value={`${c.nome} ${c.whatsapp}`}
                            onSelect={() => selecionarCliente(c)}
                          >
                            <div className="flex flex-col min-w-0">
                              <span className="font-medium truncate">{c.nome}</span>
                              <span className="text-xs text-muted-foreground">{c.whatsapp}</span>
                            </div>
                          </CommandItem>
                        ))}
                      </CommandGroup>
                    </CommandList>
                  </Command>
                </PopoverContent>
              </Popover>
            </CardHeader>
            <CardContent className="space-y-4">
              {matchedCliente && (
                <div className="flex items-center justify-between gap-2 rounded-md border border-primary/25 bg-primary/5 px-3 py-2 text-xs">
                  <span>
                    Cliente selecionado: <strong className="text-foreground">{matchedCliente.nome}</strong>
                  </span>
                  <button type="button" onClick={limparCliente} className="text-primary hover:underline font-medium">
                    Limpar
                  </button>
                </div>
              )}
              <div className="grid sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="os-cliente-nome">Nome completo *</Label>
                  <Input
                    id="os-cliente-nome"
                    required
                    value={nome}
                    onChange={(e) => {
                      setSelectedClienteId(null);
                      setNome(e.target.value);
                    }}
                    placeholder="Ex: João Silva"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="os-cliente-whats">WhatsApp *</Label>
                  <Input
                    id="os-cliente-whats"
                    required
                    value={whatsapp}
                    onChange={(e) => {
                      setSelectedClienteId(null);
                      setWhatsapp(e.target.value);
                    }}
                    placeholder="(11) 99999-9999"
                  />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Card Veículo */}
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-base flex items-center gap-2">
                <Car className="h-4 w-4 text-primary" /> Dados do veículo
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {veiculosCliente.length > 0 && (
                <div className="space-y-1.5">
                  <Label className="text-xs text-muted-foreground">Veículos deste cliente (clique para preencher)</Label>
                  <div className="flex flex-wrap gap-2">
                    {(veiculosCliente as any[]).map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => preencherVeiculo(v)}
                        className="inline-flex items-center gap-2 rounded-md border border-border bg-surface-subtle px-2.5 py-1.5 text-xs hover:border-primary/50 transition-colors cursor-pointer"
                      >
                        <VehiclePlate placa={v.placa} />
                        <span className="text-muted-foreground">{v.modelo}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="grid sm:grid-cols-[1fr_1.4fr] gap-3 items-end">
                <div className="space-y-1.5">
                  <Label htmlFor="os-placa">Placa *</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="os-placa"
                      required
                      maxLength={8}
                      value={placa}
                      onChange={(e) => setPlaca(e.target.value.toUpperCase())}
                      placeholder="ABC1D23"
                      className="font-mono uppercase tracking-wider"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="os-modelo">Modelo / Versão *</Label>
                  <Input
                    id="os-modelo"
                    required
                    value={modelo}
                    onChange={(e) => setModelo(e.target.value)}
                    placeholder="Ex: Tracker Premier 1.2 Turbo"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="os-ano">Ano</Label>
                  <Input
                    id="os-ano"
                    type="number"
                    min="1950"
                    max="2030"
                    value={ano}
                    onChange={(e) => setAno(e.target.value)}
                    placeholder="2022"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="os-km">Quilometragem</Label>
                  <Input
                    id="os-km"
                    type="number"
                    min="0"
                    value={km}
                    onChange={(e) => setKm(e.target.value)}
                    placeholder="45000"
                  />
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Coluna direita: Sintomas + SLA + Resumo */}
        <div className="space-y-6">
          <Card>
            <CardHeader className="pb-4">
              <CardTitle className="text-base flex items-center gap-2">
                <Wrench className="h-4 w-4 text-primary" /> Escopo & Prazo SLA
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label htmlFor="os-sintomas">Sintomas relatados pelo cliente</Label>
                <Textarea
                  id="os-sintomas"
                  value={sintomas}
                  onChange={(e) => setSintomas(e.target.value)}
                  rows={4}
                  placeholder="Ex: Barulho na suspensão dianteira ao passar em lombadas, revisão dos 50 mil km..."
                />
              </div>

              <div className="space-y-2">
                <Label className="flex items-center gap-1.5">
                  <Clock className="h-3.5 w-3.5 text-primary" /> Tempo limite na etapa (SLA)
                </Label>
                <div className="grid grid-cols-2 gap-2">
                  {SLA_PRESETS.map((p) => {
                    const active = limite === p.value;
                    return (
                      <Button
                        key={p.value}
                        type="button"
                        size="sm"
                        variant={active ? "default" : "outline"}
                        className="justify-start text-xs h-8"
                        onClick={() => setLimite(p.value)}
                      >
                        {p.label}
                      </Button>
                    );
                  })}
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <Input
                    type="number"
                    min="15"
                    step="15"
                    value={limite}
                    onChange={(e) => setLimite(e.target.value)}
                    className="w-28 font-mono tabular-nums"
                  />
                  <span className="text-xs text-muted-foreground">minutos até o semáforo ficar vermelho</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card className="bg-surface-subtle">
            <CardContent className="p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Resumo da entrada</span>
                <Badge variant="outline">Etapa inicial: Entrada</Badge>
              </div>
              <div className="flex items-center gap-3">
                <VehiclePlate placa={placa || "ABC1D23"} size="md" />
                <div className="min-w-0">
                  <div className="font-semibold text-sm truncate">{modelo || "Modelo do veículo"}</div>
                  <div className="text-xs text-muted-foreground truncate">
                    {nome || "Nome do cliente"} · SLA {limite || "120"} min
                  </div>
                </div>
              </div>
              <Button type="submit" disabled={saving} className="w-full h-11 font-semibold">
                <Plus className="h-4 w-4 mr-1.5" />
                {saving ? "Abrindo OS..." : "Abrir Ordem de Serviço"}
              </Button>
            </CardContent>
          </Card>
        </div>
      </form>
    </div>
  );
}
