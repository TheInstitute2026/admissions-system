-- Rename outcome to status
ALTER TABLE placement_events RENAME COLUMN outcome TO status;

-- Drop old constraints
ALTER TABLE placement_events DROP CONSTRAINT IF EXISTS placement_events_outcome_check;
ALTER TABLE placement_events DROP CONSTRAINT IF EXISTS check_rejection_feedback;

-- Add new constraint with allowed values
ALTER TABLE placement_events ADD CONSTRAINT placement_events_status_check 
CHECK (status IN (
  'Resume Submitted', 
  'Resume Under Review', 
  'Resume Rejected', 
  'Resume Selected', 
  'Phone Interview', 
  'Online Interview', 
  'Aptitude Test', 
  'HR Interview', 
  'Supervisor Interview', 
  'Manager Interview', 
  'Practical Interview',
  'Pending', 'Selected', 'Rejected', 'Hold' -- Keeping old values for backward compat if needed, or migration
));

-- Re-add rejection feedback check (adapted for new rejection types if any, or general 'Rejected' string)
-- Checking if status contains 'Rejected'
ALTER TABLE placement_events ADD CONSTRAINT check_rejection_feedback 
CHECK (
  (status NOT LIKE '%Rejected%') OR (feedback IS NOT NULL AND LENGTH(feedback) > 0)
);
