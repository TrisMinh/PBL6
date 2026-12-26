-- Run with psql as platform. Only match legacy operating-demo numbers.
\set ON_ERROR_STOP on
\connect identity
BEGIN;
WITH mapped AS (
  SELECT id, CASE left(phone, 6)
    WHEN '+84081' THEN '+8481'
    WHEN '+84001' THEN '+8482'
    WHEN '+84002' THEN '+8483'
  END || right(phone, 7) AS replacement
  FROM users
  WHERE email LIKE '%@demo.blue.example.test'
    AND phone ~ '^[+]840(81|01|02)[0-9]{7}$'
    AND normalized_phone = phone
)
UPDATE users u
SET phone = m.replacement, normalized_phone = m.replacement
FROM mapped m WHERE u.id = m.id;
COMMIT;

\connect booking
UPDATE bookings SET contact_phone = '+8481' || right(contact_phone, 7)
WHERE contact_email LIKE '%@demo.blue.example.test'
  AND contact_phone ~ '^[+]84081[0-9]{7}$';

\connect transport
BEGIN;
UPDATE organizations SET support_phone = '085900' || right(support_phone, 4)
WHERE support_email LIKE '%@demo.blue.example.test'
  AND support_phone ~ '^000900[0-9]{4}$';
UPDATE operator_resource_metadata
SET data = jsonb_set(data, '{phone}', to_jsonb('+8482' || right(data->>'phone', 7)))
WHERE resource_kind = 'drivers' AND data->>'email' LIKE '%@demo.blue.example.test'
  AND data->>'phone' ~ '^[+]84001[0-9]{7}$';
COMMIT;
