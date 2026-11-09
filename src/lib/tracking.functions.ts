import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const rastrearOS = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z.object({ placa: z.string().min(3).max(10), userAgent: z.string().optional() }).parse(data)
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const placa = data.placa.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");

    // Registra visualização (não bloqueia o retorno em caso de falha)
    try {
      await (supabaseAdmin.rpc as any)("registrar_visualizacao_rastreio", {
        _placa: placa,
        _user_agent: data.userAgent ?? null,
      });
    } catch {}

    const { data: veiculo } = await supabaseAdmin
      .from("veiculos")
      .select("id, placa, modelo, ano, clientes(nome)")
      .ilike("placa", placa)
      .maybeSingle();

    if (!veiculo) return { encontrado: false as const };

    const { data: ordens } = await supabaseAdmin
      .from("ordens_servico")
      .select("id, status, status_updated_at, created_at, tempo_limite_minutos, sintomas, avarias_texto, versao, assinatura_url, assinatura_em")
      .eq("veiculo_id", veiculo.id)
      .order("created_at", { ascending: false })
      .limit(5);

    const osIds = (ordens ?? []).map((o) => o.id);
    const [{ data: itens }, { data: fotos }, { data: financs }] = await Promise.all([
      osIds.length
        ? supabaseAdmin.from("itens_orcamento").select("id, os_id, nome_item, valor, status_item, quantidade, foto_antiga_url, foto_nova_url, created_at").in("os_id", osIds)
        : Promise.resolve({ data: [] as any[] }),
      osIds.length
        ? supabaseAdmin.from("vistoria_fotos").select("os_id, lado, url").in("os_id", osIds)
        : Promise.resolve({ data: [] as any[] }),
      osIds.length
        ? supabaseAdmin.from("financeiro_receber").select("os_id, status_pagamento, valor_total, data_vencimento, created_at").in("os_id", osIds)
        : Promise.resolve({ data: [] as any[] }),
    ]);

    return {
      encontrado: true as const,
      veiculo: {
        placa: veiculo.placa,
        modelo: veiculo.modelo,
        ano: veiculo.ano,
        cliente: (veiculo as any).clientes?.nome ?? null,
      },
      ordens: (ordens ?? []).map((o) => ({
        ...o,
        itens: (itens ?? []).filter((i: any) => i.os_id === o.id),
        fotos: (fotos ?? []).filter((f: any) => f.os_id === o.id),
        financeiro: (financs ?? []).find((f: any) => f.os_id === o.id) ?? null,
      })),
    };
  });

export const assinarOrcamento = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z.object({
      osId: z.string().uuid(),
      placa: z.string().min(3),
      assinaturaDataUrl: z.string().startsWith("data:image/"),
    }).parse(data)
  )
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const placa = data.placa.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");

    // Verifica pertencimento da OS ao veículo/placa
    const { data: os } = await supabaseAdmin
      .from("ordens_servico")
      .select("id, oficina_id, veiculos!inner(placa)")
      .eq("id", data.osId)
      .maybeSingle();
    if (!os || (os as any).veiculos?.placa?.toUpperCase().replace(/[^A-Z0-9]/g, "") !== placa) {
      throw new Error("OS não corresponde à placa informada");
    }

    const { data: allowed, error: accessError } = await supabaseAdmin.rpc('platform_access_allowed', { _oficina: os.oficina_id });
    if (accessError || !allowed) throw new Error('Esta oficina está com o acesso suspenso.');

    // Upload da assinatura (PNG) no bucket
    const base64 = data.assinaturaDataUrl.split(",")[1];
    const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
    const path = `${(os as any).oficina_id}/assinaturas/${data.osId}-${Date.now()}.png`;
    const { error: upErr } = await supabaseAdmin.storage
      .from("evidencias-oficina")
      .upload(path, bytes, { contentType: "image/png", upsert: true });
    if (upErr) throw upErr;
    const { data: signed } = await supabaseAdmin.storage
      .from("evidencias-oficina")
      .createSignedUrl(path, 60 * 60 * 24 * 365);

    const assinatura_url = signed?.signedUrl ?? path;
    await supabaseAdmin
      .from("ordens_servico")
      .update({ assinatura_url, assinatura_em: new Date().toISOString() })
      .eq("id", data.osId);

    return { ok: true, assinatura_url };
  });

export const decidirItem = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) =>
    z.object({
      osId: z.string().uuid(),
      itemId: z.string().uuid(),
      placa: z.string().min(3),
      aprovar: z.boolean(),
      assinaturaDataUrl: z.string().startsWith("data:image/").optional(),
      selfieDataUrl: z.string().startsWith("data:image/").optional(),
      metodo: z.enum(["assinatura", "selfie"]).optional(),
    }).parse(data)
  )
  .handler(async ({ data, context }: any) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const placa = data.placa.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");

    const { data: os } = await supabaseAdmin
      .from("ordens_servico")
      .select("id, oficina_id, veiculos!inner(placa)")
      .eq("id", data.osId)
      .maybeSingle();
    if (!os || (os as any).veiculos?.placa?.toUpperCase().replace(/[^A-Z0-9]/g, "") !== placa) {
      throw new Error("OS não corresponde à placa informada");
    }

    const { data: allowed, error: accessError } = await supabaseAdmin.rpc('platform_access_allowed', { _oficina: os.oficina_id });
    if (accessError || !allowed) throw new Error('Esta oficina está com o acesso suspenso.');

    const { data: item } = await supabaseAdmin
      .from("itens_orcamento")
      .select("id, status_item, os_id")
      .eq("id", data.itemId)
      .maybeSingle();
    if (!item || item.os_id !== data.osId) throw new Error("Item inválido");
    if (item.status_item !== "Aguardando Aprovação") {
      throw new Error("Este item já foi decidido");
    }

    // Exige prova (assinatura OU selfie) APENAS na aprovação
    if (data.aprovar && !data.assinaturaDataUrl && !data.selfieDataUrl) {
      throw new Error("É necessário assinar ou enviar uma selfie para aprovar");
    }

    async function upload(dataUrl: string, kind: "assinaturas-item" | "selfies-item") {
      const base64 = dataUrl.split(",")[1];
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const ext = dataUrl.startsWith("data:image/jpeg") ? "jpg" : "png";
      const contentType = ext === "jpg" ? "image/jpeg" : "image/png";
      const path = `${(os as any).oficina_id}/${kind}/${data.itemId}-${Date.now()}.${ext}`;
      const { error: upErr } = await supabaseAdmin.storage
        .from("evidencias-oficina").upload(path, bytes, { contentType, upsert: true });
      if (upErr) throw upErr;
      const { data: signed } = await supabaseAdmin.storage
        .from("evidencias-oficina").createSignedUrl(path, 60 * 60 * 24 * 365);
      return signed?.signedUrl ?? path;
    }

    let assinatura_url: string | null = null;
    let selfie_url: string | null = null;
    if (data.aprovar && data.assinaturaDataUrl) {
      assinatura_url = await upload(data.assinaturaDataUrl, "assinaturas-item");
    }
    if (data.aprovar && data.selfieDataUrl) {
      selfie_url = await upload(data.selfieDataUrl, "selfies-item");
    }

    const patch: any = {
      status_item: data.aprovar ? "Aprovado" : "Recusado",
      decidido_por_cliente: true,
      decidido_em: new Date().toISOString(),
    };
    if (assinatura_url) {
      patch.assinatura_url = assinatura_url;
      patch.assinatura_em = new Date().toISOString();
    }
    if (selfie_url) {
      patch.foto_aprovacao_url = selfie_url;
      patch.foto_aprovacao_em = new Date().toISOString();
      try {
        const ip = (context?.request?.headers?.get?.("x-forwarded-for") ?? "").split(",")[0].trim() || null;
        if (ip) patch.foto_aprovacao_ip = ip;
      } catch {}
    }

    const { error } = await supabaseAdmin
      .from("itens_orcamento")
      .update(patch)
      .eq("id", data.itemId);
    if (error) throw error;
    return { ok: true };
  });
