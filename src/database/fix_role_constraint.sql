-- Remove restrictive check constraint on Role column
ALTER TABLE employer_connections DROP CONSTRAINT IF EXISTS employer_connections_role_check;
