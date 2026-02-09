-- Remove the check constraint on interview_type to allow custom values
ALTER TABLE placement_events DROP CONSTRAINT IF EXISTS placement_events_interview_type_check;
