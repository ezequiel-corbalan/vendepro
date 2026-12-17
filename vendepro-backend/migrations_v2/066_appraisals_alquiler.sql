-- ============================================================
-- Migración 066 — Tasaciones de alquiler
-- ============================================================
-- El módulo de tasaciones nació sólo para venta en dólares. Esta migración
-- lo extiende para alquiler SIN tocar las tasaciones existentes: todos los
-- defaults reproducen el comportamiento anterior (venta / USD).
--
--   • appraisals.operation_type   'venta' (default) | 'alquiler'
--   • appraisals.currency         'USD' (default) | 'ARS'
--   • appraisals.rental_json      datos propios del alquiler (JSON)
--   • appraisal_comparables.*     moneda, expensas y datos del aviso
--   • appraisal_templates.operation_type  para listar sólo las plantillas
--                                          que corresponden a la operación
--
-- En alquiler `usd_per_m2` queda NULL: el valor por m² se calcula al mostrar.
-- ============================================================

ALTER TABLE appraisals
  ADD COLUMN operation_type TEXT NOT NULL DEFAULT 'venta'
    CHECK (operation_type IN ('venta', 'alquiler'));

ALTER TABLE appraisals
  ADD COLUMN currency TEXT NOT NULL DEFAULT 'USD'
    CHECK (currency IN ('USD', 'ARS'));

ALTER TABLE appraisals
  ADD COLUMN rental_json TEXT;

ALTER TABLE appraisal_comparables
  ADD COLUMN currency TEXT NOT NULL DEFAULT 'USD'
    CHECK (currency IN ('USD', 'ARS'));

ALTER TABLE appraisal_comparables ADD COLUMN expenses REAL;
ALTER TABLE appraisal_comparables ADD COLUMN rooms INTEGER;
ALTER TABLE appraisal_comparables ADD COLUMN bathrooms INTEGER;
ALTER TABLE appraisal_comparables ADD COLUMN parking INTEGER;
ALTER TABLE appraisal_comparables ADD COLUMN details TEXT;
ALTER TABLE appraisal_comparables ADD COLUMN image_url TEXT;
ALTER TABLE appraisal_comparables ADD COLUMN checked_at TEXT;

ALTER TABLE appraisal_templates
  ADD COLUMN operation_type TEXT NOT NULL DEFAULT 'venta'
    CHECK (operation_type IN ('venta', 'alquiler'));

CREATE INDEX IF NOT EXISTS idx_appraisals_operation
  ON appraisals(org_id, operation_type);
