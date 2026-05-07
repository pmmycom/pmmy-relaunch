-- Add coupon_style column to deals table
-- Stores which visual template was chosen: bold, minimal, or retro
ALTER TABLE deals
  ADD COLUMN IF NOT EXISTS coupon_style VARCHAR(20) DEFAULT 'bold';
