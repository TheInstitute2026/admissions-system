-- Rename prior_experience to work_experience in applicants table
ALTER TABLE applicants RENAME COLUMN prior_experience TO work_experience;

-- Rename prior_experience to work_experience in students table
ALTER TABLE students RENAME COLUMN prior_experience TO work_experience;
