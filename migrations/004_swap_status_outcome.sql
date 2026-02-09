-- Swap status and outcome columns
ALTER TABLE placement_events RENAME COLUMN status TO status_old;
ALTER TABLE placement_events RENAME COLUMN outcome TO status;
ALTER TABLE placement_events RENAME COLUMN status_old TO outcome;
