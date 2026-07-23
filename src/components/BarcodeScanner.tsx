import { useEffect, useRef, useState } from "react";
import { BrowserMultiFormatReader, IScannerControls } from "@zxing/browser";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { ScanLine } from "lucide-react";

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
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    const reader = new BrowserMultiFormatReader();
    let cancelled = false;
    (async () => {
      try {
        const devices = await BrowserMultiFormatReader.listVideoInputDevices();
        const back = devices.find((d) => /back|traseira|rear|environment/i.test(d.label)) ?? devices[0];
        if (!back) throw new Error("Nenhuma câmera encontrada");
        if (cancelled || !videoRef.current) return;
        controlsRef.current = await reader.decodeFromVideoDevice(back.deviceId, videoRef.current, (result, err, controls) => {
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
    };
  }, [open, onDetected]);

  return (
    <>
      <Button type="button" size={size} variant={variant} onClick={() => setOpen(true)}>
        <ScanLine className="h-4 w-4 mr-1" /> {label}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Ler código de barras</DialogTitle></DialogHeader>
          <div className="space-y-2">
            <video ref={videoRef} className="w-full rounded bg-black aspect-video" muted playsInline />
            {error && <p className="text-sm text-status-late">{error}</p>}
            <p className="text-xs text-muted-foreground">Aponte para o código de barras ou QR. Detecção automática.</p>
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