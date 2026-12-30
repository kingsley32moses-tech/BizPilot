-- Optional transaction references: allow users to submit a payment without a receipt/reference code.
ALTER TABLE payment_submissions ALTER COLUMN reference DROP NOT NULL;
ALTER TABLE payment_submissions DROP CONSTRAINT IF EXISTS payment_submissions_method_reference_key;
DROP INDEX IF EXISTS payment_reference_global_unique;
CREATE UNIQUE INDEX IF NOT EXISTS payment_reference_global_unique
  ON payment_submissions (lower(reference))
  WHERE reference IS NOT NULL AND btrim(reference) <> '';
