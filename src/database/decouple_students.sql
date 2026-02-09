/* Fix: Decouple Students from Applicants */
/* This allows deleting an Applicant without deleting the Student */

/* 1. Drop existing FK constraint */
ALTER TABLE students
DROP CONSTRAINT IF EXISTS students_applicant_id_fkey;

/* 2. Re-add with ON DELETE SET NULL */
/* This keeps the student record but clears the applicant_id if the applicant is deleted. */
ALTER TABLE students
ADD CONSTRAINT students_applicant_id_fkey
FOREIGN KEY (applicant_id)
REFERENCES applicants(id)
ON DELETE SET NULL;
