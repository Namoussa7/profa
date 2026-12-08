-- Cover letter as a PDF attached to an application (the text cover letter stays in applications.cover_letter).
ALTER TABLE applications ADD COLUMN IF NOT EXISTS cover_letter_name VARCHAR(255);
CREATE TABLE IF NOT EXISTS application_letters(
  application_id UUID PRIMARY KEY,
  data BYTEA NOT NULL
);
