-- Enable PostGIS (pre-installed on Supabase, this is idempotent)
CREATE EXTENSION IF NOT EXISTS postgis;

-- RPC function: returns deals sorted by distance with PostGIS radius filtering.
-- Called by /api/deals/public when lat/lng are provided.
CREATE OR REPLACE FUNCTION get_nearby_deals(
  lat          float8,
  lng          float8,
  radius_miles float8  DEFAULT 25,
  search_query text    DEFAULT '',
  deal_category text   DEFAULT ''
)
RETURNS TABLE (
  id               uuid,
  title            text,
  description      text,
  discount_type    text,
  discount_value   numeric,
  coupon_code      varchar,
  category         text,
  time_start_hour  smallint,
  time_end_hour    smallint,
  expires_at       timestamptz,
  views            integer,
  redemptions      integer,
  coupon_style     varchar,
  destination_url  text,
  created_at       timestamptz,
  vendor_business_name  text,
  vendor_location_lat   numeric,
  vendor_location_lng   numeric,
  vendor_zip_code       varchar,
  vendor_website        text,
  vendor_etsy_shop_id   text,
  distance_mi      float8
)
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT
    d.id,
    d.title,
    d.description,
    d.discount_type::text,
    d.discount_value,
    d.coupon_code,
    d.category::text,
    d.time_start_hour,
    d.time_end_hour,
    d.expires_at,
    d.views,
    d.redemptions,
    d.coupon_style,
    d.destination_url,
    d.created_at,
    v.business_name           AS vendor_business_name,
    v.location_lat            AS vendor_location_lat,
    v.location_lng            AS vendor_location_lng,
    v.zip_code                AS vendor_zip_code,
    v.website                 AS vendor_website,
    v.etsy_shop_id            AS vendor_etsy_shop_id,
    ROUND(
      (ST_Distance(
        ST_MakePoint(v.location_lng::float8, v.location_lat::float8)::geography,
        ST_MakePoint(lng, lat)::geography
      ) / 1609.344)::numeric,
      1
    )::float8 AS distance_mi
  FROM  deals d
  JOIN  vendors v ON v.id = d.vendor_id
  WHERE d.is_active = true
    AND (d.expires_at IS NULL OR d.expires_at > NOW())
    AND (deal_category = '' OR d.category::text = deal_category)
    AND (search_query  = '' OR d.title ILIKE '%' || search_query || '%')
    AND ST_DWithin(
          ST_MakePoint(v.location_lng::float8, v.location_lat::float8)::geography,
          ST_MakePoint(lng, lat)::geography,
          radius_miles * 1609.344          -- convert miles → metres
        )
  ORDER BY distance_mi ASC, d.created_at DESC
  LIMIT 120;
$$;

-- Grant execute to anon + authenticated roles (Supabase RLS still applies to the tables)
GRANT EXECUTE ON FUNCTION get_nearby_deals(float8, float8, float8, text, text)
  TO anon, authenticated;
