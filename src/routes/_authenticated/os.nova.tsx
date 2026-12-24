import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { getOficinaId } from "@/lib/patio";
import {
  buscarProntuarioPorPlaca,
  insertOsComSnapshot,
  isValidPlaca,
  normalizePlaca,
  registrarTransferenciaProprietario,
  upsertVeiculoComMeta,
  type VeiculoProntuario,
} from "@/lib/veiculos";
import { consultarPlacaVeiculo, verificarApiPlaca } from "@/lib/placa.functions";
import {
  CORES_VEICULO,
  extractAnoNumberFromFipe,
  listarAnosFipe,
  listarMarcasFipe,
  listarModelosFipe,
  type FipeTipo,
} from "@/lib/fipe";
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
import {
  ArrowLeft,
  ArrowRightLeft,
  Car,
  CheckCircle2,
  Clock,
  ExternalLink,
  History,
  Loader2,
  Plus,
  Search,
  Sparkles,
  User,
  Wrench,
} from "lucide-react";

export const Route = createFileRoute("/_authenticated/os/nova")({
  validateSearch: (search: Record<string, unknown>) => ({
    ...(typeof search["placa"] === "string" ? { placa: search["placa"] } : {}),
  }),
  head: () => ({
    meta: [
      { name: "description", content: "Abertura de ordem de serviço com consulta automática de placa e prontuário do veículo." },
      { property: "og:title", content: "Nova OS — PatioFlow" },
      { property: "og:description", content: "Abertura de ordem de serviço com consulta automática de placa e prontuário do veículo." },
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
  const { placa: queryPlaca } = Route.useSearch();
  const consultarPlaca = useServerFn(consultarPlacaVeiculo);
  const checarApiPlaca = useServerFn(verificarApiPlaca);

  const { data: apiPlacaStatus } = useQuery({
    queryKey: ["placa-api-status"],
    queryFn: () => checarApiPlaca(),
    staleTime: 60_000,
    retry: false,
  });

  const [clientePickerOpen, setClientePickerOpen] = useState(false);
  const [selectedClienteId, setSelectedClienteId] = useState<string | null>(null);
  const [nome, setNome] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [placa, setPlaca] = useState(queryPlaca ? normalizePlaca(queryPlaca) : "");
  const [marca, setMarca] = useState("");
  const [modelo, setModelo] = useState("");
  const [ano, setAno] = useState<string>("");
  const [cor, setCor] = useState("");
  const [km, setKm] = useState<string>("");
  const [sintomas, setSintomas] = useState("");
  const [limite, setLimite] = useState("120");
  const [saving, setSaving] = useState(false);

  // Estado da consulta automática de placa e prontuário
  const [buscandoPlaca, setBuscandoPlaca] = useState(false);
  const [origemDadosPlaca, setOrigemDadosPlaca] = useState<"oficina" | "api" | "manual" | null>(null);
  const [msgPlaca, setMsgPlaca] = useState<string | null>(null);
  const [prontuarioEncontrado, setProntuarioEncontrado] = useState<VeiculoProntuario | null>(null);
  const [modoTransferencia, setModoTransferencia] = useState(false);
  const lastLookedUpRef = useRef<string>("");

  // Estado do Catálogo FIPE gratuito (R$ 0,00 — sem necessidade de chave!)
  const [fipeOpen, setFipeOpen] = useState(false);
  const [fipeTipo, setFipeTipo] = useState<FipeTipo>("carros");
  const [fipeMarcaCod, setFipeMarcaCod] = useState("");
  const [fipeModeloCod, setFipeModeloCod] = useState("");
  const [marcaPickerOpen, setMarcaPickerOpen] = useState(false);
  const [modeloPickerOpen, setModeloPickerOpen] = useState(false);

  const { data: fipeMarcas = [], isLoading: loadingMarcas } = useQuery({
    queryKey: ["fipe-marcas", fipeTipo],
    queryFn: () => listarMarcasFipe(fipeTipo),
    enabled: fipeOpen,
    staleTime: 1000 * 60 * 60,
  });

  const { data: fipeModelos = [], isLoading: loadingModelos } = useQuery({
    queryKey: ["fipe-modelos", fipeTipo, fipeMarcaCod],
    queryFn: () => listarModelosFipe(fipeTipo, fipeMarcaCod),
    enabled: fipeOpen && Boolean(fipeMarcaCod),
    staleTime: 1000 * 60 * 60,
  });

  const { data: fipeAnos = [] } = useQuery({
    queryKey: ["fipe-anos", fipeTipo, fipeMarcaCod, fipeModeloCod],
    queryFn: () => listarAnosFipe(fipeTipo, fipeMarcaCod, fipeModeloCod),
    enabled: fipeOpen && Boolean(fipeMarcaCod) && Boolean(fipeModeloCod),
    staleTime: 1000 * 60 * 60,
  });

  const { data: clientes = [] } = useQuery({
    queryKey: ["clientes"],
    queryFn: async () => (await supabase.from("clientes").select("id, nome, whatsapp").order("nome")).data ?? [],
  });

  const { data: veiculosCliente = [] } = useQuery({
    queryKey: ["veiculos-cliente-nova-os", selectedClienteId],
    enabled: !!selectedClienteId,
    queryFn: async () =>
      (
        await supabase
          .from("veiculos")
          .select("id, placa, modelo, ano, quilometragem")
          .eq("cliente_id", selectedClienteId!)
          .order("created_at", { ascending: false })
      ).data ?? [],
  });

  const matchedCliente = useMemo(() => {
    if (selectedClienteId) return (clientes as any[]).find((c) => c.id === selectedClienteId);
    const digits = onlyDigits(whatsapp);
    if (!digits) return null;
    return (clientes as any[]).find((c) => onlyDigits(c.whatsapp ?? "") === digits) ?? null;
  }, [clientes, selectedClienteId, whatsapp]);

  const placaNorm = normalizePlaca(placa);
  const placaValida = isValidPlaca(placaNorm);

  // Detecta se o veículo já pertence a outro cliente (venda/transferência)
  const donoAtualVeiculo = prontuarioEncontrado?.veiculo;
  const trocandoDeDono = useMemo(() => {
    if (!donoAtualVeiculo) return false;
    if (matchedCliente && matchedCliente.id !== donoAtualVeiculo.cliente_id) return true;
    if (!matchedCliente && nome.trim() && modoTransferencia) return true;
    return false;
  }, [donoAtualVeiculo, matchedCliente, nome, modoTransferencia]);

  // Busca automática ao digitar uma placa válida (7 caracteres)
  useEffect(() => {
    if (!placaValida) {
      if (placaNorm.length < 7) {
        lastLookedUpRef.current = "";
        setProntuarioEncontrado(null);
        setOrigemDadosPlaca(null);
        setMsgPlaca(null);
        setModoTransferencia(false);
      }
      return;
    }

    if (lastLookedUpRef.current === placaNorm) return;

    const timer = setTimeout(async () => {
      lastLookedUpRef.current = placaNorm;
      setBuscandoPlaca(true);
      setMsgPlaca(null);
      try {
        // 1) Primeiro procura no prontuário da própria oficina (por placa!)
        const pront = await buscarProntuarioPorPlaca(placaNorm);
        if (pront.veiculo) {
          setProntuarioEncontrado(pront);
          setOrigemDadosPlaca("oficina");
          setMarca(pront.veiculo.marca || "");
          setModelo(pront.veiculo.modelo || "");
          setAno(pront.veiculo.ano ? String(pront.veiculo.ano) : "");
          setCor(pront.veiculo.cor || "");
          if (pront.maior_km != null && !km) setKm(String(pront.maior_km));

          // Se nenhum cliente foi escolhido ainda, preenche o dono atual do carro
          if (!selectedClienteId && !nome.trim() && !whatsapp.trim() && !modoTransferencia) {
            setSelectedClienteId(pront.veiculo.cliente_id);
            setNome(pront.veiculo.cliente_nome);
            setWhatsapp(pront.veiculo.cliente_whatsapp);
          }

          // Se marca/cor ainda faltarem no cadastro local, tenta complementar via API externa
          if (!pront.veiculo.marca || !pront.veiculo.cor) {
            const apiRes = await consultarPlaca({ data: { placa: placaNorm } }).catch(() => null);
            if (apiRes?.found) {
              if (!pront.veiculo.marca && apiRes.marca) setMarca(apiRes.marca);
              if (!pront.veiculo.cor && apiRes.cor) setCor(apiRes.cor);
              if (!pront.veiculo.ano && apiRes.ano) setAno(String(apiRes.ano));
              if (!pront.veiculo.modelo && apiRes.modelo) setModelo(apiRes.modelo);
            }
          }

          toast.success(
            `Veículo ${placaNorm} encontrado no prontuário (${pront.total_passagens} passagem${pront.total_passagens === 1 ? "" : "ns"}).`,
          );
          return;
        }

        // 2) Não está na oficina ainda — consulta base externa (servidor)
        setProntuarioEncontrado(null);
        const apiRes = await consultarPlaca({ data: { placa: placaNorm } });
        if (apiRes.found) {
          setOrigemDadosPlaca("api");
          if (apiRes.marca) setMarca(apiRes.marca);
          if (apiRes.modelo) setModelo(apiRes.modelo);
          if (apiRes.ano) setAno(String(apiRes.ano));
          if (apiRes.cor) setCor(apiRes.cor);
          setMsgPlaca(
            [apiRes.marca, apiRes.modelo, apiRes.ano, apiRes.cor].filter(Boolean).join(" · ") ||
              "Dados preenchidos automaticamente pela placa.",
          );
          toast.success(`Dados de ${placaNorm} preenchidos automaticamente!`);
        } else {
          setOrigemDadosPlaca("manual");
          setMsgPlaca(apiRes.message ?? "Placa ainda não cadastrada. Preencha uma vez para salvar no prontuário.");
        }
      } catch {
        setOrigemDadosPlaca("manual");
        setMsgPlaca("Não foi possível consultar automaticamente agora. Preencha os dados manualmente.");
      } finally {
        setBuscandoPlaca(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [placaNorm, placaValida]);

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

  function iniciarTransferenciaDono() {
    setModoTransferencia(true);
    setSelectedClienteId(null);
    setNome("");
    setWhatsapp("");
    toast.info("Informe o novo proprietário. Todo o histórico da placa será mantido!");
  }

  function preencherVeiculo(v: any) {
    lastLookedUpRef.current = "";
    setPlaca((v.placa ?? "").toUpperCase());
    setModelo(v.modelo ?? "");
    setAno(v.ano ? String(v.ano) : "");
    setKm(v.quilometragem ? String(v.quilometragem) : "");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!placaNorm || placaNorm.length < 7) {
      return toast.error("Informe uma placa válida");
    }
    if (!nome.trim() || !whatsapp.trim()) {
      return toast.error("Informe o nome e o WhatsApp do cliente atual.");
    }
    setSaving(true);
    try {
      const oficina_id = await getOficinaId();
      let cliente_id = matchedCliente?.id;
      const cliente_nome = matchedCliente?.nome ?? nome.trim();

      if (!cliente_id) {
        const { data, error } = await supabase
          .from("clientes")
          .insert({ oficina_id, nome: nome.trim(), whatsapp: whatsapp.trim() })
          .select("id")
          .single();
        if (error) throw error;
        cliente_id = data.id;
      }

      const kmNum = km ? Number(km) : null;
      const veic = await upsertVeiculoComMeta({
        oficinaId: oficina_id,
        clienteId: cliente_id,
        placa: placaNorm,
        marca: marca.trim(),
        modelo: modelo.trim(),
        ano: ano ? Number(ano) : null,
        cor: cor.trim(),
        km: kmNum,
      });

      // Se o carro pertencia a outro dono, registra a transferência SEM perder nenhuma OS anterior!
      if (donoAtualVeiculo && donoAtualVeiculo.cliente_id !== cliente_id) {
        await registrarTransferenciaProprietario({
          oficinaId: oficina_id,
          veiculoId: veic.id,
          placa: placaNorm,
          clienteAnteriorId: donoAtualVeiculo.cliente_id,
          clienteAnteriorNome: donoAtualVeiculo.cliente_nome,
          clienteNovoId: cliente_id,
          clienteNovoNome: cliente_nome,
          km: kmNum,
        });
        toast.success(`Veículo transferido para ${cliente_nome} com histórico preservado!`);
      }

      const os = await insertOsComSnapshot({
        oficinaId: oficina_id,
        veiculoId: veic.id,
        sintomas: sintomas.trim() || null,
        tempoLimiteMinutos: Math.max(15, Number(limite) || 120),
        km: kmNum,
        clienteId: cliente_id,
        clienteNome: cliente_nome,
      });

      toast.success(`OS aberta para ${placaNorm}`);
      qc.invalidateQueries({ queryKey: ["os-list"] });
      qc.invalidateQueries({ queryKey: ["clientes"] });
      qc.invalidateQueries({ queryKey: ["prontuario", placaNorm] });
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
          {/* Card Veículo PRIMEIRO: digitar a placa já busca dados + dono + prontuário */}
          <Card>
            <CardHeader className="pb-4 flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base flex items-center gap-2">
                <Car className="h-4 w-4 text-primary" /> Dados do veículo
              </CardTitle>
              {buscandoPlaca ? (
                <span className="inline-flex items-center gap-1.5 text-xs text-primary">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" /> Consultando placa...
                </span>
              ) : origemDadosPlaca === "oficina" ? (
                <Badge className="bg-status-ok text-white hover:bg-status-ok/90 gap-1">
                  <CheckCircle2 className="h-3 w-3" /> No prontuário
                </Badge>
              ) : origemDadosPlaca === "api" ? (
                <Badge variant="secondary" className="gap-1">
                  <Sparkles className="h-3 w-3" /> Auto-preenchido
                </Badge>
              ) : null}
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

              <div className="grid sm:grid-cols-[1fr_1fr] gap-3 items-end">
                <div className="space-y-1.5">
                  <Label htmlFor="os-placa">Placa * (busca nacional automática)</Label>
                  <div className="flex items-center gap-2">
                    <Input
                      id="os-placa"
                      required
                      maxLength={8}
                      value={placa}
                      onChange={(e) => setPlaca(e.target.value.toUpperCase())}
                      placeholder="ABC1D23"
                      className="font-mono uppercase tracking-wider text-base"
                      autoFocus
                    />
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      disabled={!placaValida || buscandoPlaca}
                      title="Buscar placa novamente"
                      onClick={() => {
                        lastLookedUpRef.current = "";
                        setPlaca((prev) => `${prev}`);
                        // força nova busca externa imediata
                        setBuscandoPlaca(true);
                        consultarPlaca({ data: { placa: placaNorm } })
                          .then((apiRes) => {
                            if (apiRes.found) {
                              setOrigemDadosPlaca("api");
                              if (apiRes.marca) setMarca(apiRes.marca);
                              if (apiRes.modelo) setModelo(apiRes.modelo);
                              if (apiRes.ano) setAno(String(apiRes.ano));
                              if (apiRes.cor) setCor(apiRes.cor);
                              setMsgPlaca(
                                [apiRes.marca, apiRes.modelo, apiRes.ano, apiRes.cor].filter(Boolean).join(" · "),
                              );
                              toast.success(`Dados de ${placaNorm} atualizados pela base nacional!`);
                            } else {
                              setMsgPlaca(apiRes.message ?? "Placa não encontrada.");
                              toast.info(apiRes.message ?? "Placa não encontrada na base nacional.");
                            }
                          })
                          .catch(() => toast.error("Falha ao consultar placa."))
                          .finally(() => setBuscandoPlaca(false));
                      }}
                    >
                      {buscandoPlaca ? <Loader2 className="h-4 w-4 animate-spin" /> : <Search className="h-4 w-4" />}
                    </Button>
                  </div>
                  {apiPlacaStatus && !apiPlacaStatus.configured && (
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                      <span className="text-status-ok font-medium">Modo grátis ativo (R$ 0,00)</span>
                      <button
                        type="button"
                        onClick={() => setFipeOpen((v) => !v)}
                        className="text-primary hover:underline font-medium"
                      >
                        {fipeOpen ? "Ocultar catálogo FIPE" : "Buscar na Tabela FIPE grátis"}
                      </button>
                      {placaValida && (
                        <a
                          href={`https://placafipe.com/placa/${placaNorm}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-0.5 text-primary hover:underline font-medium"
                        >
                          Ver placa no site <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  )}
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="os-marca">Marca</Label>
                  <Input
                    id="os-marca"
                    value={marca}
                    onChange={(e) => setMarca(e.target.value)}
                    placeholder="Ex: Chevrolet, Toyota, VW..."
                  />
                </div>
              </div>

              {/* Seletor rápido da Tabela FIPE oficial (100% gratuito, sem chave!) */}
              {fipeOpen && (
                <div className="rounded-lg border border-primary/25 bg-primary/5 p-3 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold flex items-center gap-1.5">
                      <Sparkles className="h-3.5 w-3.5 text-primary" />
                      Catálogo oficial FIPE (grátis)
                    </span>
                    <div className="flex gap-1">
                      {(["carros", "motos", "caminhoes"] as FipeTipo[]).map((t) => (
                        <Button
                          key={t}
                          type="button"
                          size="sm"
                          variant={fipeTipo === t ? "default" : "outline"}
                          className="h-6 px-2 text-[11px]"
                          onClick={() => {
                            setFipeTipo(t);
                            setFipeMarcaCod("");
                            setFipeModeloCod("");
                          }}
                        >
                          {t === "carros" ? "Carros" : t === "motos" ? "Motos" : "Caminhões"}
                        </Button>
                      ))}
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-2">
                    <Popover open={marcaPickerOpen} onOpenChange={setMarcaPickerOpen}>
                      <PopoverTrigger asChild>
                        <Button type="button" variant="outline" size="sm" className="justify-between font-normal">
                          <span className="truncate">
                            {fipeMarcas.find((m) => m.codigo === fipeMarcaCod)?.nome ||
                              (loadingMarcas ? "Carregando marcas..." : "Escolher marca")}
                          </span>
                          <Search className="h-3.5 w-3.5 opacity-60 shrink-0" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="p-0 w-64" align="start">
                        <Command>
                          <CommandInput placeholder="Buscar marca..." />
                          <CommandList>
                            <CommandEmpty>Nenhuma marca encontrada.</CommandEmpty>
                            <CommandGroup>
                              {fipeMarcas.map((m) => (
                                <CommandItem
                                  key={m.codigo}
                                  value={m.nome}
                                  onSelect={() => {
                                    setFipeMarcaCod(m.codigo);
                                    setFipeModeloCod("");
                                    setMarca(m.nome);
                                    setMarcaPickerOpen(false);
                                  }}
                                >
                                  {m.nome}
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>

                    <Popover open={modeloPickerOpen} onOpenChange={setModeloPickerOpen}>
                      <PopoverTrigger asChild>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={!fipeMarcaCod}
                          className="justify-between font-normal"
                        >
                          <span className="truncate">
                            {fipeModelos.find((m) => m.codigo === fipeModeloCod)?.nome ||
                              (loadingModelos ? "Carregando modelos..." : "Escolher modelo")}
                          </span>
                          <Search className="h-3.5 w-3.5 opacity-60 shrink-0" />
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="p-0 w-72" align="start">
                        <Command>
                          <CommandInput placeholder="Buscar modelo/versão..." />
                          <CommandList>
                            <CommandEmpty>Nenhum modelo encontrado.</CommandEmpty>
                            <CommandGroup>
                              {fipeModelos.map((m) => (
                                <CommandItem
                                  key={m.codigo}
                                  value={m.nome}
                                  onSelect={() => {
                                    setFipeModeloCod(m.codigo);
                                    setModelo(m.nome);
                                    setModeloPickerOpen(false);
                                  }}
                                >
                                  {m.nome}
                                </CommandItem>
                              ))}
                            </CommandGroup>
                          </CommandList>
                        </Command>
                      </PopoverContent>
                    </Popover>
                  </div>
                  {fipeAnos.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {fipeAnos.slice(0, 12).map((a) => {
                        const y = extractAnoNumberFromFipe(a.nome);
                        return (
                          <Button
                            key={a.codigo}
                            type="button"
                            size="sm"
                            variant={y && String(y) === ano ? "default" : "outline"}
                            className="h-6 px-2 text-[11px]"
                            onClick={() => {
                              if (y) setAno(String(y));
                              toast.success(`Ano ${y ?? a.nome} preenchido!`);
                            }}
                          >
                            {a.nome.replace(" Gasolina", "").replace(" Flex", "")}
                          </Button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {msgPlaca && origemDadosPlaca !== "oficina" && (
                <p className="text-xs text-muted-foreground rounded-md border border-border bg-muted/40 px-3 py-2">
                  {msgPlaca}
                </p>
              )}

              <div className="grid sm:grid-cols-[1.5fr_0.75fr_0.75fr] gap-3">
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
                <div className="space-y-1.5">
                  <Label htmlFor="os-ano">Ano</Label>
                  <Input
                    id="os-ano"
                    type="number"
                    min="1950"
                    max="2035"
                    value={ano}
                    onChange={(e) => setAno(e.target.value)}
                    placeholder="2022"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="os-cor">Cor</Label>
                  <Input
                    id="os-cor"
                    list="patioflow-cores-lista"
                    value={cor}
                    onChange={(e) => setCor(e.target.value)}
                    placeholder="Prata"
                  />
                  <datalist id="patioflow-cores-lista">
                    {CORES_VEICULO.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="os-km">Quilometragem atual (km)</Label>
                  <Input
                    id="os-km"
                    type="number"
                    min="0"
                    value={km}
                    onChange={(e) => setKm(e.target.value)}
                    placeholder="45000"
                  />
                </div>
                {prontuarioEncontrado?.maior_km != null && (
                  <div className="flex items-end pb-2 text-xs text-muted-foreground">
                    Último KM registrado: <strong className="ml-1 text-foreground tabular-nums">{prontuarioEncontrado.maior_km.toLocaleString("pt-BR")} km</strong>
                  </div>
                )}
              </div>

              {/* PRÉVIA DO PRONTUÁRIO DO VEÍCULO */}
              {prontuarioEncontrado && prontuarioEncontrado.veiculo && (
                <div className="rounded-lg border border-primary/25 bg-primary/5 p-3.5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-sm font-semibold">
                      <History className="h-4 w-4 text-primary" />
                      Prontuário encontrado para {prontuarioEncontrado.placa}
                    </div>
                    <Button asChild type="button" size="sm" variant="outline" className="h-7 text-xs gap-1">
                      <Link to="/prontuario/$placa" params={{ placa: prontuarioEncontrado.placa }} target="_blank">
                        Ver completo <ExternalLink className="h-3 w-3" />
                      </Link>
                    </Button>
                  </div>

                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div className="rounded-md bg-background/80 border border-border px-2.5 py-2">
                      <div className="text-muted-foreground">Passagens</div>
                      <div className="font-bold text-sm tabular-nums">{prontuarioEncontrado.total_passagens}</div>
                    </div>
                    <div className="rounded-md bg-background/80 border border-border px-2.5 py-2">
                      <div className="text-muted-foreground">Última visita</div>
                      <div className="font-bold text-sm tabular-nums">
                        {prontuarioEncontrado.ultima_passagem
                          ? new Date(prontuarioEncontrado.ultima_passagem).toLocaleDateString("pt-BR")
                          : "—"}
                      </div>
                    </div>
                    <div className="rounded-md bg-background/80 border border-border px-2.5 py-2">
                      <div className="text-muted-foreground">Último dono</div>
                      <div className="font-bold text-sm truncate">{prontuarioEncontrado.veiculo.cliente_nome}</div>
                    </div>
                  </div>

                  {prontuarioEncontrado.ordens.slice(0, 2).map((o) => (
                    <div key={o.id} className="rounded-md bg-background/70 border border-border/70 px-3 py-2 text-xs space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold">
                          {new Date(o.created_at).toLocaleDateString("pt-BR")} · {o.cliente_nome_na_epoca}
                          {o.quilometragem_os != null ? ` · ${o.quilometragem_os.toLocaleString("pt-BR")} km` : ""}
                        </span>
                        <Badge variant="outline" className="text-[10px]">{o.status}</Badge>
                      </div>
                      {o.itens.length > 0 ? (
                        <div className="text-muted-foreground truncate">
                          Serviços/peças: {o.itens.map((i) => i.nome_item).join(", ")}
                        </div>
                      ) : o.sintomas ? (
                        <div className="text-muted-foreground truncate">{o.sintomas}</div>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Card Cliente */}
          <Card>
            <CardHeader className="pb-4 flex-row items-center justify-between space-y-0">
              <CardTitle className="text-base flex items-center gap-2">
                <User className="h-4 w-4 text-primary" /> Proprietário atual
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
                          <CommandItem
                            value="__novo__"
                            onSelect={() => {
                              limparCliente();
                              setClientePickerOpen(false);
                            }}
                          >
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
              {donoAtualVeiculo && !trocandoDeDono && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted/40 px-3 py-2 text-xs">
                  <span>
                    Dono atual desta placa: <strong className="text-foreground">{donoAtualVeiculo.cliente_nome}</strong>
                  </span>
                  <button
                    type="button"
                    onClick={iniciarTransferenciaDono}
                    className="inline-flex items-center gap-1 text-primary hover:underline font-medium"
                  >
                    <ArrowRightLeft className="h-3 w-3" /> Carro foi vendido? Trocar dono
                  </button>
                </div>
              )}

              {trocandoDeDono && donoAtualVeiculo && (
                <div className="flex items-start gap-2.5 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2.5 text-xs">
                  <ArrowRightLeft className="h-4 w-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold text-foreground">Transferência de proprietário</p>
                    <p className="text-muted-foreground mt-0.5">
                      O veículo sairá de <strong>{donoAtualVeiculo.cliente_nome}</strong> para{" "}
                      <strong>{matchedCliente?.nome ?? (nome.trim() || "novo proprietário")}</strong>. Quem tem ficha é
                      o carro — todo o histórico anterior da placa <strong>{placaNorm}</strong> será preservado!
                    </p>
                  </div>
                </div>
              )}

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
                <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Resumo da entrada
                </span>
                <Badge variant="outline">Etapa inicial: Entrada</Badge>
              </div>
              <div className="flex items-center gap-3">
                <VehiclePlate placa={placa || "ABC1D23"} size="md" />
                <div className="min-w-0">
                  <div className="font-semibold text-sm truncate">
                    {[marca, modelo].filter(Boolean).join(" ") || "Marca / Modelo"}
                  </div>
                  <div className="text-xs text-muted-foreground truncate">
                    {[ano, cor, km ? `${Number(km).toLocaleString("pt-BR")} km` : ""].filter(Boolean).join(" · ") ||
                      "Preencha a placa"}
                  </div>
                  <div className="text-xs text-muted-foreground truncate">
                    {nome || "Nome do cliente"} · SLA {limite || "120"} min
                  </div>
                </div>
              </div>
              <Button type="submit" disabled={saving} className="w-full h-11 font-semibold">
                <Plus className="h-4 w-4 mr-1.5" />
                {saving ? "Abrindo OS..." : trocandoDeDono ? "Transferir e Abrir OS" : "Abrir Ordem de Serviço"}
              </Button>
            </CardContent>
          </Card>
        </div>
      </form>
    </div>
  );
}
