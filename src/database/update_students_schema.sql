-- Add new columns for Student Tracking
ALTER TABLE public.students
ADD COLUMN IF NOT EXISTS batch text,
ADD COLUMN IF NOT EXISTS bay_number text,
ADD COLUMN IF NOT EXISTS instructor text,
ADD COLUMN IF NOT EXISTS attendance_pct integer,
ADD COLUMN IF NOT EXISTS skill_readiness text, -- 'Green', 'Amber', 'Red'
ADD COLUMN IF NOT EXISTS trade_test_result text,
ADD COLUMN IF NOT EXISTS safety_clearance boolean DEFAULT false;

-- Update RLS to ensure these are writable if needed (usually covered by existing wildcard, but good to check)
-- (Existing policies are 'using (true)' so we are good).

-- Foreign Key Fix (If you haven't run it yet)
ALTER TABLE public.students
DROP CONSTRAINT IF EXISTS students_applicant_id_fkey; 

ALTER TABLE public.students
ADD CONSTRAINT students_applicant_id_fkey
FOREIGN KEY (applicant_id)
REFERENCES public.applicants(id)
ON DELETE CASCADE;
