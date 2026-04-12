-- ── Create vendor-assets storage bucket ──────────────────────
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'vendor-assets',
  'vendor-assets',
  true,
  2097152,  -- 2MB limit
  ARRAY['image/jpeg','image/png','image/webp','image/gif']
)
ON CONFLICT (id) DO NOTHING;

-- ── Storage RLS policies ──────────────────────────────────────

-- Authenticated vendors can upload to their own logo path
CREATE POLICY "Vendors can upload their own logo"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'vendor-assets'
    AND name LIKE 'logos/%'
  );

-- Authenticated vendors can update/replace their logo
CREATE POLICY "Vendors can update their own logo"
  ON storage.objects FOR UPDATE
  TO authenticated
  USING (bucket_id = 'vendor-assets' AND name LIKE 'logos/%');

-- Anyone can read public assets (logos shown on deal listings)
CREATE POLICY "Public can view vendor assets"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'vendor-assets');
