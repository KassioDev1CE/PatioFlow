import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { PatioFlowLogo } from "@/components/PatioFlowLogo";
import { VehiclePlate } from "@/components/VehiclePlate";
import { ThemeToggle } from "@/lib/theme";
import { OS_STATUSES } from "@/lib/patio";
import {
  Search,
  Clock,
  CheckCircle2,
  AlertTriangle,
  PenLine,
  Eraser,
  Check,
  X,
  ShieldCheck,
  ClipboardList,
  Camera,
  History,
  CameraIcon,
} from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { rastrearOS, assinarOrcamento } from "@/lib/tracking.functions";
import { buildTimeline } from "@/lib/timeline";

export const Route = createFileRoute("/acompanhar")({
  head: () => ({
    meta: [
      { name: "description", content: "Consulte o status do serviço do seu veículo pela placa." },
      { property: "og:title", content: "Acompanhar OS — PatioFlow" },
      { property: "og:description", content: "Consulte o status do serviço do seu veículo pela placa." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { title: "Acompanhar OS — PatioFlow" },
    ],
  }),
  component: Acompanhar,
});

function Acompanhar() {
  const [placa, setPlaca] = useState("");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [approving, setApproving] = useState<{ osId: string; itemId: string; nome: string } | null>(null);
  const rastrear = useServerFn(rastrearOS);

  async function buscar(e?: React.FormEvent, p?: string) {
    e?.preventDefault();
    const q = (p ?? placa).trim().toUpperCase();
    if (!q) return;
    setLoading(true);
    try {
      const data = await rastrear({
        data: { placa: q, userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "" },
      });
      setResult(data);
      if (!data.encontrado) toast.error("Placa não encontrada");
    } catch (err: any) {
      toast.error(err.message ?? "Falha ao consultar placa");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("placa");
    if (q) {
      setPlaca(q.toUpperCase());
      buscar(undefined, q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border backdrop-blur-md sticky top-0 z-40 bg-background/85">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 sm:px-6 py-3.5 gap-3">
          <Link to="/">
            <PatioFlowLogo size="sm" subtitle="Portal do Cliente" />
          </Link>
          <div className="flex items-center gap-2">
            <ThemeToggle className="h-9 w-9" />
            <Link to="/agendar">
              <Button variant="outline" size="sm">Agendar</Button>
            </Link>
            <Link to="/auth">
              <Button variant="ghost" size="sm">Sou da oficina</Button>
            </Link>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        <div className="text-center max-w-xl mx-auto space-y-3">
          <p className="text-xs uppercase tracking-[0.18em] text-primary font-semibold">Transparência em tempo real</p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>
            Acompanhe seu veículo
          </h1>
          <p className="text-muted-foreground text-sm sm:text-base">
            Digite a placa do veículo para visualizar a etapa atual, fotos da vistoria e aprovar o orçamento.
          </p>
        </div>

        <Card className="max-w-xl mx-auto p-3 sm:p-4">
          <form onSubmit={buscar} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <div className="flex items-center gap-2.5 flex-1">
              <VehiclePlate placa={placa || "ABC1D23"} size="md" />
              <Input
                placeholder="Digite a placa (ex: ABC1D23)"
                value={placa}
                onChange={(e) => setPlaca(e.target.value.toUpperCase())}
                className="font-mono tracking-widest uppercase h-11 text-base"
                maxLength={8}
              />
            </div>
            <Button type="submit" disabled={loading} className="h-11 px-6 gap-2 shrink-0">
              <Search className="h-4 w-4" /> {loading ? "Buscando..." : "Consultar"}
            </Button>
          </form>
        </Card>

        {result?.encontrado && (
          <div className="space-y-6">
            <Card className="p-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <VehiclePlate placa={result.veiculo.placa} size="md" />
                  <div>
                    <h2 className="text-lg sm:text-xl font-bold tracking-tight" style={{ fontFamily: "Sora, sans-serif" }}>
                      {result.veiculo.modelo}
                    </h2>
                    <p className="text-sm text-muted-foreground">
                      Proprietário: <span className="text-foreground font-medium">{result.veiculo.cliente ?? "—"}</span>
                    </p>
                  </div>
                </div>
                {result.ordens[0] && (
                  <Badge className="self-start sm:self-center gap-1.5 px-3 py-1">
                    {result.ordens[0].status === "Finalizado" ? (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    ) : (
                      <Clock className="h-3.5 w-3.5" />
                    )}
                    {result.ordens[0].status}
                  </Badge>
                )}
              </div>
            </Card>

            {result.ordens.length === 0 && (
              <Card className="p-8 text-center text-muted-foreground">
                Nenhuma ordem de serviço registrada para este veículo.
              </Card>
            )}

            {result.ordens.map((o: any) => {
              const aprovados = o.itens.filter((i: any) => i.status_item === "Aprovado");
              const total = aprovados.reduce((s: number, i: any) => s + Number(i.valor), 0);
              const totalGeral = o.itens.reduce((s: number, i: any) => s + Number(i.valor), 0);
              const pendentes = o.itens.filter((i: any) => i.status_item === "Aguardando Aprovação").length;
              const finalizado = o.status === "Finalizado";
              const timeline = buildTimeline(o, o.itens, o.financeiro);

              return (
                <Card key={o.id} className="overflow-hidden">
                  <CardHeader className="border-b border-border bg-surface-subtle/60 pb-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <CardTitle className="text-base">
                          Ordem de Serviço · {new Date(o.created_at).toLocaleDateString("pt-BR")}
                        </CardTitle>
                        <p className="text-xs text-muted-foreground mt-0.5">
                          OS #{String(o.id).slice(0, 8).toUpperCase()} · versão {o.versao ?? 1}
                        </p>
                      </div>
                      <Badge variant={finalizado ? "default" : "secondary"} className="gap-1.5">
                        {finalizado ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                        {o.status}
                      </Badge>
                    </div>

                    {/* Stepper visual de etapas do serviço */}
                    <StatusStepper currentStatus={o.status} />
                  </CardHeader>

                  <CardContent className="p-5 space-y-5">
                    {o.sintomas && (
                      <div className="rounded-md border border-border bg-surface-subtle px-3.5 py-2.5 text-sm">
                        <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground block mb-0.5">
                          Sintomas / Solicitação
                        </span>
                        {o.sintomas}
                      </div>
                    )}

                    <Tabs defaultValue="orcamento">
                      <TabsList variant="underline">
                        <TabsTrigger value="orcamento">
                          <ClipboardList className="h-4 w-4" />
                          <span>Orçamento</span>
                          <Badge variant={pendentes > 0 ? "default" : "secondary"} className="ml-0.5 rounded-full px-1.5 h-5 text-[11px]">
                            {o.itens.length}
                          </Badge>
                        </TabsTrigger>
                        <TabsTrigger value="vistoria">
                          <Camera className="h-4 w-4" />
                          <span>Vistoria</span>
                          <Badge variant="secondary" className="ml-0.5 rounded-full px-1.5 h-5 text-[11px]">
                            {o.fotos?.length ?? 0}
                          </Badge>
                        </TabsTrigger>
                        <TabsTrigger value="timeline">
                          <History className="h-4 w-4" />
                          <span>Histórico</span>
                          <Badge variant="secondary" className="ml-0.5 rounded-full px-1.5 h-5 text-[11px]">
                            {timeline.length}
                          </Badge>
                        </TabsTrigger>
                      </TabsList>

                      <TabsContent value="orcamento" className="space-y-4">
                        {o.itens.length === 0 ? (
                          <div className="py-6 text-center text-sm text-muted-foreground flex items-center justify-center gap-2">
                            <AlertTriangle className="h-4 w-4" /> Orçamento ainda em elaboração pela oficina.
                          </div>
                        ) : (
                          <>
                            <div className="divide-y divide-border rounded-lg border border-border overflow-hidden">
                              {o.itens.map((i: any) => (
                                <div key={i.id} className="p-3.5 space-y-2.5 bg-card">
                                  <div className="flex items-start justify-between gap-3">
                                    <div className="min-w-0 space-y-1">
                                      <div className="font-medium text-sm">{i.nome_item}</div>
                                      <div className="flex items-center gap-2 flex-wrap">
                                        <Badge
                                          variant={
                                            i.status_item === "Aprovado"
                                              ? "default"
                                              : i.status_item === "Recusado"
                                                ? "destructive"
                                                : "secondary"
                                          }
                                          className="text-[11px]"
                                        >
                                          {i.status_item}
                                        </Badge>
                                        {i.assinatura_url && (
                                          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                                            <ShieldCheck className="h-3 w-3 text-primary" />
                                            Assinado{i.assinatura_em ? ` em ${new Date(i.assinatura_em).toLocaleString("pt-BR")}` : ""}
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                    <span className="font-bold text-sm tabular-nums shrink-0">
                                      R$ {Number(i.valor).toFixed(2)}
                                    </span>
                                  </div>

                                  {i.status_item === "Aguardando Aprovação" && (
                                    <div className="flex flex-wrap gap-2 pt-1">
                                      <Button
                                        size="sm"
                                        className="h-8 gap-1.5"
                                        onClick={() => setApproving({ osId: o.id, itemId: i.id, nome: i.nome_item })}
                                      >
                                        <Check className="h-3.5 w-3.5" /> Aprovar e assinar
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        className="h-8 gap-1.5"
                                        onClick={async () => {
                                          try {
                                            const { decidirItem } = await import("@/lib/tracking.functions");
                                            await decidirItem({
                                              data: { osId: o.id, itemId: i.id, placa: result.veiculo.placa, aprovar: false },
                                            });
                                            toast.success("Item recusado");
                                            buscar();
                                          } catch (e: any) {
                                            toast.error(e.message ?? "Falha");
                                          }
                                        }}
                                      >
                                        <X className="h-3.5 w-3.5" /> Recusar
                                      </Button>
                                    </div>
                                  )}

                                  {(i.foto_antiga_url || i.foto_nova_url) && (
                                    <div className="grid grid-cols-2 gap-2.5 pt-1">
                                      {i.foto_antiga_url && (
                                        <figure className="rounded-md border border-border overflow-hidden bg-surface-subtle">
                                          <img src={i.foto_antiga_url} alt="Antes" className="w-full h-28 object-cover" />
                                          <figcaption className="px-2 py-1 text-[11px] font-medium text-muted-foreground">Antes</figcaption>
                                        </figure>
                                      )}
                                      {i.foto_nova_url && (
                                        <figure className="rounded-md border border-border overflow-hidden bg-surface-subtle">
                                          <img src={i.foto_nova_url} alt="Depois" className="w-full h-28 object-cover" />
                                          <figcaption className="px-2 py-1 text-[11px] font-medium text-muted-foreground">Depois</figcaption>
                                        </figure>
                                      )}
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>

                            <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-surface-subtle p-3.5">
                              <div>
                                <div className="text-[11px] uppercase tracking-wider text-muted-foreground">Total orçado</div>
                                <div className="text-base font-semibold tabular-nums">R$ {totalGeral.toFixed(2)}</div>
                              </div>
                              <div className="text-right">
                                <div className="text-[11px] uppercase tracking-wider text-primary font-semibold">Total aprovado</div>
                                <div className="text-xl font-bold text-primary tabular-nums" style={{ fontFamily: "Sora, sans-serif" }}>
                                  R$ {total.toFixed(2)}
                                </div>
                              </div>
                            </div>
                          </>
                        )}

                        <SignaturePanel os={o} placa={result.veiculo.placa} onSigned={() => buscar()} />
                      </TabsContent>

                      <TabsContent value="vistoria">
                        {o.fotos?.length > 0 ? (
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            {o.fotos.map((f: any, idx: number) => (
                              <figure key={idx} className="rounded-lg border border-border overflow-hidden bg-surface-subtle">
                                <img src={f.url} alt={f.lado} className="w-full h-28 object-cover" />
                                <figcaption className="px-2.5 py-1.5 text-xs font-medium text-muted-foreground">{f.lado}</figcaption>
                              </figure>
                            ))}
                          </div>
                        ) : (
                          <p className="py-6 text-center text-sm text-muted-foreground">
                            Nenhuma foto de vistoria registrada ainda.
                          </p>
                        )}
                      </TabsContent>

                      <TabsContent value="timeline">
                        <ol className="relative border-l border-border ml-3 space-y-3 py-1">
                          {timeline.map((ev, idx) => (
                            <li key={idx} className="ml-4">
                              <span className="absolute -left-1.5 mt-1.5 h-2.5 w-2.5 rounded-full bg-primary" />
                              <div className="text-[11px] text-muted-foreground tabular-nums">
                                {new Date(ev.at).toLocaleString("pt-BR")}
                              </div>
                              <div className="text-sm font-medium">
                                {ev.label}
                                {ev.detail ? <span className="font-normal text-muted-foreground"> — {ev.detail}</span> : ""}
                              </div>
                            </li>
                          ))}
                        </ol>
                      </TabsContent>
                    </Tabs>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        {result && !result.encontrado && (
          <Card className="p-8 text-center text-muted-foreground">
            Nenhum veículo encontrado com a placa <strong className="text-foreground font-mono">{placa}</strong>.
          </Card>
        )}
      </main>

      {approving && (
        <ItemSignatureModal
          placa={result.veiculo.placa}
          osId={approving.osId}
          itemId={approving.itemId}
          nomeItem={approving.nome}
          onClose={() => setApproving(null)}
          onDone={() => {
            setApproving(null);
            buscar();
          }}
        />
      )}
    </div>
  );
}

function StatusStepper({ currentStatus }: { currentStatus: string }) {
  const currentIdx = Math.max(0, OS_STATUSES.indexOf(currentStatus as any));
  return (
    <div className="mt-4 pt-3 border-t border-border/70">
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
        {OS_STATUSES.map((st, idx) => {
          const done = idx < currentIdx;
          const active = idx === currentIdx;
          return (
            <div key={st} className="flex flex-col gap-1.5">
              <div
                className={`h-1.5 rounded-full transition-colors ${
                  active ? "bg-primary" : done ? "bg-status-ok" : "bg-muted"
                }`}
              />
              <span
                className={`text-[11px] truncate ${
                  active
                    ? "font-semibold text-primary"
                    : done
                      ? "text-foreground/80"
                      : "text-muted-foreground/60"
                }`}
              >
                {st}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function ItemSignatureModal({
  placa,
  osId,
  itemId,
  nomeItem,
  onClose,
  onDone,
}: {
  placa: string;
  osId: string;
  itemId: string;
  nomeItem: string;
  onClose: () => void;
  onDone: () => void;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [drawing, setDrawing] = useState(false);
  const [empty, setEmpty] = useState(true);
  const [saving, setSaving] = useState(false);
  const [modo, setModo] = useState<"assinatura" | "selfie">("assinatura");
  const videoRef = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [selfieDataUrl, setSelfieDataUrl] = useState<string | null>(null);

  async function startCamera() {
    try {
      const s = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: 640, height: 480 },
        audio: false,
      });
      setStream(s);
      if (videoRef.current) {
        videoRef.current.srcObject = s;
        await videoRef.current.play();
      }
    } catch (e: any) {
      toast.error("Não foi possível acessar a câmera: " + (e.message ?? e));
    }
  }
  function stopCamera() {
    stream?.getTracks().forEach((t) => t.stop());
    setStream(null);
  }
  function capturarSelfie() {
    const v = videoRef.current;
    if (!v) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth || 640;
    c.height = v.videoHeight || 480;
    c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
    setSelfieDataUrl(c.toDataURL("image/jpeg", 0.85));
    stopCamera();
  }
  function refazerSelfie() {
    setSelfieDataUrl(null);
    startCamera();
  }

  async function trocarModo(m: "assinatura" | "selfie") {
    stopCamera();
    setSelfieDataUrl(null);
    setModo(m);
    if (m === "selfie") await startCamera();
  }

  function pos(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = canvasRef.current!;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height };
  }
  function start(e: React.PointerEvent<HTMLCanvasElement>) {
    setDrawing(true);
    const ctx = canvasRef.current!.getContext("2d")!;
    const p = pos(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  }
  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing) return;
    const ctx = canvasRef.current!.getContext("2d")!;
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#111";
    const p = pos(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    setEmpty(false);
  }
  function end() {
    setDrawing(false);
  }
  function limpar() {
    const c = canvasRef.current!;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    setEmpty(true);
  }
  async function confirmar() {
    if (modo === "assinatura" && empty) return toast.error("Assine antes de aprovar");
    if (modo === "selfie" && !selfieDataUrl) return toast.error("Capture uma selfie antes de aprovar");
    setSaving(true);
    try {
      const { decidirItem } = await import("@/lib/tracking.functions");
      const payload: any = { osId, itemId, placa, aprovar: true, metodo: modo };
      if (modo === "assinatura") payload.assinaturaDataUrl = canvasRef.current!.toDataURL("image/png");
      else payload.selfieDataUrl = selfieDataUrl!;
      await decidirItem({ data: payload });
      stopCamera();
      toast.success(modo === "selfie" ? "Item aprovado com selfie" : "Item aprovado e assinado");
      onDone();
    } catch (e: any) {
      toast.error(e.message ?? "Falha");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      onClick={() => {
        stopCamera();
        onClose();
      }}
    >
      <div className="bg-card border border-border rounded-xl max-w-lg w-full p-5 space-y-3 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div>
          <div className="text-xs uppercase tracking-widest text-muted-foreground">Aprovar item</div>
          <div className="font-semibold" style={{ fontFamily: "Sora, sans-serif" }}>
            {nomeItem}
          </div>
          <p className="text-xs text-muted-foreground mt-1">
            Escolha como comprovar a aprovação: sua assinatura ou uma selfie. Ambas têm validade jurídica como prova de consentimento (MP 2.200-2/2001), com registro de data, hora e IP.
          </p>
        </div>
        <div className="flex gap-1 p-1 rounded-lg bg-surface-subtle border border-border text-xs">
          <button
            type="button"
            onClick={() => trocarModo("assinatura")}
            className={`flex-1 py-1.5 rounded-md inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              modo === "assinatura" ? "bg-card shadow-sm font-medium text-foreground" : "text-muted-foreground"
            }`}
          >
            <PenLine className="h-3.5 w-3.5" /> Assinar
          </button>
          <button
            type="button"
            onClick={() => trocarModo("selfie")}
            className={`flex-1 py-1.5 rounded-md inline-flex items-center justify-center gap-1.5 cursor-pointer ${
              modo === "selfie" ? "bg-card shadow-sm font-medium text-foreground" : "text-muted-foreground"
            }`}
          >
            <CameraIcon className="h-3.5 w-3.5" /> Selfie
          </button>
        </div>
        {modo === "assinatura" ? (
          <canvas
            ref={canvasRef}
            width={600}
            height={200}
            className="w-full h-44 bg-white border border-border rounded-md touch-none"
            onPointerDown={start}
            onPointerMove={move}
            onPointerUp={end}
            onPointerLeave={end}
          />
        ) : (
          <div className="relative w-full aspect-video bg-black rounded-md overflow-hidden border border-border">
            {selfieDataUrl ? (
              <img src={selfieDataUrl} alt="Selfie" className="w-full h-full object-cover" />
            ) : (
              <video ref={videoRef} playsInline muted className="w-full h-full object-cover" style={{ transform: "scaleX(-1)" }} />
            )}
          </div>
        )}
        <div className="flex justify-between gap-2">
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              stopCamera();
              onClose();
            }}
          >
            Cancelar
          </Button>
          <div className="flex gap-2">
            {modo === "assinatura" ? (
              <Button size="sm" variant="outline" onClick={limpar}>
                <Eraser className="h-3 w-3 mr-1" /> Limpar
              </Button>
            ) : selfieDataUrl ? (
              <Button size="sm" variant="outline" onClick={refazerSelfie}>
                Refazer
              </Button>
            ) : (
              <Button size="sm" variant="outline" onClick={capturarSelfie} disabled={!stream}>
                <Camera className="h-3.5 w-3.5 mr-1" /> Capturar
              </Button>
            )}
            <Button size="sm" onClick={confirmar} disabled={saving}>
              <Check className="h-3 w-3 mr-1" /> {saving ? "Enviando..." : "Aprovar"}
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SignaturePanel({ os, placa, onSigned }: { os: any; placa: string; onSigned: () => void }) {
  const assinar = useServerFn(assinarOrcamento);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [drawing, setDrawing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [empty, setEmpty] = useState(true);

  if (os.assinatura_url) {
    return (
      <div className="pt-3 border-t border-border">
        <div className="text-xs uppercase tracking-widest text-muted-foreground mb-2">Orçamento assinado</div>
        <img src={os.assinatura_url} alt="Assinatura" className="h-20 border border-border rounded bg-white p-1" />
        {os.assinatura_em && (
          <p className="text-[11px] text-muted-foreground mt-1">Assinado em {new Date(os.assinatura_em).toLocaleString("pt-BR")}</p>
        )}
      </div>
    );
  }

  const hasAprovado = (os.itens ?? []).some((i: any) => i.status_item === "Aprovado");
  if (!hasAprovado) return null;

  function pos(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = canvasRef.current!;
    const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height };
  }
  function start(e: React.PointerEvent<HTMLCanvasElement>) {
    setDrawing(true);
    const ctx = canvasRef.current!.getContext("2d")!;
    const p = pos(e);
    ctx.beginPath();
    ctx.moveTo(p.x, p.y);
  }
  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing) return;
    const ctx = canvasRef.current!.getContext("2d")!;
    ctx.lineWidth = 2;
    ctx.lineCap = "round";
    ctx.strokeStyle = "#111";
    const p = pos(e);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    setEmpty(false);
  }
  function end() {
    setDrawing(false);
  }
  function limpar() {
    const c = canvasRef.current!;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    setEmpty(true);
  }
  async function salvar() {
    if (empty) return toast.error("Assine antes de salvar");
    setSaving(true);
    try {
      const dataUrl = canvasRef.current!.toDataURL("image/png");
      await assinar({ data: { osId: os.id, placa, assinaturaDataUrl: dataUrl } });
      toast.success("Orçamento assinado!");
      onSigned();
    } catch (e: any) {
      toast.error(e.message ?? "Falha ao assinar");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="pt-4 border-t border-border space-y-2.5">
      <div className="text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-1.5">
        <PenLine className="h-3.5 w-3.5 text-primary" /> Assinar orçamento digital
      </div>
      <canvas
        ref={canvasRef}
        width={600}
        height={180}
        className="w-full h-40 bg-white border border-border rounded-md touch-none"
        onPointerDown={start}
        onPointerMove={move}
        onPointerUp={end}
        onPointerLeave={end}
      />
      <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={limpar}>
          <Eraser className="h-3 w-3 mr-1" /> Limpar
        </Button>
        <Button size="sm" onClick={salvar} disabled={saving}>
          {saving ? "Enviando..." : "Confirmar assinatura"}
        </Button>
      </div>
      <p className="text-[11px] text-muted-foreground">
        Ao assinar, você aprova o orçamento e autoriza a execução dos serviços marcados como "Aprovado".
      </p>
    </div>
  );
}
