import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const TransmitirInput = z.object({
  chaveAcesso: z.string().length(44),
  modelo: z.enum(["55", "65"]),
  ambiente: z.enum(["homologacao", "producao"]),
  uf: z.string().length(2),
  cnpj: z.string().min(14).max(18),
  razaoSocial: z.string().min(2),
  xml: z.string().min(20),
});

const CancelarInput = z.object({
  chaveAcesso: z.string().length(44),
  protocolo: z.string().min(5),
  justificativa: z.string().min(15).max(255),
  modelo: z.enum(["55", "65"]),
  ambiente: z.enum(["homologacao", "producao"]),
  uf: z.string().length(2),
  cnpj: z.string().min(14).max(18),
  razaoSocial: z.string().min(2),
});

export const verificarServicoNfe = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const baseUrl = process.env.NFE_PHP_SERVICE_URL?.trim();
    if (!baseUrl) {
      return {
        configured: false,
        reachable: false,
        message:
          "Microserviço PHP nfephp-org/sped-nfe ainda não conectado. As notas são geradas e salvas como Rascunho XML 4.00 (sem validade fiscal).",
      };
    }

    try {
      const headers: Record<string, string> = {};
      if (process.env.NFE_PHP_SERVICE_TOKEN) {
        headers.Authorization = `Bearer ${process.env.NFE_PHP_SERVICE_TOKEN}`;
      }
      const resp = await fetch(`${baseUrl.replace(/\/$/, "")}/health`, {
        method: "GET",
        headers,
        signal: AbortSignal.timeout(5000),
      });
      if (!resp.ok) {
        return {
          configured: true,
          reachable: false,
          message: `Microserviço sped-nfe respondeu com HTTP ${resp.status}.`,
        };
      }
      const json = (await resp.json().catch(() => ({}))) as { library?: string; php?: string };
      return {
        configured: true,
        reachable: true,
        message: `Conectado ao ${json.library ?? "nfephp-org/sped-nfe"}${json.php ? ` (PHP ${json.php})` : ""}.`,
      };
    } catch {
      return {
        configured: true,
        reachable: false,
        message: "NFE_PHP_SERVICE_URL está configurada, mas o microserviço sped-nfe não respondeu.",
      };
    }
  });

export const transmitirNfeSped = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => TransmitirInput.parse(d))
  .handler(async ({ data, context }) => {
    const { data: billing, error: billingError } = await context.supabase.rpc("platform_billing_status");
    if (billingError) throw new Error("Não foi possível verificar o status da assinatura.");
    if (billing && typeof billing === "object" && !Array.isArray(billing) && billing.suspenso === true) {
      throw new Error("Acesso suspenso por pagamento em atraso.");
    }

    const baseUrl = process.env.NFE_PHP_SERVICE_URL?.trim();
    if (!baseUrl) {
      return {
        ok: false,
        status: "rascunho" as const,
        configured: false,
        cstat: null as string | null,
        protocolo: null as string | null,
        xmlAutorizado: null as string | null,
        motivo:
          "Microserviço PHP nfephp-org/sped-nfe não configurado (defina NFE_PHP_SERVICE_URL nos Secrets). O XML 4.00 foi salvo como rascunho.",
      };
    }

    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (process.env.NFE_PHP_SERVICE_TOKEN) {
      headers.Authorization = `Bearer ${process.env.NFE_PHP_SERVICE_TOKEN}`;
    }

    const resp = await fetch(`${baseUrl.replace(/\/$/, "")}/api/emitir`, {
      method: "POST",
      headers,
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(30000),
    });

    const json = (await resp.json().catch(() => null)) as {
      ok?: boolean;
      status?: "autorizada" | "rejeitada";
      cstat?: string;
      motivo?: string;
      protocolo?: string;
      xml_autorizado?: string;
      error?: string;
    } | null;

    if (!resp.ok || !json) {
      return {
        ok: false,
        status: "rejeitada" as const,
        configured: true,
        cstat: json?.cstat ?? null,
        protocolo: null,
        xmlAutorizado: null,
        motivo: json?.error ?? json?.motivo ?? `Falha ao comunicar com sped-nfe (HTTP ${resp.status}).`,
      };
    }

    return {
      ok: Boolean(json.ok),
      status: json.status === "autorizada" ? ("autorizada" as const) : ("rejeitada" as const),
      configured: true,
      cstat: json.cstat ?? null,
      protocolo: json.protocolo ?? null,
      xmlAutorizado: json.xml_autorizado ?? null,
      motivo: json.motivo ?? (json.ok ? "Autorizado o uso da NF-e" : "Rejeitada pela SEFAZ"),
    };
  });

export const cancelarNfeSped = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => CancelarInput.parse(d))
  .handler(async ({ data, context }) => {
    const { data: billing, error: billingError } = await context.supabase.rpc("platform_billing_status");
    if (billingError) throw new Error("Não foi possível verificar o status da assinatura.");
    if (billing && typeof billing === "object" && !Array.isArray(billing) && billing.suspenso === true) {
      throw new Error("Acesso suspenso por pagamento em atraso.");
    }

    const baseUrl = process.env.NFE_PHP_SERVICE_URL?.trim();
    if (!baseUrl) {
      return {
        ok: false,
        configured: false,
        motivo:
          "Microserviço PHP nfephp-org/sped-nfe não configurado (defina NFE_PHP_SERVICE_URL). Não foi possível enviar o cancelamento à SEFAZ.",
      };
    }

    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (process.env.NFE_PHP_SERVICE_TOKEN) {
      headers.Authorization = `Bearer ${process.env.NFE_PHP_SERVICE_TOKEN}`;
    }

    const resp = await fetch(`${baseUrl.replace(/\/$/, "")}/api/cancelar`, {
      method: "POST",
      headers,
      body: JSON.stringify(data),
      signal: AbortSignal.timeout(30000),
    });

    const json = (await resp.json().catch(() => null)) as {
      ok?: boolean;
      cstat?: string;
      motivo?: string;
      error?: string;
    } | null;

    if (!resp.ok || !json?.ok) {
      return {
        ok: false,
        configured: true,
        motivo: json?.error ?? json?.motivo ?? `Falha no cancelamento via sped-nfe (HTTP ${resp.status}).`,
      };
    }

    return {
      ok: true,
      configured: true,
      motivo: json.motivo ?? "Cancelamento homologado pela SEFAZ.",
    };
  });
