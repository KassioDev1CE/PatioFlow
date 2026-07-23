
ALTER TABLE public.pecas ADD COLUMN IF NOT EXISTS codigo_barras text;
CREATE UNIQUE INDEX IF NOT EXISTS pecas_oficina_codigo_barras_key ON public.pecas (oficina_id, codigo_barras) WHERE codigo_barras IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS pecas_oficina_sku_key ON public.pecas (oficina_id, sku) WHERE sku IS NOT NULL;
ALTER TABLE public.ordens_servico ADD COLUMN IF NOT EXISTS whatsapp_enviado_em timestamptz;
