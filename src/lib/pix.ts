// Gerador de "PIX Copia e Cola" / BR Code (EMV QRCPS-MPM) para cobrança da assinatura.
// Gera o payload estático do Banco Central a partir da chave PIX, do titular e de um valor.

/** Chave PIX (CPF) que recebe os pagamentos da assinatura. */
export const PIX_KEY = "08822623355";
/** Nome do titular da chave PIX. */
export const PIX_NOME_TITULAR = "Jose Kassio Murilo Feitosa de Oliveira";
/** Cidade do titular (campo obrigatório do BR Code, máx. 15 caracteres). */
export const PIX_CIDADE = "Araripe";
/** Valor mensal da assinatura da plataforma. */
export const PIX_VALOR_ASSINATURA = 89.9;

/** Formata a chave CPF para exibição (088.226.233-55). */
export function formatPixKey(key: string = PIX_KEY): string {
  const d = key.replace(/\D/g, "");
  if (d.length !== 11) return key;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

// Monta um campo no formato TLV (ID de 2 dígitos + tamanho de 2 dígitos + valor).
function tlv(id: string, value: string): string {
  return `${id}${value.length.toString().padStart(2, "0")}${value}`;
}

// Normaliza texto para o padrão do BR Code: sem acentos, maiúsculas, tamanho máximo.
function normalizar(value: string, max: number): string {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 ]/g, "")
    .toUpperCase()
    .trim()
    .slice(0, max);
}

// CRC16/CCITT-FALSE exigido pela spec do BR Code.
function crc16(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i++) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let j = 0; j < 8; j++) {
      crc = crc & 0x8000 ? ((crc << 1) ^ 0x1021) & 0xffff : (crc << 1) & 0xffff;
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

/** Gera o payload "PIX Copia e Cola" (BR Code) para o valor informado. */
export function buildPixPayload(valor: number = PIX_VALOR_ASSINATURA): string {
  const merchantAccount = tlv("26", tlv("00", "br.gov.bcb.pix") + tlv("01", PIX_KEY));
  const payload =
    tlv("00", "01") +
    merchantAccount +
    tlv("52", "0000") +
    tlv("53", "986") +
    tlv("54", valor.toFixed(2)) +
    tlv("58", "BR") +
    tlv("59", normalizar(PIX_NOME_TITULAR, 25)) +
    tlv("60", normalizar(PIX_CIDADE, 15)) +
    tlv("62", tlv("05", "***"));
  return payload + "6304" + crc16(payload + "6304");
}
