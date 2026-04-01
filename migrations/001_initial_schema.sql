-- Create vendors table
CREATE TABLE vendors (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) UNIQUE NOT NULL,
  hashed_password VARCHAR(255) NOT NULL,
  business_name VARCHAR(255) NOT NULL,
  category VARCHAR(50) NOT NULL DEFAULT 'restaurant',
  email_verified BOOLEAN DEFAULT FALSE,
  email_verification_token VARCHAR(255),
  subscription_tier VARCHAR(50) DEFAULT 'free',
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create deals table
CREATE TABLE deals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  vendor_id UUID NOT NULL REFERENCES vendors(id) ON DELETE CASCADE,
  title VARCHAR(255) NOT NULL,
  description TEXT,
  discount_type VARCHAR(50) NOT NULL,
  discount_value NUMERIC NOT NULL,
  coupon_code VARCHAR(100) UNIQUE NOT NULL,
  category VARCHAR(50) NOT NULL,
  status VARCHAR(50) DEFAULT 'published',
  starts_at TIMESTAMP WITH TIME ZONE,
  expires_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create coupon_redemptions table
CREATE TABLE coupon_redemptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  deal_id UUID NOT NULL REFERENCES deals(id) ON DELETE CASCADE,
  customer_identifier VARCHAR(255),
  redeemed_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Create indexes for better query performance
CREATE INDEX idx_vendors_email ON vendors(email);
CREATE INDEX idx_deals_vendor_id ON deals(vendor_id);
CREATE INDEX idx_deals_status ON deals(status);
CREATE INDEX idx_deals_expires_at ON deals(expires_at);
CREATE INDEX idx_coupon_redemptions_deal_id ON coupon_redemptions(deal_id);

-- Enable Row Level Security
ALTER TABLE vendors ENABLE ROW LEVEL SECURITY;
ALTER TABLE deals ENABLE ROW LEVEL SECURITY;
ALTER TABLE coupon_redemptions ENABLE ROW LEVEL SECURITY;

-- RLS Policies for vendors table
CREATE POLICY "Vendors can view their own profile"
  ON vendors FOR SELECT
  USING (auth.uid()::text = id::text);

-- RLS Policies for deals table
CREATE POLICY "Vendors can view their own deals"
  ON deals FOR SELECT
  USING (vendor_id = (SELECT id FROM vendors WHERE id = auth.uid()::uuid));

CREATE POLICY "Vendors can create deals"
  ON deals FOR INSERT
  WITH CHECK (vendor_id = (SELECT id FROM vendors WHERE id = auth.uid()::uuid));

CREATE POLICY "Vendors can update their deals"
  ON deals FOR UPDATE
  USING (vendor_id = (SELECT id FROM vendors WHERE id = auth.uid()::uuid));

-- RLS Policies for coupon_redemptions table
CREATE POLICY "Vendors can view redemptions for their deals"
  ON coupon_redemptions FOR SELECT
  USING (
    deal_id IN (
      SELECT id FROM deals
      WHERE vendor_id = (SELECT id FROM vendors WHERE id = auth.uid()::uuid)
    )
  );
