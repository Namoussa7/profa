-- Recruitment follow-up kept on KalanLink: interview date, place and the teacher's answer; hiring date.
ALTER TABLE applications ADD COLUMN IF NOT EXISTS interview_at TIMESTAMPTZ;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS interview_mode VARCHAR(20);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS interview_place VARCHAR(500);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS interview_note TEXT;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS interview_response VARCHAR(20);
ALTER TABLE applications ADD COLUMN IF NOT EXISTS interview_response_note TEXT;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS hired_at TIMESTAMPTZ;
ALTER TABLE applications ADD COLUMN IF NOT EXISTS start_date DATE;
