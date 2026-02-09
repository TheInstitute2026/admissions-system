-- Rename education_level to qualification in applicants table
ALTER TABLE applicants RENAME COLUMN education_level TO qualification;

-- Rename education_level to qualification in students table
-- (Check if column exists first, but assuming yes based on code)
ALTER TABLE students RENAME COLUMN education_level TO qualification;
