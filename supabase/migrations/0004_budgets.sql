-- Presupuesto mensual por categoría (en céntimos). null = sin límite.
alter table categories add column budget_cents bigint check (budget_cents > 0);
