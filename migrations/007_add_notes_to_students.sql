-- Add notes column to students table if it doesn't exist
DO $$
BEGIN
    IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'students' AND column_name = 'notes') THEN
        ALTER TABLE students ADD COLUMN notes TEXT;
    END IF;
END $$;
