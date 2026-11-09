-- Execute against the project database; raises on boundary regressions.
DO $$ BEGIN
  IF public.platform_overdue_days('2026-10-22'::date, '2026-10-22'::date) <> 0 THEN RAISE EXCEPTION 'Due date is not overdue'; END IF;
END $$;
DO $$ BEGIN
  IF public.platform_overdue_days('2026-10-22'::date, '2026-10-23'::date) <> 1 THEN RAISE EXCEPTION 'Alert starts the next day'; END IF;
END $$;
DO $$ BEGIN
  IF public.platform_overdue_days('2026-10-22'::date, '2026-10-26'::date) >= 5 THEN RAISE EXCEPTION 'Must retain access before five days'; END IF;
END $$;
DO $$ BEGIN
  IF public.platform_overdue_days('2026-10-22'::date, '2026-10-27'::date) < 5 THEN RAISE EXCEPTION 'Must suspend after five days'; END IF;
END $$;