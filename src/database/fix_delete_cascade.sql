/* Fix: Allow deleting students by cascading delete to placement events */

/* 1. Drop the existing foreign key constraint */
ALTER TABLE placement_events
DROP CONSTRAINT IF EXISTS placement_events_student_id_fkey;

/* 2. Add the new constraint with ON DELETE CASCADE */
ALTER TABLE placement_events
ADD CONSTRAINT placement_events_student_id_fkey
FOREIGN KEY (student_id)
REFERENCES students(id)
ON DELETE CASCADE;

/* Optional: Do the same for employers if needed in future */
/*
ALTER TABLE placement_events
DROP CONSTRAINT IF EXISTS placement_events_employer_id_fkey;

ALTER TABLE placement_events
ADD CONSTRAINT placement_events_employer_id_fkey
FOREIGN KEY (employer_id)
REFERENCES employers(id)
ON DELETE CASCADE;
*/
