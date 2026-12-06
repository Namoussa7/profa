-- Course quality follow-up: detailed criteria, who wrote the review, teacher reply.
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS pedagogy INTEGER;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS punctuality INTEGER;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS communication INTEGER;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS progress INTEGER;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS would_recommend BOOLEAN;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS reviewer VARCHAR(10) NOT NULL DEFAULT 'PARENT';
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS teacher_reply TEXT;
ALTER TABLE reviews ADD COLUMN IF NOT EXISTS teacher_replied_at TIMESTAMPTZ;
