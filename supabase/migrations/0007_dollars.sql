-- Gastos e ingresos en dólares. amount_cents sigue en soles (ya convertido) para que todos los totales
-- sumen igual; usd_cents guarda lo que se escribió en dólares. El cambio usado es amount_cents / usd_cents.
alter table movements add column usd_cents bigint check (usd_cents > 0);
