// Helpers de mensageria: WhatsApp e link de pagamento (Pix "copia e cola" simples).

/** WhatsApp do administrador da plataforma, que recebe os comprovantes de pagamento. */
export const PLATFORM_ADMIN_WHATSAPP = "5588988718484";

function normalizePhone(raw: string | null | undefined): string {
  if (!raw) return "";
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  // Se não começar com código do país, assume Brasil (55).
  if (digits.length <= 11) return "55" + digits;
  return digits;
}

export function waLink(phone: string | null | undefined, message: string): string {
  const p = normalizePhone(phone);
  const text = encodeURIComponent(message);
  return p ? `https://wa.me/${p}?text=${text}` : `https://wa.me/?text=${text}`;
}

export function mailtoLink(email: string | null | undefined, subject: string, message: string): string {
  const params = new URLSearchParams({ subject, body: message });
  return `mailto:${email ?? ''}?${params.toString()}`;
}

export function msgOrcamento(params: { cliente: string; placa: string; total: number; link?: string }) {
  const linha = params.link ? `\nAcesse: ${params.link}` : "";
  return `Olá, ${params.cliente}! Segue o orçamento do veículo ${params.placa}: R$ ${params.total.toFixed(2)}. Podemos seguir?${linha}`;
}

export function msgCobranca(params: { cliente: string; placa: string; total: number; vencimento?: string | null }) {
  const venc = params.vencimento ? ` com vencimento em ${params.vencimento}` : "";
  return `Olá, ${params.cliente}! Lembrete amigável: sua cobrança do veículo ${params.placa} no valor de R$ ${params.total.toFixed(2)}${venc} está disponível. Qualquer dúvida, estamos à disposição.`;
}

export function msgLembrete(params: { cliente: string; placa: string }) {
  return `Olá, ${params.cliente}! Já se passaram alguns meses desde o último serviço no seu ${params.placa}. Que tal agendar uma revisão preventiva? 🚗🔧`;
}

/** Mensagem para envio do comprovante de pagamento da assinatura ao administrador. */
export function msgComprovante(params: { valor: number; oficina?: string | null }) {
  const de = params.oficina ? ` da oficina ${params.oficina}` : "";
  return `Olá! Sou responsável pela oficina${de} e acabei de pagar a assinatura do PatioFlow via PIX no valor de R$ ${params.valor.toFixed(2)}. Segue o comprovante.`;
}
