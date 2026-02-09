-- Remove the restrictive constraint on industry column
ALTER TABLE employers DROP CONSTRAINT IF EXISTS employers_industry_check;
