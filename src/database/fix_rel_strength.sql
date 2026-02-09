-- Remove restrictive check constraint on Relationship Strength column
ALTER TABLE employer_connections DROP CONSTRAINT IF EXISTS employer_connections_relationship_strength_check;
