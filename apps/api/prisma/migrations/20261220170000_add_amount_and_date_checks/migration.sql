-- Integrity checks for products, bookings and payments (defence in depth: the API
-- already enforces the same rules). Orders got theirs with the delivery migration.
--
-- Safe on a database in use: no row is read, changed or removed by adding these.
-- NOT VALID means existing rows are not checked at first, so this can't fail on them.
-- New and updated rows are checked from now on.
--
-- To undo:
--   ALTER TABLE "products" DROP CONSTRAINT "products_amounts_check", DROP CONSTRAINT "products_quantity_check";
--   ALTER TABLE "bookings" DROP CONSTRAINT "bookings_period_check", DROP CONSTRAINT "bookings_quantity_check",
--     DROP CONSTRAINT "bookings_amounts_check";
--   ALTER TABLE "payments" DROP CONSTRAINT "payments_amount_check", DROP CONSTRAINT "payments_paid_at_check";

ALTER TABLE "products"
  ADD CONSTRAINT "products_amounts_check" CHECK ("daily_rate" > 0 AND "deposit_amount" >= 0) NOT VALID,
  ADD CONSTRAINT "products_quantity_check" CHECK ("quantity" > 0) NOT VALID;

ALTER TABLE "bookings"
  ADD CONSTRAINT "bookings_period_check" CHECK ("end_date" >= "start_date") NOT VALID,
  ADD CONSTRAINT "bookings_quantity_check" CHECK ("quantity" > 0) NOT VALID,
  -- Both days count, so a rental that starts and ends on one day is one day long.
  ADD CONSTRAINT "bookings_amounts_check" CHECK (
    "daily_rate" > 0 AND "deposit_amount" >= 0
    AND "total_amount" = "daily_rate" * ("end_date" - "start_date" + 1) * "quantity"
  ) NOT VALID;

ALTER TABLE "payments"
  ADD CONSTRAINT "payments_amount_check" CHECK ("amount" > 0) NOT VALID,
  -- Revenue is reported by payment date.
  ADD CONSTRAINT "payments_paid_at_check" CHECK ("status" <> 'COMPLETED' OR "paid_at" IS NOT NULL) NOT VALID;

-- Then check the existing rows. If some break a rule, they are kept as they are, that one
-- constraint stays NOT VALID, and the deploy continues with a warning.
DO $$
DECLARE
  c record;
BEGIN
  FOR c IN
    SELECT conrelid::regclass AS tbl, conname FROM pg_constraint
    WHERE contype = 'c' AND NOT convalidated
      AND conrelid IN ('"products"'::regclass, '"bookings"'::regclass, '"payments"'::regclass)
  LOOP
    BEGIN
      EXECUTE format('ALTER TABLE %s VALIDATE CONSTRAINT %I', c.tbl, c.conname);
    EXCEPTION WHEN check_violation THEN
      RAISE WARNING 'Existing rows in % break %; the rule applies to new and changed rows only', c.tbl, c.conname;
    END;
  END LOOP;
END $$;
