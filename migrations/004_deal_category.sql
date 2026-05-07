-- Add category column to deals table
ALTER TABLE deals
  ADD COLUMN IF NOT EXISTS category category_enum;
