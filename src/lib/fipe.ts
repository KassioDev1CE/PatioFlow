export type FipeTipo = "carros" | "motos" | "caminhoes";

export interface FipeMarca {
  codigo: string;
  nome: string;
}

export interface FipeModelo {
  codigo: string;
  nome: string;
}

export interface FipeAno {
  codigo: string;
  nome: string;
}

export const CORES_VEICULO = [
  "Branco",
  "Prata",
  "Preto",
  "Cinza",
  "Vermelho",
  "Azul",
  "Marrom",
  "Bege",
  "Verde",
  "Amarelo",
] as const;

const PARALLELUM_BASE = "https://parallelum.com.br/fipe/api/v1";
const BRASILAPI_BASE = "https://brasilapi.com.br/api/fipe";

export async function listarMarcasFipe(tipo: FipeTipo = "carros"): Promise<FipeMarca[]> {
  try {
    const resp = await fetch(`${PARALLELUM_BASE}/${tipo}/marcas`, {
      signal: AbortSignal.timeout(8000),
    });
    if (resp.ok) {
      const data = (await resp.json()) as Array<{ codigo: string | number; nome: string }>;
      return data.map((m) => ({ codigo: String(m.codigo), nome: m.nome }));
    }
  } catch {
    // Tenta fallback BrasilAPI
  }

  const fb = await fetch(`${BRASILAPI_BASE}/marcas/v1/${tipo}`, {
    signal: AbortSignal.timeout(8000),
  });
  if (!fb.ok) throw new Error("Não foi possível carregar marcas da Tabela FIPE.");
  const data = (await fb.json()) as Array<{ valor: string; nome: string }>;
  return data.map((m) => ({ codigo: String(m.valor), nome: m.nome }));
}

export async function listarModelosFipe(tipo: FipeTipo, marcaCodigo: string): Promise<FipeModelo[]> {
  try {
    const resp = await fetch(`${PARALLELUM_BASE}/${tipo}/marcas/${marcaCodigo}/modelos`, {
      signal: AbortSignal.timeout(8000),
    });
    if (resp.ok) {
      const data = (await resp.json()) as { modelos?: Array<{ codigo: string | number; nome: string }> };
      return (data.modelos ?? []).map((m) => ({ codigo: String(m.codigo), nome: m.nome }));
    }
  } catch {
    // Tenta fallback BrasilAPI
  }

  const fb = await fetch(`${BRASILAPI_BASE}/veiculos/v1/${tipo}/${marcaCodigo}`, {
    signal: AbortSignal.timeout(8000),
  });
  if (!fb.ok) throw new Error("Não foi possível carregar modelos da Tabela FIPE.");
  const data = (await fb.json()) as Array<{ modelo: string; valor?: string }>;
  return data.map((m, idx) => ({ codigo: String(m.valor ?? idx), nome: m.modelo }));
}

export async function listarAnosFipe(
  tipo: FipeTipo,
  marcaCodigo: string,
  modeloCodigo: string,
): Promise<FipeAno[]> {
  const resp = await fetch(`${PARALLELUM_BASE}/${tipo}/marcas/${marcaCodigo}/modelos/${modeloCodigo}/anos`, {
    signal: AbortSignal.timeout(8000),
  });
  if (!resp.ok) return [];
  const data = (await resp.json()) as Array<{ codigo: string; nome: string }>;
  return data.map((a) => ({ codigo: String(a.codigo), nome: a.nome }));
}

export function extractAnoNumberFromFipe(nomeAno: string): number | null {
  const match = nomeAno.match(/\b(19|20)\d{2}\b/);
  return match ? Number(match[0]) : null;
}
