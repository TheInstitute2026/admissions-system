-- Add notes column to employers table
ALTER TABLE employers ADD COLUMN IF NOT EXISTS notes text;
