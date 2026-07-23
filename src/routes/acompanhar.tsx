import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { rastrearOS, assinarOrcamento, decidirItem } from "@/lib/tracking.functions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Wrench, Search, Car, Clock, CheckCircle2, AlertTriangle, PenLine, Eraser, Check, X, ShieldCheck } from "lucide-react";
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
  const [approving, setApproving] = useState<{ osId: string; itemId: string; nome: string } | null>(null);

  async function buscar(e?: React.FormEvent) {
    e?.preventDefault();
    if (!placa.trim()) return;
    setLoading(true);
    try {
      const r = await rastrear({ data: { placa, userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "" } });
      setResult(r);
      if (!r.encontrado) toast.error("Placa não encontrada");
    } catch (err: any) {
      toast.error(err.message ?? "Falha na consulta");
    } finally {
      setLoading(false);
    }
  }

  // Pré-carrega busca via ?placa=XXX (usado no QR do PDF)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const p = new URLSearchParams(window.location.search).get("placa");
    if (p) { setPlaca(p.toUpperCase()); setTimeout(() => buscar(), 0); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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
            {result.veiculo.cliente && (
              <div className="rounded-xl border border-primary/20 bg-primary/5 p-4">
                <p className="text-xs uppercase tracking-widest text-muted-foreground mb-1">Bem-vindo</p>
                <p className="text-lg font-semibold" style={{ fontFamily: "Sora, sans-serif" }}>
                  Olá, {String(result.veiculo.cliente).split(" ")[0]} 👋
                </p>
                <p className="text-sm text-muted-foreground mt-1">
                  {result.ordens.length === 0
                    ? "Não há ordens de serviço em andamento para este veículo."
                    : result.ordens[0]?.status === "Finalizado"
                    ? "Seu serviço foi finalizado! Confira o histórico abaixo."
                    : `Seu serviço está em andamento — status atual: ${result.ordens[0]?.status}.`}
                </p>
              </div>
            )}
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
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[10px]">v{o.versao ?? 1}</Badge>
                        <Badge className="gap-1">
                          {finalizado ? <CheckCircle2 className="h-3 w-3" /> : <Clock className="h-3 w-3" />}
                          {o.status}
                        </Badge>
                      </div>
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
                            {i.status_item === "Aguardando Aprovação" && (
                              <div className="flex gap-2">
                                <Button
                                  size="sm"
                                  variant="default"
                                  className="h-7 gap-1"
                                  onClick={() => setApproving({ osId: o.id, itemId: i.id, nome: i.nome_item })}
                                >
                                  <Check className="h-3 w-3" /> Aprovar e assinar
                                </Button>
                                <Button
                                  size="sm"
                                  variant="outline"
                                  className="h-7 gap-1"
                                  onClick={async () => {
                                    try {
                                      const { decidirItem } = await import("@/lib/tracking.functions");
                                      await decidirItem({ data: { osId: o.id, itemId: i.id, placa: result.veiculo.placa, aprovar: false } });
                                      toast.success("Item recusado");
                                      buscar();
                                    } catch (e: any) { toast.error(e.message ?? "Falha"); }
                                  }}
                                >
                                  <X className="h-3 w-3" /> Recusar
                                </Button>
                              </div>
                            )}
                            {i.assinatura_url && (
                              <div className="flex items-center gap-2 text-[11px] text-muted-foreground">
                                <ShieldCheck className="h-3 w-3 text-primary" />
                                Aprovado e assinado{i.assinatura_em ? ` em ${new Date(i.assinatura_em).toLocaleString("pt-BR")}` : ""}
                              </div>
                            )}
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

                    <SignaturePanel os={o} placa={result.veiculo.placa} onSigned={() => buscar()} />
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
      {approving && (
        <ItemSignatureModal
          placa={result.veiculo.placa}
          osId={approving.osId}
          itemId={approving.itemId}
          nomeItem={approving.nome}
          onClose={() => setApproving(null)}
          onDone={() => { setApproving(null); buscar(); }}
        />
      )}
    </div>
  );
}

function ItemSignatureModal({ placa, osId, itemId, nomeItem, onClose, onDone }: {
  placa: string; osId: string; itemId: string; nomeItem: string; onClose: () => void; onDone: () => void;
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
        video: { facingMode: "user", width: 640, height: 480 }, audio: false,
      });
      setStream(s);
      if (videoRef.current) { videoRef.current.srcObject = s; await videoRef.current.play(); }
    } catch (e: any) { toast.error("Não foi possível acessar a câmera: " + (e.message ?? e)); }
  }
  function stopCamera() {
    stream?.getTracks().forEach((t) => t.stop());
    setStream(null);
  }
  function capturarSelfie() {
    const v = videoRef.current; if (!v) return;
    const c = document.createElement("canvas");
    c.width = v.videoWidth || 640; c.height = v.videoHeight || 480;
    c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height);
    setSelfieDataUrl(c.toDataURL("image/jpeg", 0.85));
    stopCamera();
  }
  function refazerSelfie() { setSelfieDataUrl(null); startCamera(); }

  async function trocarModo(m: "assinatura" | "selfie") {
    stopCamera(); setSelfieDataUrl(null); setModo(m);
    if (m === "selfie") await startCamera();
  }

  function pos(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = canvasRef.current!; const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height };
  }
  function start(e: React.PointerEvent<HTMLCanvasElement>) {
    setDrawing(true); const ctx = canvasRef.current!.getContext("2d")!;
    const p = pos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y);
  }
  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing) return; const ctx = canvasRef.current!.getContext("2d")!;
    ctx.lineWidth = 2; ctx.lineCap = "round"; ctx.strokeStyle = "#111";
    const p = pos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); setEmpty(false);
  }
  function end() { setDrawing(false); }
  function limpar() {
    const c = canvasRef.current!; c.getContext("2d")!.clearRect(0, 0, c.width, c.height); setEmpty(true);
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
    } catch (e: any) { toast.error(e.message ?? "Falha"); }
    finally { setSaving(false); }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm" onClick={() => { stopCamera(); onClose(); }}>
      <div className="bg-card border border-border rounded-2xl max-w-lg w-full p-5 space-y-3" onClick={(e) => e.stopPropagation()}>
        <div>
          <div className="text-xs uppercase tracking-widest text-muted-foreground">Aprovar item</div>
          <div className="font-semibold" style={{ fontFamily: "Sora, sans-serif" }}>{nomeItem}</div>
          <p className="text-xs text-muted-foreground mt-1">
            Escolha como comprovar a aprovação: sua assinatura ou uma selfie. Ambas têm validade jurídica como prova de consentimento (MP 2.200-2/2001), com registro de data, hora e IP.
          </p>
        </div>
        <div className="flex gap-1 p-1 rounded-lg bg-muted/50 border border-border/60 text-xs">
          <button type="button" onClick={() => trocarModo("assinatura")}
            className={`flex-1 py-1.5 rounded-md ${modo === "assinatura" ? "bg-background shadow-sm font-medium" : "text-muted-foreground"}`}>
            ✍️ Assinar
          </button>
          <button type="button" onClick={() => trocarModo("selfie")}
            className={`flex-1 py-1.5 rounded-md ${modo === "selfie" ? "bg-background shadow-sm font-medium" : "text-muted-foreground"}`}>
            🤳 Selfie
          </button>
        </div>
        {modo === "assinatura" ? (
          <canvas
            ref={canvasRef} width={600} height={200}
            className="w-full h-44 bg-white border border-border rounded touch-none"
            onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerLeave={end}
          />
        ) : (
          <div className="relative w-full aspect-video bg-black rounded overflow-hidden border border-border">
            {selfieDataUrl ? (
              <img src={selfieDataUrl} alt="Selfie" className="w-full h-full object-cover" />
            ) : (
              <video ref={videoRef} playsInline muted className="w-full h-full object-cover" style={{ transform: "scaleX(-1)" }} />
            )}
          </div>
        )}
        <div className="flex justify-between gap-2">
          <Button size="sm" variant="ghost" onClick={() => { stopCamera(); onClose(); }}>Cancelar</Button>
          <div className="flex gap-2">
            {modo === "assinatura" ? (
              <Button size="sm" variant="outline" onClick={limpar}><Eraser className="h-3 w-3 mr-1" /> Limpar</Button>
            ) : selfieDataUrl ? (
              <Button size="sm" variant="outline" onClick={refazerSelfie}>Refazer</Button>
            ) : (
              <Button size="sm" variant="outline" onClick={capturarSelfie} disabled={!stream}>📸 Capturar</Button>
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
      <div className="pt-3 border-t border-border/60">
        <div className="text-xs uppercase tracking-widest text-muted-foreground mb-2">Orçamento assinado</div>
        <img src={os.assinatura_url} alt="Assinatura" className="h-20 border border-border rounded bg-white p-1" />
        {os.assinatura_em && <p className="text-[11px] text-muted-foreground mt-1">Assinado em {new Date(os.assinatura_em).toLocaleString("pt-BR")}</p>}
      </div>
    );
  }

  const hasAprovado = (os.itens ?? []).some((i: any) => i.status_item === "Aprovado");
  if (!hasAprovado) return null;

  function pos(e: React.PointerEvent<HTMLCanvasElement>) {
    const c = canvasRef.current!; const r = c.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * c.width, y: ((e.clientY - r.top) / r.height) * c.height };
  }
  function start(e: React.PointerEvent<HTMLCanvasElement>) {
    setDrawing(true); const ctx = canvasRef.current!.getContext("2d")!;
    const p = pos(e); ctx.beginPath(); ctx.moveTo(p.x, p.y);
  }
  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    if (!drawing) return; const ctx = canvasRef.current!.getContext("2d")!;
    ctx.lineWidth = 2; ctx.lineCap = "round"; ctx.strokeStyle = "#111";
    const p = pos(e); ctx.lineTo(p.x, p.y); ctx.stroke(); setEmpty(false);
  }
  function end() { setDrawing(false); }
  function limpar() {
    const c = canvasRef.current!; c.getContext("2d")!.clearRect(0, 0, c.width, c.height); setEmpty(true);
  }
  async function salvar() {
    if (empty) return toast.error("Assine antes de salvar");
    setSaving(true);
    try {
      const dataUrl = canvasRef.current!.toDataURL("image/png");
      await assinar({ data: { osId: os.id, placa, assinaturaDataUrl: dataUrl } });
      toast.success("Orçamento assinado!");
      onSigned();
    } catch (e: any) { toast.error(e.message ?? "Falha ao assinar"); }
    finally { setSaving(false); }
  }

  return (
    <div className="pt-3 border-t border-border/60 space-y-2">
      <div className="text-xs uppercase tracking-widest text-muted-foreground flex items-center gap-1">
        <PenLine className="h-3 w-3" /> Assinar orçamento digital
      </div>
      <canvas
        ref={canvasRef} width={600} height={180}
        className="w-full h-40 bg-white border border-border rounded touch-none"
        onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerLeave={end}
      />
      <div className="flex gap-2">
        <Button size="sm" variant="outline" onClick={limpar}><Eraser className="h-3 w-3 mr-1" /> Limpar</Button>
        <Button size="sm" onClick={salvar} disabled={saving}>{saving ? "Enviando..." : "Confirmar assinatura"}</Button>
      </div>
      <p className="text-[11px] text-muted-foreground">Ao assinar, você aprova o orçamento e autoriza a execução dos serviços marcados como "Aprovado".</p>
    </div>
  );
}