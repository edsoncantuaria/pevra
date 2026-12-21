-- Ciclo de vida completo: arquivar, entrega, devolução com acerto, estorno, tipo de cobrança.
ALTER TABLE equipment ADD COLUMN archived_at TEXT;
ALTER TABLE customers ADD COLUMN archived_at TEXT;
ALTER TABLE reservations ADD COLUMN picked_up_at TEXT;
ALTER TABLE reservations ADD COLUMN returned_at TEXT;
ALTER TABLE reservations ADD COLUMN cancelled_at TEXT;
ALTER TABLE reservations ADD COLUMN rent_final_cents INTEGER;
ALTER TABLE reservations ADD COLUMN deposit_applied_cents INTEGER NOT NULL DEFAULT 0;
ALTER TABLE inspections ADD COLUMN deposit_applied_cents INTEGER NOT NULL DEFAULT 0;
ALTER TABLE charges ADD COLUMN kind TEXT NOT NULL DEFAULT 'locacao';
CREATE TABLE refunds (id TEXT PRIMARY KEY, user_id TEXT NOT NULL, charge_id TEXT NOT NULL, amount_cents INTEGER NOT NULL, method TEXT NOT NULL DEFAULT 'pix', note TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL);
CREATE INDEX idx_refunds_charge ON refunds(charge_id);
-- Webhook idempotente também no banco: o mesmo pagamento do provedor não entra duas vezes.
CREATE UNIQUE INDEX idx_payments_provider_ref ON payments(provider, provider_ref) WHERE provider <> 'manual';
CREATE INDEX idx_payments_charge ON payments(charge_id);
