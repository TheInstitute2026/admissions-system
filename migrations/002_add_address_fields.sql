-- Add address fields to applicants
ALTER TABLE applicants ADD COLUMN city TEXT;
ALTER TABLE applicants ADD COLUMN state TEXT;
ALTER TABLE applicants ADD COLUMN country TEXT;

-- Add address fields to students
ALTER TABLE students ADD COLUMN city TEXT;
ALTER TABLE students ADD COLUMN state TEXT;
ALTER TABLE students ADD COLUMN country TEXT;
