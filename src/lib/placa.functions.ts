import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const PlacaInput = z.object({
  placa: z
    .string()
    .transform((v) => v.trim().toUpperCase().replace(/[^A-Z0-9]/g, ""))
    .refine((v) => /^[A-Z]{3}[0-9][A-Z0-9][0-9]{2}$/.test(v), "Placa inválida"),
});

export interface PlacaLookupResult {
  found: boolean;
  configured: boolean;
  marca?: string;
  modelo?: string;
  ano?: number | null;
  cor?: string;
  combustivel?: string;
  municipio?: string;
  uf?: string;
  fonte?: "api" | "nao_configurada" | "nao_encontrada";
  provider?: string;
  message?: string;
}

function normalizeYear(raw: unknown): number | null {
  if (raw == null) return null;
  const digits = String(raw).replace(/\D/g, "");
  if (digits.length >= 4) {
    const y = Number(digits.slice(-4));
    if (y >= 1950 && y <= 2035) return y;
  }
  return null;
}

function titleCase(raw: unknown): string {
  const s = String(raw ?? "").trim();
  if (!s) return "";
  return s
    .toLowerCase()
    .split(/\s+/)
    .map((w) => (w.length <= 2 ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

function extractVehicleFields(payload: any): {
  marca: string;
  modelo: string;
  ano: number | null;
  cor: string;
  combustivel?: string;
  municipio?: string;
  uf?: string;
} | null {
  if (!payload || typeof payload !== "object") return null;

  // Suporta formatos: WDAPI2 v3 (basico.dados) / legado, APIBrasil, PlacaFipe e JSON genérico
  const basicoDados =
    payload.basico?.dados && typeof payload.basico.dados === "object"
      ? payload.basico.dados
      : null;
  const info =
    basicoDados ??
    payload.informacoes_veiculo ??
    payload.response?.extra ??
    payload.response ??
    payload.dados ??
    payload.data ??
    payload;
  const merged = {
    ...(payload.response && typeof payload.response === "object" ? payload.response : {}),
    ...(payload.dados && typeof payload.dados === "object" ? payload.dados : {}),
    ...(basicoDados ?? {}),
    ...(info && typeof info === "object" ? info : {}),
    ...(info?.extra && typeof info.extra === "object" ? info.extra : {}),
  };

  const marca = titleCase(merged.marca ?? merged.MARCA ?? merged.brand ?? "");
  const modelo = String(
    merged.modelo ?? merged.MODELO ?? merged.submodelo ?? merged.versao ?? merged.model ?? "",
  ).trim();
  const ano = normalizeYear(
    merged.anoModelo ??
      merged.ano_modelo ??
      merged.ano ??
      merged.ANO ??
      merged.anoFabricacao ??
      merged.ano_fabricacao ??
      merged.year,
  );
  const cor = titleCase(merged.cor ?? merged.COR ?? merged.color ?? "");
  const combustivel = titleCase(merged.combustivel ?? merged.COMBUSTIVEL ?? "");
  const municipio = titleCase(merged.municipio ?? merged.MUNICIPIO ?? "");
  const uf = String(merged.uf ?? merged.UF ?? "")
    .trim()
    .toUpperCase()
    .slice(0, 2);

  if (!marca && !modelo && !ano && !cor) return null;
  return {
    marca,
    modelo,
    ano,
    cor,
    combustivel: combustivel || undefined,
    municipio: municipio || undefined,
    uf: uf || undefined,
  };
}

export const verificarApiPlaca = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const token = process.env.PLACA_API_TOKEN?.trim();
    const customUrl = process.env.PLACA_API_URL?.trim();
    const provider = (process.env.PLACA_API_PROVIDER?.trim() || "wdapi2").toLowerCase();
    return {
      configured: Boolean(token || customUrl),
      provider: customUrl ? "custom" : provider,
    };
  });

/**
 * Consulta externa nacional de qualquer placa brasileira (executada SOMENTE no servidor).
 * Provedores suportados via Secrets:
 *  - wdapi2 (padrão — apiplacas.com.br v3 com fallback legado): PLACA_API_TOKEN
 *  - placafipe (placafipe.com.br): PLACA_API_PROVIDER=placafipe + PLACA_API_TOKEN
 *  - apibrasil (apibrasil.io): PLACA_API_PROVIDER=apibrasil + PLACA_API_TOKEN + APIBRASIL_DEVICE_TOKEN
 *  - custom: PLACA_API_URL (com "{placa}") + PLACA_API_TOKEN opcional
 */
export const consultarPlacaVeiculo = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => PlacaInput.parse(d))
  .handler(async ({ data }): Promise<PlacaLookupResult> => {
    const token = process.env.PLACA_API_TOKEN?.trim();
    const customUrl = process.env.PLACA_API_URL?.trim();
    const provider = (process.env.PLACA_API_PROVIDER?.trim() || "wdapi2").toLowerCase();
    const deviceToken = process.env.APIBRASIL_DEVICE_TOKEN?.trim();

    if (!token && !customUrl) {
      return {
        found: false,
        configured: false,
        provider: customUrl ? "custom" : provider,
        fonte: "nao_configurada",
        message:
          "Consulta nacional ainda não ativada: adicione PLACA_API_TOKEN no painel Secrets (wdapi2/apiplacas, placafipe ou apibrasil) para preencher qualquer placa do Brasil automaticamente.",
      };
    }

    try {
      let resp: Response;
      if (customUrl) {
        const url = customUrl.includes("{placa}")
          ? customUrl.replace("{placa}", data.placa)
          : `${customUrl.replace(/\/$/, "")}/${data.placa}`;
        resp = await fetch(url, {
          headers: token
            ? { Authorization: `Bearer ${token}`, Accept: "application/json" }
            : { Accept: "application/json" },
          signal: AbortSignal.timeout(9000),
        });
      } else if (provider === "apibrasil") {
        resp = await fetch("https://gateway.apibrasil.io/api/v2/vehicles/dados", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            Authorization: `Bearer ${token}`,
            ...(deviceToken ? { DeviceToken: deviceToken } : {}),
          },
          body: JSON.stringify({ placa: data.placa }),
          signal: AbortSignal.timeout(10000),
        });
      } else if (provider === "placafipe") {
        resp = await fetch(`https://api.placafipe.com.br/getplaca/${data.placa}/${token}`, {
          method: "GET",
          headers: { Accept: "application/json" },
          signal: AbortSignal.timeout(9000),
        });
      } else {
        // Padrão: WDAPI2 / apiplacas.com.br v3 com fallback legado
        resp = await fetch(`https://wdapi2.com.br/v3/basico/${data.placa}`, {
          method: "GET",
          headers: {
            Authorization: `Bearer ${token}`,
            Accept: "application/json",
          },
          signal: AbortSignal.timeout(9000),
        });
        if (resp.status === 401 || resp.status === 404) {
          resp = await fetch(`https://wdapi2.com.br/consulta/${data.placa}/${token}`, {
            method: "GET",
            headers: { Accept: "application/json" },
            signal: AbortSignal.timeout(9000),
          });
        }
      }

      if (!resp.ok) {
        return {
          found: false,
          configured: true,
          provider: customUrl ? "custom" : provider,
          fonte: "nao_encontrada",
          message:
            resp.status === 401 || resp.status === 403
              ? "Token da API de placas inválido ou sem saldo. Verifique PLACA_API_TOKEN nos Secrets."
              : `Consulta nacional retornou HTTP ${resp.status}. Você pode preencher manualmente.`,
        };
      }

      const json = await resp.json().catch(() => null);
      if (json?.error === true || json?.basico?.error === true) {
        const apiMsg =
          typeof json?.message === "string" && json.message.trim()
            ? json.message.trim()
            : typeof json?.basico?.message === "string" && json.basico.message.trim()
              ? json.basico.message.trim()
              : "Placa não encontrada na base nacional. Preencha manualmente.";
        return {
          found: false,
          configured: true,
          provider: customUrl ? "custom" : provider,
          fonte: "nao_encontrada",
          message: apiMsg,
        };
      }
      const parsed = extractVehicleFields(json);
      if (!parsed) {
        return {
          found: false,
          configured: true,
          provider: customUrl ? "custom" : provider,
          fonte: "nao_encontrada",
          message: "Placa não encontrada na base nacional. Preencha manualmente.",
        };
      }

      return {
        found: true,
        configured: true,
        provider: customUrl ? "custom" : provider,
        fonte: "api",
        ...parsed,
      };
    } catch {
      return {
        found: false,
        configured: true,
        provider: customUrl ? "custom" : provider,
        fonte: "nao_encontrada",
        message: "Tempo esgotado ao consultar a base nacional. Tente novamente ou preencha manualmente.",
      };
    }
  });
