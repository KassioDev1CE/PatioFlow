import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const Input = z.object({
  osId: z.string().uuid(),
  fotos: z.array(z.object({ lado: z.string(), url: z.string().url() })).min(1),
  sintomas: z.string().optional().nullable(),
});

type Sugestao = { nome_item: string; valor: number; justificativa: string };

export const analisarVistoria = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => Input.parse(d))
  .handler(async ({ data, context }) => {
    const { data: billing, error: billingError } = await context.supabase.rpc('platform_billing_status');
    if (billingError) throw new Error('Não foi possível verificar o acesso.');
    if (billing && typeof billing === 'object' && !Array.isArray(billing) && billing.suspenso === true) {
      throw new Error('Acesso suspenso por pagamento em atraso.');
    }
    const key = process.env.LOVABLE_API_KEY;
    if (!key) throw new Error("LOVABLE_API_KEY ausente");

    const content: any[] = [
      {
        type: "text",
        text:
          "Você é um mecânico chefe experiente. Analise as fotos do veículo e os sintomas relatados. " +
          "Liste avarias visíveis e sugira itens de orçamento (serviços/peças) com valor estimado em reais no Brasil. " +
          "Responda APENAS com JSON válido no formato: " +
          '{"avarias":"texto descrevendo avarias","itens":[{"nome_item":"...","valor":0,"justificativa":"..."}]}',
      },
    ];
    if (data.sintomas) content.push({ type: "text", text: `Sintomas relatados: ${data.sintomas}` });
    for (const f of data.fotos) {
      content.push({ type: "text", text: `Foto — ${f.lado}:` });
      content.push({ type: "image_url", image_url: { url: f.url } });
    }

    const resp = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [{ role: "user", content }],
        response_format: { type: "json_object" },
      }),
    });

    if (!resp.ok) {
      const body = await resp.text();
      throw new Error(`AI Gateway ${resp.status}: ${body}`);
    }
    const json = await resp.json();
    const raw = json?.choices?.[0]?.message?.content ?? "{}";
    let parsed: { avarias?: string; itens?: Sugestao[] } = {};
    try { parsed = JSON.parse(raw); } catch { parsed = { avarias: raw, itens: [] }; }
    return { avarias: parsed.avarias ?? "", itens: parsed.itens ?? [] };
  });
