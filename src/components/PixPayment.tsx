import { useEffect, useState, type ComponentProps } from "react";
import QRCode from "qrcode";
import { Check, Copy, Download, MessageCircle, QrCode, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { money } from "@/lib/platform-billing";
import { PLATFORM_ADMIN_WHATSAPP, msgComprovante, waLink } from "@/lib/messaging";
import { PIX_NOME_TITULAR, PIX_VALOR_ASSINATURA, buildPixPayload, formatPixKey } from "@/lib/pix";

type PixPaymentProps = {
  valor?: number;
  /** Nome da oficina, usado na mensagem de envio do comprovante. */
  oficina?: string | null;
  label?: string;
  variant?: ComponentProps<typeof Button>["variant"];
  size?: ComponentProps<typeof Button>["size"];
  className?: string;
};

/**
 * Botão "Pagar com PIX" que abre um diálogo com o QR Code (BR Code) e o código copia-e-cola.
 */
export function PixPayment({
  valor = PIX_VALOR_ASSINATURA,
  oficina,
  label = "Pagar com PIX",
  variant = "default",
  size = "default",
  className,
}: PixPaymentProps) {
  const [open, setOpen] = useState(false);
  const [qr, setQr] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const payload = buildPixPayload(valor);
  const comprovante = waLink(PLATFORM_ADMIN_WHATSAPP, msgComprovante({ valor, oficina }));

  useEffect(() => {
    if (!open) return;
    let ativo = true;
    setCopiado(false);
    setQr(null);
    QRCode.toDataURL(payload, { width: 320, margin: 2, errorCorrectionLevel: "M" })
      .then((url) => ativo && setQr(url))
      .catch(() => toast.error("Não foi possível gerar o QR Code."));
    return () => {
      ativo = false;
    };
  }, [open, payload]);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(payload);
      setCopiado(true);
      toast.success("Código PIX copiado");
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      toast.error("Não foi possível copiar. Selecione o código manualmente.");
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={variant} size={size} className={className}>
          <QrCode className="h-4 w-4 mr-2" /> {label}
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Pagar assinatura via PIX</DialogTitle>
          <DialogDescription>
            Escaneie o QR Code no app do seu banco ou use o código copia e cola.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-3">
          <p className="text-2xl font-bold">{money(valor)}</p>
          <div className="rounded-lg border border-border bg-white p-3">
            {qr ? (
              <img src={qr} alt="QR Code PIX da assinatura PatioFlow" className="h-56 w-56" />
            ) : (
              <div className="h-56 w-56 flex items-center justify-center text-sm text-muted-foreground">
                Gerando QR Code...
              </div>
            )}
          </div>
          <div className="text-center text-xs text-muted-foreground">
            <p>
              Chave PIX (CPF): <span className="font-medium text-foreground">{formatPixKey()}</span>
            </p>
            <p>Titular: {PIX_NOME_TITULAR}</p>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-medium text-muted-foreground">PIX copia e cola</label>
          <div className="flex gap-2">
            <input
              readOnly
              value={payload}
              aria-label="Código PIX copia e cola"
              className="flex-1 rounded-md border border-border bg-muted/40 px-2 py-2 text-xs font-mono truncate"
              onFocus={(e) => e.currentTarget.select()}
            />
            <Button type="button" variant="outline" size="icon" onClick={copiar} aria-label="Copiar código PIX">
              {copiado ? <Check className="h-4 w-4 text-status-ok" /> : <Copy className="h-4 w-4" />}
            </Button>
          </div>
        </div>

        <div className="rounded-lg border border-status-warn/40 bg-status-warn/10 p-3 text-xs text-muted-foreground space-y-2">
          <p className="flex items-center gap-1.5 font-medium text-foreground">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-status-warn" /> A liberação é feita pelo administrador
          </p>
          <p>
            Depois de pagar, envie o comprovante ao administrador da plataforma para que ele dê baixa e libere o seu
            acesso.
          </p>
          <Button asChild variant="outline" size="sm">
            <a href={comprovante} target="_blank" rel="noopener noreferrer">
              <MessageCircle className="h-3.5 w-3.5 mr-1.5" /> Enviar comprovante
            </a>
          </Button>
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          {qr && (
            <Button asChild variant="outline">
              <a href={qr} download={`pix-patioflow-${valor.toFixed(2)}.png`}>
                <Download className="h-4 w-4 mr-2" /> Baixar QR Code
              </a>
            </Button>
          )}
          <Button onClick={copiar} className="sm:w-auto">
            {copiado ? <Check className="h-4 w-4 mr-2" /> : <Copy className="h-4 w-4 mr-2" />} Copiar código
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
