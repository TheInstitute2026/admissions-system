-- Drop the restrictive hiring_volume check
ALTER TABLE employers DROP CONSTRAINT IF EXISTS employers_hiring_volume_check;

-- Add a more flexible check that allows empty strings (for 'Select...')
ALTER TABLE employers ADD CONSTRAINT employers_hiring_volume_check CHECK (hiring_volume IN ('Low', 'Medium', 'High', ''));
