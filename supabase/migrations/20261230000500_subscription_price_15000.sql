-- Business plan price: MWK 5,000 -> MWK 15,000 per 30 days.
-- Safe to run on every start; only the old default price is changed.
UPDATE subscription_plans SET price_mwk=15000 WHERE name='Business' AND price_mwk=5000;
