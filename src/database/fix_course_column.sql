-- RENAME COLUMN 'program' to 'course' if it exists

DO $$
BEGIN
    -- 1. Applicants Table
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'applicants' AND column_name = 'program') THEN
        ALTER TABLE applicants RENAME COLUMN program TO course;
    END IF;

    -- 2. Students Table
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'students' AND column_name = 'program') THEN
        ALTER TABLE students RENAME COLUMN program TO course;
    END IF;
END $$;
