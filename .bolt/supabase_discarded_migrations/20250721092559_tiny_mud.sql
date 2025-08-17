/*
  # Add athlete metrics columns to profiles table

  1. New Columns
    - `height` (text) - Athlete's height in cm
    - `weight` (text) - Athlete's weight in kg  
    - `birth_date` (text) - Athlete's birth date for age calculation

  2. Changes
    - Add optional athlete-specific metrics to profiles table
    - These fields are only relevant for athletes but available to all account types
*/

-- Add athlete metrics columns to profiles table
DO $$
BEGIN
  -- Add height column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'height'
  ) THEN
    ALTER TABLE profiles ADD COLUMN height text;
  END IF;

  -- Add weight column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'weight'
  ) THEN
    ALTER TABLE profiles ADD COLUMN weight text;
  END IF;

  -- Add birth_date column if it doesn't exist
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_name = 'profiles' AND column_name = 'birth_date'
  ) THEN
    ALTER TABLE profiles ADD COLUMN birth_date text;
  END IF;
END $$;