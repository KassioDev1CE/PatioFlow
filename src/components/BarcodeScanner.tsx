import { useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader, IScannerControls } from "@zxing/browser";
import { DecodeHintType, BarcodeFormat } from "@zxing/library";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScanLine, Zap, ZapOff } from "lucide-react";

export function BarcodeScannerButton({
  onDetected,
  label = "Escanear código",
  size = "sm",
  variant = "outline",
}: {
  onDetected: (code: string) => void;
  label?: string;
  size?: "sm" | "default";
  variant?: "outline" | "default" | "secondary";
}) {
  const [open, setOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [torchOn, setTorchOn] = useState(false);
  const [torchSupported, setTorchSupported] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const hints = new Map();
    hints.set(DecodeHintType.TRY_HARDER, true);
    hints.set(DecodeHintType.POSSIBLE_FORMATS, [
      BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A, BarcodeFormat.UPC_E,
      BarcodeFormat.CODE_128, BarcodeFormat.CODE_39, BarcodeFormat.ITF, BarcodeFormat.QR_CODE,
    ]);
    const reader = new BrowserMultiFormatReader(hints, 250);
    let cancelled = false;
    (async () => {
      try {
        // Peça alta resolução e foco contínuo diretamente ao getUserMedia
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
            // @ts-expect-error propriedades não padronizadas mas suportadas em mobile
            focusMode: "continuous",
            advanced: [
              // @ts-expect-error
              { focusMode: "continuous" },
              // @ts-expect-error
              { focusDistance: 0.1 },
            ],
          },
          audio: false,
        });
        if (cancelled || !videoRef.current) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});

        const track = stream.getVideoTracks()[0];
        const caps: any = track.getCapabilities?.() ?? {};
        // Aplica foco contínuo se suportado
        if (caps.focusMode?.includes?.("continuous")) {
          try { await track.applyConstraints({ advanced: [{ focusMode: "continuous" } as any] }); } catch {}
        }
        if ("torch" in caps) setTorchSupported(true);

        controlsRef.current = await reader.decodeFromVideoElement(videoRef.current, (result, err, controls) => {
          if (result) {
            controls.stop();
            setOpen(false);
            onDetected(result.getText());
          }
        });
      } catch (e: any) {
        setError(e?.message ?? "Falha ao abrir câmera");
      }
    })();
    return () => {
      cancelled = true;
      controlsRef.current?.stop();
      controlsRef.current = null;
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
      setTorchOn(false);
      setTorchSupported(false);
    };
  }, [open, onDetected]);

  async function toggleTorch() {
    const track = streamRef.current?.getVideoTracks?.()[0];
    if (!track) return;
    try {
      await track.applyConstraints({ advanced: [{ torch: !torchOn } as any] });
      setTorchOn((v) => !v);
    } catch {
      setError("Lanterna não disponível");
    }
  }

  function tocarParaFocar(e: React.MouseEvent<HTMLVideoElement>) {
    const track = streamRef.current?.getVideoTracks?.()[0];
    if (!track) return;
    // Toque na tela reforça o autofoco em Android
    track.applyConstraints({ advanced: [{ focusMode: "continuous" } as any, { focusMode: "single-shot" } as any] }).catch(() => {});
  }

  return (
    <>
      <Button type="button" size={size} variant={variant} onClick={() => setOpen(true)}>
        <ScanLine className="h-4 w-4 mr-1" /> {label}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Ler código de barras</DialogTitle></DialogHeader>
          <div className="space-y-2">
            <div className="relative">
              <video
                ref={videoRef}
                onClick={tocarParaFocar}
                className="w-full rounded bg-black aspect-video object-cover"
                muted
                playsInline
              />
              <div className="pointer-events-none absolute inset-x-6 top-1/2 -translate-y-1/2 h-16 border-2 border-primary/70 rounded-md" />
              {torchSupported && (
                <Button type="button" size="sm" variant="secondary" onClick={toggleTorch} className="absolute bottom-2 right-2">
                  {torchOn ? <ZapOff className="h-4 w-4" /> : <Zap className="h-4 w-4" />}
                </Button>
              )}
            </div>
            {error && <p className="text-sm text-status-late">{error}</p>}
            <p className="text-xs text-muted-foreground">Encaixe o código no retângulo. Toque na imagem para forçar o foco. Use a lanterna se estiver escuro.</p>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function generateSku(prefix = "PF"): string {
  const t = Date.now().toString(36).toUpperCase().slice(-5);
  const r = Math.random().toString(36).toUpperCase().slice(2, 5);
  return `${prefix}-${t}${r}`;
}