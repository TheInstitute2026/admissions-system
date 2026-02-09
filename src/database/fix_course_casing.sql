-- Fix Capitalized 'Course' column
-- This handles the case where the column was created as "Course" (quoted case-sensitive)

DO $$
BEGIN
    -- 1. Applicants Table: Rename "Course" -> "course"
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'applicants' AND column_name = 'Course') THEN
        ALTER TABLE applicants RENAME COLUMN "Course" TO course;
    END IF;

    -- 2. Students Table: Rename "Course" -> "course"
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'students' AND column_name = 'Course') THEN
        ALTER TABLE students RENAME COLUMN "Course" TO course;
    END IF;

    -- 3. Also double check for 'program' again just in case
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'students' AND column_name = 'program') THEN
        ALTER TABLE students RENAME COLUMN program TO course;
    END IF;
END $$;
