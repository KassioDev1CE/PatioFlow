import { supabase } from "@/integrations/supabase/client";
import { getOficinaId, isMissingBackendObject } from "@/lib/patio";

export type NfeModelo = "55" | "65";
export type NfeAmbiente = "homologacao" | "producao";
export type NfeStatus = "rascunho" | "autorizada" | "rejeitada" | "cancelada";
export type NfeOrigemTipo = "os" | "pdv" | "avulsa";

export const UF_IBGE_MAP: Record<string, string> = {
  RO: "11",
  AC: "12",
  AM: "13",
  RR: "14",
  PA: "15",
  AP: "16",
  TO: "17",
  MA: "21",
  PI: "22",
  CE: "23",
  RN: "24",
  PB: "25",
  PE: "26",
  AL: "27",
  SE: "28",
  BA: "29",
  MG: "31",
  ES: "32",
  RJ: "33",
  SP: "35",
  PR: "41",
  SC: "42",
  RS: "43",
  MS: "50",
  MT: "51",
  GO: "52",
  DF: "53",
};

export const UFS_BRASIL = Object.keys(UF_IBGE_MAP).sort();

export const FORMAS_PAGAMENTO_SEFAZ = [
  { code: "01", label: "Dinheiro" },
  { code: "03", label: "Cartão de Crédito" },
  { code: "04", label: "Cartão de Débito" },
  { code: "15", label: "Boleto Bancário" },
  { code: "17", label: "PIX" },
  { code: "18", label: "Transferência / Carteira Digital" },
  { code: "99", label: "Outros" },
] as const;

export function mapFormaPagamentoToSefaz(label?: string | null): string {
  const v = (label ?? "").toLowerCase();
  if (v.includes("dinheiro") || v.includes("espécie") || v.includes("especie")) return "01";
  if (v.includes("crédito") || v.includes("credito")) return "03";
  if (v.includes("débito") || v.includes("debito")) return "04";
  if (v.includes("boleto")) return "15";
  if (v.includes("pix")) return "17";
  if (v.includes("transfer")) return "18";
  return "99";
}

export function getFormaPagamentoLabel(code: string): string {
  return FORMAS_PAGAMENTO_SEFAZ.find((f) => f.code === code)?.label ?? "Outros";
}

export interface FiscalConfig {
  razao_social: string;
  nome_fantasia: string;
  cnpj: string;
  inscricao_estadual: string;
  inscricao_municipal: string;
  regime_tributario: 1 | 2 | 3 | 4;
  uf: string;
  codigo_uf_ibge: string;
  municipio: string;
  codigo_municipio_ibge: string;
  logradouro: string;
  numero: string;
  complemento: string;
  bairro: string;
  cep: string;
  telefone: string;
  ambiente: NfeAmbiente;
  serie_nfe: number;
  proximo_numero_nfe: number;
  serie_nfce: number;
  proximo_numero_nfce: number;
  csc_id: string;
  natureza_operacao_padrao: string;
  cfop_padrao: string;
  ncm_padrao: string;
  csosn_padrao: string;
  cst_padrao: string;
  source?: "cloud" | "local";
}

export interface NfeDestinatario {
  nome: string;
  documento: string; // CPF ou CNPJ somente dígitos (pode ser vazio em NFC-e)
  inscricao_estadual?: string;
  email?: string;
  telefone?: string;
  logradouro?: string;
  numero?: string;
  bairro?: string;
  municipio?: string;
  codigo_municipio_ibge?: string;
  uf?: string;
  cep?: string;
}

export interface NfeItem {
  codigo: string;
  descricao: string;
  ncm: string;
  cfop: string;
  unidade: string;
  quantidade: number;
  valor_unitario: number;
  desconto: number;
  csosn: string;
  cst: string;
}

export interface NotaFiscalRecord {
  id: string;
  oficina_id: string;
  origem_tipo: NfeOrigemTipo;
  origem_id?: string | null;
  modelo: NfeModelo;
  serie: number;
  numero: number;
  chave_acesso: string;
  protocolo?: string | null;
  ambiente: NfeAmbiente;
  status: NfeStatus;
  cstat?: string | null;
  motivo_status?: string | null;
  natureza_operacao: string;
  forma_pagamento_sefaz: string;
  emitente_json: Partial<FiscalConfig>;
  destinatario_json: NfeDestinatario;
  itens_json: NfeItem[];
  subtotal: number;
  desconto: number;
  total: number;
  xml_conteudo: string;
  xml_autorizado?: string | null;
  observacao?: string | null;
  justificativa_cancelamento?: string | null;
  created_at: string;
  updated_at?: string;
  source?: "cloud" | "local";
}

export const DEFAULT_FISCAL_CONFIG: FiscalConfig = {
  razao_social: "",
  nome_fantasia: "",
  cnpj: "",
  inscricao_estadual: "ISENTO",
  inscricao_municipal: "",
  regime_tributario: 1,
  uf: "CE",
  codigo_uf_ibge: "23",
  municipio: "",
  codigo_municipio_ibge: "",
  logradouro: "",
  numero: "S/N",
  complemento: "",
  bairro: "",
  cep: "",
  telefone: "",
  ambiente: "homologacao",
  serie_nfe: 1,
  proximo_numero_nfe: 1,
  serie_nfce: 1,
  proximo_numero_nfce: 1,
  csc_id: "",
  natureza_operacao_padrao: "VENDA DE MERCADORIA",
  cfop_padrao: "5102",
  ncm_padrao: "87089990",
  csosn_padrao: "102",
  cst_padrao: "00",
};

export function onlyDigits(v?: string | null): string {
  return String(v ?? "").replace(/\D/g, "");
}

export function formatChaveAcesso(chave: string): string {
  return onlyDigits(chave)
    .replace(/(.{4})/g, "$1 ")
    .trim();
}

export function formatCpfCnpj(value?: string | null): string {
  const d = onlyDigits(value);
  if (d.length === 11) {
    return d.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, "$1.$2.$3-$4");
  }
  if (d.length === 14) {
    return d.replace(/(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})/, "$1.$2.$3/$4-$5");
  }
  return value ?? "";
}

export function isValidCpfCnpj(value?: string | null): boolean {
  const d = onlyDigits(value);
  if (d.length === 11) {
    if (/^(\d)\1{10}$/.test(d)) return false;
    let sum = 0;
    for (let i = 0; i < 9; i++) sum += Number(d[i]) * (10 - i);
    let r = (sum * 10) % 11;
    if (r === 10) r = 0;
    if (r !== Number(d[9])) return false;
    sum = 0;
    for (let i = 0; i < 10; i++) sum += Number(d[i]) * (11 - i);
    r = (sum * 10) % 11;
    if (r === 10) r = 0;
    return r === Number(d[10]);
  }
  if (d.length === 14) {
    if (/^(\d)\1{13}$/.test(d)) return false;
    const calc = (len: number) => {
      let sum = 0;
      let pos = len - 7;
      for (let i = len; i >= 1; i--) {
        sum += Number(d[len - i]) * pos--;
        if (pos < 2) pos = 9;
      }
      const res = sum % 11;
      return res < 2 ? 0 : 11 - res;
    };
    return calc(12) === Number(d[12]) && calc(13) === Number(d[13]);
  }
  return false;
}

/** Calcula o dígito verificador (cDV) Módulo 11 dos 43 primeiros dígitos da Chave de Acesso SEFAZ. */
export function calcChaveDv(chave43: string): string {
  const digits = onlyDigits(chave43).padStart(43, "0").slice(0, 43);
  let peso = 2;
  let soma = 0;
  for (let i = digits.length - 1; i >= 0; i--) {
    soma += Number(digits[i]) * peso;
    peso = peso === 9 ? 2 : peso + 1;
  }
  const resto = soma % 11;
  const dv = resto === 0 || resto === 1 ? 0 : 11 - resto;
  return String(dv);
}

/** Gera a Chave de Acesso NF-e/NFC-e (44 dígitos) no padrão oficial SEFAZ 4.00. */
export function buildChaveAcesso(params: {
  cUF: string;
  dataEmissao: Date;
  cnpj: string;
  modelo: NfeModelo;
  serie: number;
  numero: number;
  tpEmis?: string;
  cNF?: string;
}): { chave: string; cNF: string; cDV: string } {
  const cUF = onlyDigits(params.cUF).padStart(2, "0").slice(0, 2);
  const yy = String(params.dataEmissao.getFullYear()).slice(-2);
  const mm = String(params.dataEmissao.getMonth() + 1).padStart(2, "0");
  const aamm = `${yy}${mm}`;
  const cnpj = onlyDigits(params.cnpj).padStart(14, "0").slice(0, 14);
  const mod = params.modelo;
  const serie = String(params.serie).padStart(3, "0").slice(-3);
  const nNF = String(params.numero).padStart(9, "0").slice(-9);
  const tpEmis = (params.tpEmis ?? "1").slice(0, 1);
  const cNF = params.cNF
    ? onlyDigits(params.cNF).padStart(8, "0").slice(-8)
    : String(Math.floor(10000000 + Math.random() * 89999999));

  const base43 = `${cUF}${aamm}${cnpj}${mod}${serie}${nNF}${tpEmis}${cNF}`;
  const cDV = calcChaveDv(base43);
  return { chave: `${base43}${cDV}`, cNF, cDV };
}

function escapeXml(value?: string | number | null): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;")
    .trim();
}

function formatDhEmi(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  // America/Sao_Paulo (-03:00)
  const sp = new Date(date.toLocaleString("en-US", { timeZone: "America/Sao_Paulo" }));
  return `${sp.getFullYear()}-${pad(sp.getMonth() + 1)}-${pad(sp.getDate())}T${pad(sp.getHours())}:${pad(sp.getMinutes())}:${pad(sp.getSeconds())}-03:00`;
}

function dec(value: number, places = 2): string {
  return (Number.isFinite(value) ? value : 0).toFixed(places);
}

/**
 * Gera o XML NF-e / NFC-e no layout oficial SEFAZ 4.00 compatível com nfephp-org/sped-nfe.
 * Observação: a assinatura digital (<Signature>) e o protocolo (<protNFe>) são aplicados pelo microserviço PHP sped-nfe.
 */
export function buildNfeXml400(params: {
  config: FiscalConfig;
  modelo: NfeModelo;
  serie: number;
  numero: number;
  ambiente: NfeAmbiente;
  naturezaOperacao: string;
  formaPagamentoSefaz: string;
  destinatario: NfeDestinatario;
  itens: NfeItem[];
  observacao?: string | null;
  dataEmissao?: Date;
}): { xml: string; chave: string; subtotal: number; desconto: number; total: number } {
  const dataEmissao = params.dataEmissao ?? new Date();
  const cUF = onlyDigits(params.config.codigo_uf_ibge || UF_IBGE_MAP[params.config.uf] || "23").padStart(2, "0");
  const cMunFG = onlyDigits(params.config.codigo_municipio_ibge || `${cUF}04400`).padStart(7, "0").slice(0, 7);
  const { chave, cNF, cDV } = buildChaveAcesso({
    cUF,
    dataEmissao,
    cnpj: params.config.cnpj,
    modelo: params.modelo,
    serie: params.serie,
    numero: params.numero,
  });

  const tpAmb = params.ambiente === "producao" ? "1" : "2";
  const tpImp = params.modelo === "65" ? "4" : "1";
  const indPres = params.modelo === "65" ? "1" : "1";
  const isSimples = params.config.regime_tributario !== 3;
  const dhEmi = formatDhEmi(dataEmissao);

  const cnpjEmit = onlyDigits(params.config.cnpj).padStart(14, "0").slice(0, 14);
  const ieEmit = onlyDigits(params.config.inscricao_estadual) || "ISENTO";
  const cepEmit = onlyDigits(params.config.cep).padStart(8, "0").slice(0, 8);
  const foneEmit = onlyDigits(params.config.telefone);

  const docDest = onlyDigits(params.destinatario.documento);
  const xNomeDest =
    tpAmb === "2" && params.modelo === "55"
      ? "NF-E EMITIDA EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL"
      : params.destinatario.nome || "CONSUMIDOR FINAL";

  let subtotal = 0;
  let totalDesc = 0;

  const detXml = params.itens
    .map((item, idx) => {
      const qCom = Math.max(0.0001, Number(item.quantidade || 1));
      const vUnCom = Math.max(0, Number(item.valor_unitario || 0));
      const vProd = qCom * vUnCom;
      const vDesc = Math.min(vProd, Math.max(0, Number(item.desconto || 0)));
      subtotal += vProd;
      totalDesc += vDesc;

      const ncm = onlyDigits(item.ncm || params.config.ncm_padrao || "87089990").padStart(8, "0").slice(0, 8);
      const cfop = onlyDigits(item.cfop || params.config.cfop_padrao || "5102").padStart(4, "0").slice(0, 4);
      const uCom = (item.unidade || "UN").toUpperCase().slice(0, 6);
      const csosn = onlyDigits(item.csosn || params.config.csosn_padrao || "102").slice(0, 3);
      const cst = onlyDigits(item.cst || params.config.cst_padrao || "00").padStart(2, "0").slice(0, 2);

      const icmsXml = isSimples
        ? `<ICMS><ICMSSN102><orig>0</orig><CSOSN>${escapeXml(csosn)}</CSOSN></ICMSSN102></ICMS>`
        : `<ICMS><ICMS00><orig>0</orig><CST>${escapeXml(cst)}</CST><modBC>3</modBC><vBC>${dec(vProd - vDesc)}</vBC><pICMS>0.00</pICMS><vICMS>0.00</vICMS></ICMS00></ICMS>`;

      const pisXml = `<PIS><PISOutr><CST>49</CST><vBC>0.00</vBC><pPIS>0.00</pPIS><vPIS>0.00</vPIS></PISOutr></PIS>`;
      const cofinsXml = `<COFINS><COFINSOutr><CST>49</CST><vBC>0.00</vBC><pCOFINS>0.00</pCOFINS><vCOFINS>0.00</vCOFINS></COFINSOutr></COFINS>`;

      return `    <det nItem="${idx + 1}">
      <prod>
        <cProd>${escapeXml(item.codigo || String(idx + 1))}</cProd>
        <cEAN>SEM GTIN</cEAN>
        <xProd>${escapeXml(item.descricao || "Produto/Peça Automotiva")}</xProd>
        <NCM>${escapeXml(ncm)}</NCM>
        <CFOP>${escapeXml(cfop)}</CFOP>
        <uCom>${escapeXml(uCom)}</uCom>
        <qCom>${dec(qCom, 4)}</qCom>
        <vUnCom>${dec(vUnCom, 4)}</vUnCom>
        <vProd>${dec(vProd)}</vProd>
        <cEANTrib>SEM GTIN</cEANTrib>
        <uTrib>${escapeXml(uCom)}</uTrib>
        <qTrib>${dec(qCom, 4)}</qTrib>
        <vUnTrib>${dec(vUnCom, 4)}</vUnTrib>${vDesc > 0 ? `\n        <vDesc>${dec(vDesc)}</vDesc>` : ""}
        <indTot>1</indTot>
      </prod>
      <imposto>
        ${icmsXml}
        ${pisXml}
        ${cofinsXml}
      </imposto>
    </det>`;
    })
    .join("\n");

  const total = Math.max(0, subtotal - totalDesc);

  const hasDestBlock = params.modelo === "55" || docDest.length === 11 || docDest.length === 14;
  let destXml = "";
  if (hasDestBlock) {
    const idTag =
      docDest.length === 14
        ? `<CNPJ>${docDest}</CNPJ>`
        : docDest.length === 11
          ? `<CPF>${docDest}</CPF>`
          : `<idEstrangeiro>000000000</idEstrangeiro>`;
    const hasEnd = Boolean(params.destinatario.logradouro && params.destinatario.municipio && params.destinatario.uf);
    const enderDestXml = hasEnd
      ? `
      <enderDest>
        <xLgr>${escapeXml(params.destinatario.logradouro)}</xLgr>
        <nro>${escapeXml(params.destinatario.numero || "S/N")}</nro>
        <xBairro>${escapeXml(params.destinatario.bairro || "CENTRO")}</xBairro>
        <cMun>${escapeXml(onlyDigits(params.destinatario.codigo_municipio_ibge || cMunFG).padStart(7, "0"))}</cMun>
        <xMun>${escapeXml(params.destinatario.municipio)}</xMun>
        <UF>${escapeXml((params.destinatario.uf || params.config.uf).toUpperCase().slice(0, 2))}</UF>
        <CEP>${escapeXml(onlyDigits(params.destinatario.cep || params.config.cep).padStart(8, "0"))}</CEP>
        <cPais>1058</cPais>
        <xPais>BRASIL</xPais>${params.destinatario.telefone ? `\n        <fone>${escapeXml(onlyDigits(params.destinatario.telefone))}</fone>` : ""}
      </enderDest>`
      : "";
    const ieDest = onlyDigits(params.destinatario.inscricao_estadual);
    const indIEDest = ieDest ? "1" : "9";

    destXml = `
    <dest>
      ${idTag}
      <xNome>${escapeXml(xNomeDest)}</xNome>${enderDestXml}
      <indIEDest>${indIEDest}</indIEDest>${ieDest ? `\n      <IE>${escapeXml(ieDest)}</IE>` : ""}${params.destinatario.email ? `\n      <email>${escapeXml(params.destinatario.email)}</email>` : ""}
    </dest>`;
  }

  const infCpl = [
    params.observacao?.trim(),
    "Documento gerado pelo PatioFlow em layout SEFAZ 4.00 (compativel com nfephp-org/sped-nfe).",
  ]
    .filter(Boolean)
    .join(" | ");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<NFe xmlns="http://www.portalfiscal.inf.br/nfe">
  <infNFe Id="NFe${chave}" versao="4.00">
    <ide>
      <cUF>${cUF}</cUF>
      <cNF>${cNF}</cNF>
      <natOp>${escapeXml(params.naturezaOperacao || params.config.natureza_operacao_padrao)}</natOp>
      <mod>${params.modelo}</mod>
      <serie>${params.serie}</serie>
      <nNF>${params.numero}</nNF>
      <dhEmi>${dhEmi}</dhEmi>
      <tpNF>1</tpNF>
      <idDest>1</idDest>
      <cMunFG>${cMunFG}</cMunFG>
      <tpImp>${tpImp}</tpImp>
      <tpEmis>1</tpEmis>
      <cDV>${cDV}</cDV>
      <tpAmb>${tpAmb}</tpAmb>
      <finNFe>1</finNFe>
      <indFinal>1</indFinal>
      <indPres>${indPres}</indPres>
      <procEmi>0</procEmi>
      <verProc>PatioFlow-1.0-sped-nfe</verProc>
    </ide>
    <emit>
      <CNPJ>${cnpjEmit}</CNPJ>
      <xNome>${escapeXml(params.config.razao_social || params.config.nome_fantasia || "OFICINA EMITENTE")}</xNome>${params.config.nome_fantasia ? `\n      <xFant>${escapeXml(params.config.nome_fantasia)}</xFant>` : ""}
      <enderEmit>
        <xLgr>${escapeXml(params.config.logradouro || "NAO INFORMADO")}</xLgr>
        <nro>${escapeXml(params.config.numero || "S/N")}</nro>${params.config.complemento ? `\n        <xCpl>${escapeXml(params.config.complemento)}</xCpl>` : ""}
        <xBairro>${escapeXml(params.config.bairro || "CENTRO")}</xBairro>
        <cMun>${cMunFG}</cMun>
        <xMun>${escapeXml(params.config.municipio || "NAO INFORMADO")}</xMun>
        <UF>${escapeXml((params.config.uf || "CE").toUpperCase().slice(0, 2))}</UF>
        <CEP>${cepEmit}</CEP>
        <cPais>1058</cPais>
        <xPais>BRASIL</xPais>${foneEmit ? `\n        <fone>${foneEmit}</fone>` : ""}
      </enderEmit>
      <IE>${escapeXml(ieEmit)}</IE>${params.config.inscricao_municipal ? `\n      <IM>${escapeXml(params.config.inscricao_municipal)}</IM>` : ""}
      <CRT>${params.config.regime_tributario}</CRT>
    </emit>${destXml}
${detXml}
    <total>
      <ICMSTot>
        <vBC>0.00</vBC>
        <vICMS>0.00</vICMS>
        <vICMSDeson>0.00</vICMSDeson>
        <vFCP>0.00</vFCP>
        <vBCST>0.00</vBCST>
        <vST>0.00</vST>
        <vFCPST>0.00</vFCPST>
        <vFCPSTRet>0.00</vFCPSTRet>
        <vProd>${dec(subtotal)}</vProd>
        <vFrete>0.00</vFrete>
        <vSeg>0.00</vSeg>
        <vDesc>${dec(totalDesc)}</vDesc>
        <vII>0.00</vII>
        <vIPI>0.00</vIPI>
        <vIPIDevol>0.00</vIPIDevol>
        <vPIS>0.00</vPIS>
        <vCOFINS>0.00</vCOFINS>
        <vOutro>0.00</vOutro>
        <vNF>${dec(total)}</vNF>
      </ICMSTot>
    </total>
    <transp>
      <modFrete>9</modFrete>
    </transp>
    <pag>
      <detPag>
        <indPag>0</indPag>
        <tPag>${escapeXml(params.formaPagamentoSefaz || "17")}</tPag>
        <vPag>${dec(total)}</vPag>
      </detPag>
    </pag>
    <infAdic>
      <infCpl>${escapeXml(infCpl)}</infCpl>
    </infAdic>
  </infNFe>
</NFe>`;

  return { xml, chave, subtotal, desconto: totalDesc, total };
}

// ==================== Persistência (Supabase + Fallback localStorage) ====================

function localConfigKey(oficinaId: string) {
  return `patioflow-fiscal-config-${oficinaId}`;
}

function localNotasKey(oficinaId: string) {
  return `patioflow-notas-fiscais-${oficinaId}`;
}

function readLocalJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeLocalJson<T>(key: string, value: T) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignora erros de quota/acesso ao localStorage
  }
}

export async function carregarConfigFiscal(): Promise<{ cloudReady: boolean; config: FiscalConfig }> {
  const oficinaId = await getOficinaId();
  const { data, error } = await (supabase as any)
    .from("oficina_fiscal_config")
    .select("*")
    .eq("oficina_id", oficinaId)
    .maybeSingle();

  if (error) {
    if (isMissingBackendObject(error)) {
      const local = readLocalJson<Partial<FiscalConfig>>(localConfigKey(oficinaId), {});
      return { cloudReady: false, config: { ...DEFAULT_FISCAL_CONFIG, ...local, source: "local" } };
    }
    throw error;
  }

  if (!data) {
    return { cloudReady: true, config: { ...DEFAULT_FISCAL_CONFIG, source: "cloud" } };
  }

  return {
    cloudReady: true,
    config: {
      ...DEFAULT_FISCAL_CONFIG,
      ...data,
      regime_tributario: Number(data.regime_tributario || 1) as 1 | 2 | 3 | 4,
      serie_nfe: Number(data.serie_nfe || 1),
      proximo_numero_nfe: Number(data.proximo_numero_nfe || 1),
      serie_nfce: Number(data.serie_nfce || 1),
      proximo_numero_nfce: Number(data.proximo_numero_nfce || 1),
      source: "cloud",
    },
  };
}

export async function salvarConfigFiscal(config: FiscalConfig): Promise<{ persistedInCloud: boolean }> {
  const oficinaId = await getOficinaId();
  const payload = {
    oficina_id: oficinaId,
    razao_social: config.razao_social.trim(),
    nome_fantasia: config.nome_fantasia.trim() || null,
    cnpj: onlyDigits(config.cnpj),
    inscricao_estadual: config.inscricao_estadual.trim() || "ISENTO",
    inscricao_municipal: config.inscricao_municipal.trim() || null,
    regime_tributario: config.regime_tributario,
    uf: config.uf.toUpperCase(),
    codigo_uf_ibge: UF_IBGE_MAP[config.uf.toUpperCase()] ?? config.codigo_uf_ibge,
    municipio: config.municipio.trim(),
    codigo_municipio_ibge: onlyDigits(config.codigo_municipio_ibge),
    logradouro: config.logradouro.trim(),
    numero: config.numero.trim() || "S/N",
    complemento: config.complemento.trim() || null,
    bairro: config.bairro.trim(),
    cep: onlyDigits(config.cep),
    telefone: onlyDigits(config.telefone) || null,
    ambiente: config.ambiente,
    serie_nfe: Math.max(1, Number(config.serie_nfe || 1)),
    proximo_numero_nfe: Math.max(1, Number(config.proximo_numero_nfe || 1)),
    serie_nfce: Math.max(1, Number(config.serie_nfce || 1)),
    proximo_numero_nfce: Math.max(1, Number(config.proximo_numero_nfce || 1)),
    csc_id: config.csc_id.trim() || null,
    natureza_operacao_padrao: config.natureza_operacao_padrao.trim() || "VENDA DE MERCADORIA",
    cfop_padrao: onlyDigits(config.cfop_padrao) || "5102",
    ncm_padrao: onlyDigits(config.ncm_padrao) || "87089990",
    csosn_padrao: onlyDigits(config.csosn_padrao) || "102",
    cst_padrao: onlyDigits(config.cst_padrao) || "00",
    updated_at: new Date().toISOString(),
  };

  const { error } = await (supabase as any)
    .from("oficina_fiscal_config")
    .upsert(payload, { onConflict: "oficina_id" });

  if (error) {
    if (isMissingBackendObject(error)) {
      writeLocalJson(localConfigKey(oficinaId), { ...config, codigo_uf_ibge: payload.codigo_uf_ibge });
      return { persistedInCloud: false };
    }
    throw error;
  }

  return { persistedInCloud: true };
}

export async function listarNotasFiscais(): Promise<{ cloudReady: boolean; notas: NotaFiscalRecord[] }> {
  const oficinaId = await getOficinaId();
  const { data, error } = await (supabase as any)
    .from("notas_fiscais")
    .select("*")
    .eq("oficina_id", oficinaId)
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    if (isMissingBackendObject(error)) {
      const local = readLocalJson<NotaFiscalRecord[]>(localNotasKey(oficinaId), []);
      return { cloudReady: false, notas: local };
    }
    throw error;
  }

  return {
    cloudReady: true,
    notas: (data ?? []).map((row: any) => ({
      ...row,
      subtotal: Number(row.subtotal ?? 0),
      desconto: Number(row.desconto ?? 0),
      total: Number(row.total ?? 0),
      source: "cloud",
    })),
  };
}

export async function salvarNotaFiscal(nota: Omit<NotaFiscalRecord, "id" | "oficina_id" | "created_at" | "source">): Promise<{
  nota: NotaFiscalRecord;
  persistedInCloud: boolean;
}> {
  const oficinaId = await getOficinaId();
  const { data: userRes } = await supabase.auth.getUser();

  const { data, error } = await (supabase as any)
    .from("notas_fiscais")
    .insert({
      oficina_id: oficinaId,
      origem_tipo: nota.origem_tipo,
      origem_id: nota.origem_id ?? null,
      modelo: nota.modelo,
      serie: nota.serie,
      numero: nota.numero,
      chave_acesso: nota.chave_acesso,
      protocolo: nota.protocolo ?? null,
      ambiente: nota.ambiente,
      status: nota.status,
      cstat: nota.cstat ?? null,
      motivo_status: nota.motivo_status ?? null,
      natureza_operacao: nota.natureza_operacao,
      forma_pagamento_sefaz: nota.forma_pagamento_sefaz,
      emitente_json: nota.emitente_json,
      destinatario_json: nota.destinatario_json,
      itens_json: nota.itens_json,
      subtotal: nota.subtotal,
      desconto: nota.desconto,
      total: nota.total,
      xml_conteudo: nota.xml_conteudo,
      xml_autorizado: nota.xml_autorizado ?? null,
      observacao: nota.observacao ?? null,
      emitido_por: userRes.user?.id ?? null,
    })
    .select("*")
    .single();

  if (error) {
    if (isMissingBackendObject(error)) {
      const localRecord: NotaFiscalRecord = {
        ...nota,
        id: crypto.randomUUID(),
        oficina_id: oficinaId,
        created_at: new Date().toISOString(),
        source: "local",
      };
      const prev = readLocalJson<NotaFiscalRecord[]>(localNotasKey(oficinaId), []);
      writeLocalJson(localNotasKey(oficinaId), [localRecord, ...prev].slice(0, 200));
      return { nota: localRecord, persistedInCloud: false };
    }
    throw error;
  }

  return {
    nota: {
      ...data,
      subtotal: Number(data.subtotal ?? 0),
      desconto: Number(data.desconto ?? 0),
      total: Number(data.total ?? 0),
      source: "cloud",
    },
    persistedInCloud: true,
  };
}

export async function atualizarNotaFiscal(
  nota: NotaFiscalRecord,
  patch: Partial<
    Pick<
      NotaFiscalRecord,
      | "modelo"
      | "ambiente"
      | "status"
      | "protocolo"
      | "cstat"
      | "motivo_status"
      | "natureza_operacao"
      | "forma_pagamento_sefaz"
      | "destinatario_json"
      | "itens_json"
      | "subtotal"
      | "desconto"
      | "total"
      | "xml_conteudo"
      | "xml_autorizado"
      | "observacao"
      | "chave_acesso"
      | "justificativa_cancelamento"
    >
  >,
): Promise<NotaFiscalRecord> {
  const oficinaId = await getOficinaId();
  const updatedAt = new Date().toISOString();
  if (nota.source === "local") {
    const updated: NotaFiscalRecord = { ...nota, ...patch, updated_at: updatedAt };
    const prev = readLocalJson<NotaFiscalRecord[]>(localNotasKey(oficinaId), []);
    writeLocalJson(
      localNotasKey(oficinaId),
      prev.map((n) => (n.id === nota.id ? updated : n)),
    );
    return updated;
  }

  const { data, error } = await (supabase as any)
    .from("notas_fiscais")
    .update({ ...patch, updated_at: updatedAt })
    .eq("id", nota.id)
    .select("*")
    .single();
  if (error) throw error;
  return {
    ...nota,
    ...data,
    subtotal: Number(data.subtotal ?? 0),
    desconto: Number(data.desconto ?? 0),
    total: Number(data.total ?? 0),
    source: "cloud",
  };
}

export async function excluirNotaFiscalRascunho(nota: NotaFiscalRecord): Promise<void> {
  const oficinaId = await getOficinaId();
  if (nota.status !== "rascunho" && nota.status !== "rejeitada") {
    throw new Error("Apenas notas em rascunho ou rejeitadas podem ser excluídas. Para notas autorizadas, use Cancelamento.");
  }
  if (nota.source === "local") {
    const prev = readLocalJson<NotaFiscalRecord[]>(localNotasKey(oficinaId), []);
    writeLocalJson(localNotasKey(oficinaId), prev.filter((n) => n.id !== nota.id));
    return;
  }
  const { error } = await (supabase as any).from("notas_fiscais").delete().eq("id", nota.id);
  if (error) throw error;
}

export function downloadXmlFile(filename: string, xml: string) {
  const blob = new Blob([xml], { type: "application/xml;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
