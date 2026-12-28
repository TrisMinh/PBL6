ALTER TABLE refunds
  ADD COLUMN IF NOT EXISTS destination_cipher text,
  ADD COLUMN IF NOT EXISTS destination_version uuid,
  ADD COLUMN IF NOT EXISTS destination_approved_by uuid,
  ADD COLUMN IF NOT EXISTS destination_approved_at timestamptz;
