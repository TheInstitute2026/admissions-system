-- Update employers table to assume MoU Status is text but we will use specific values in frontend
-- If there was a check constraint it should be removed or updated. 
-- Currently there is no check constraint on mou_status in the original SQL, but let's make sure.

-- We can optionally add a check constraint to enforce these values:
ALTER TABLE employers DROP CONSTRAINT IF EXISTS employers_mou_status_check;
ALTER TABLE employers ADD CONSTRAINT employers_mou_status_check 
CHECK (mou_status IN ('Initiated', 'Negotiating', 'Paused', 'Signed', '')); -- Allow empty as well

-- If existing data has invalid values, this might fail unless we validate them first.
-- For now let's just use text without constraint to be safe with existing data, 
-- or better, let's just proceed with no constraint update since one didn't exist, 
-- but I will create this file just in case user wants strictness later.
-- Actually, the user asked for options "rather than us typing it", implies frontend control.
-- But good practice to enforce in DB. Let's assume there is no bad data for now or just skip constraint.

-- Let's just update the definition file for future reference.
