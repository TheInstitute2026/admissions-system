-- Migration: Split phone_email into separate columns in employers table

ALTER TABLE employers 
ADD COLUMN phone TEXT,
ADD COLUMN email TEXT;

-- Optional: Migrate existing data (Keep original just in case, but try to split simple formats)
-- This is a best-effort migration if data follows "Phone / Email" or similar patterns, 
-- but given it's unstructured text, we might just leave them null for now and let user update them.
-- We will NOT drop phone_email column immediately to avoid data loss.

COMMENT ON COLUMN employers.phone_email IS 'Deprecated: Use phone and email columns instead';
