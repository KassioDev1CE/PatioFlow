import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const rastrearOS = createServerFn({ method: "POST" })
  .inputValidator((data: unknown) => z.object({ placa: z.string().min(3).max(10) }).parse(data))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const placa = data.placa.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");

    const { data: veiculo } = await supabaseAdmin
      .from("veiculos")
      .select("id, placa, modelo, ano, clientes(nome)")
      .ilike("placa", placa)
      .maybeSingle();

    if (!veiculo) return { encontrado: false as const };

    const { data: ordens } = await supabaseAdmin
      .from("ordens_servico")
      .select("id, status, status_updated_at, created_at, tempo_limite_minutos, sintomas")
      .eq("veiculo_id", veiculo.id)
      .order("created_at", { ascending: false })
      .limit(5);

    const osIds = (ordens ?? []).map((o) => o.id);
    const { data: itens } = osIds.length
      ? await supabaseAdmin
          .from("itens_orcamento")
          .select("id, os_id, nome_item, valor, status_item, quantidade")
          .in("os_id", osIds)
      : { data: [] as any[] };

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
        itens: (itens ?? []).filter((i) => i.os_id === o.id),
      })),
    };
  });