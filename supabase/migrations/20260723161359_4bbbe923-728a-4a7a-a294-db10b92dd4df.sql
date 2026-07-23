
ALTER TABLE public.ordens_servico
  ADD COLUMN IF NOT EXISTS assinatura_url TEXT,
  ADD COLUMN IF NOT EXISTS assinatura_em TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS versao INTEGER NOT NULL DEFAULT 1;

CREATE OR REPLACE FUNCTION public.bump_os_versao()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE v_os UUID;
BEGIN
  v_os := COALESCE(NEW.os_id, OLD.os_id);
  IF v_os IS NOT NULL THEN
    UPDATE public.ordens_servico SET versao = versao + 1 WHERE id = v_os;
  END IF;
  RETURN COALESCE(NEW, OLD);
END; $$;

DROP TRIGGER IF EXISTS trg_bump_os_versao ON public.itens_orcamento;
CREATE TRIGGER trg_bump_os_versao
AFTER INSERT OR UPDATE OR DELETE ON public.itens_orcamento
FOR EACH ROW EXECUTE FUNCTION public.bump_os_versao();
