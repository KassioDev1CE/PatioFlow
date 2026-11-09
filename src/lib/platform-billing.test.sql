-- Execute against the project database; raises on boundary regressions.
DO $$ BEGIN
  IF public.platform_overdue_days('2026-10-22'::date, '2026-10-22'::date) <> 0 THEN RAISE EXCEPTION 'Due date is not overdue'; END IF;
END $$;
-- Exercise the actual database access and payment functions without persisting test data.
BEGIN;
INSERT INTO public.platform_charges(id,oficina_id,descricao,valor,vencimento,criado_por)
SELECT 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',oficina_id,'Teste transacional',100,
  (now() AT TIME ZONE 'America/Sao_Paulo')::date-5,id
FROM public.profiles LIMIT 1;
DO $$ DECLARE w uuid; BEGIN
  SELECT oficina_id INTO w FROM public.platform_charges WHERE id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb';
  IF public.platform_access_allowed(w) THEN RAISE EXCEPTION 'Five-day unpaid charge must suspend access'; END IF;
END $$;
SELECT set_config('request.jwt.claim.sub',(SELECT criado_por::text FROM public.platform_charges WHERE id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'),true);
DO $$ BEGIN
  BEGIN
    PERFORM public.admin_resolver_cobranca('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','pago');
    RAISE EXCEPTION 'Non-admin payment confirmation must fail';
  EXCEPTION WHEN OTHERS THEN
    IF SQLERRM <> 'Acesso negado' THEN RAISE; END IF;
  END;
END $$;
INSERT INTO public.user_roles(user_id,role,oficina_id)
SELECT criado_por,'super_admin',NULL FROM public.platform_charges WHERE id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
ON CONFLICT DO NOTHING;
SELECT public.admin_resolver_cobranca('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb','pago');
DO $$ DECLARE w uuid; BEGIN
  SELECT oficina_id INTO w FROM public.platform_charges WHERE id='bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' AND status='pago' AND confirmado_por=auth.uid() AND pago_em IS NOT NULL;
  IF w IS NULL THEN RAISE EXCEPTION 'Manual payment must record authenticated administrator and payment time'; END IF;
  IF NOT public.platform_access_allowed(w) THEN RAISE EXCEPTION 'Payment must restore access'; END IF;
END $$;
ROLLBACK;
DO $$ BEGIN
  IF public.platform_overdue_days('2026-10-22'::date, '2026-10-23'::date) <> 1 THEN RAISE EXCEPTION 'Alert starts the next day'; END IF;
END $$;
DO $$ BEGIN
  IF public.platform_overdue_days('2026-10-22'::date, '2026-10-26'::date) >= 5 THEN RAISE EXCEPTION 'Must retain access before five days'; END IF;
END $$;
DO $$ BEGIN
  IF public.platform_overdue_days('2026-10-22'::date, '2026-10-27'::date) < 5 THEN RAISE EXCEPTION 'Must suspend after five days'; END IF;
END $$;