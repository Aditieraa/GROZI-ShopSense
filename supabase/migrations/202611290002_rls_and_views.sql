-- ============================================================================
-- GROZI — Migration 0002: Row Level Security (RLS) & Database Views
-- ============================================================================

-- Helper functions executed with SECURITY DEFINER to avoid recursive RLS lookups
CREATE OR REPLACE FUNCTION public.is_business_member(target_business_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.business_members bm
    WHERE bm.business_id = target_business_id
      AND bm.user_id = auth.uid()
  );
$$;

CREATE OR REPLACE FUNCTION public.is_business_manager(target_business_id UUID)
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.business_members bm
    WHERE bm.business_id = target_business_id
      AND bm.user_id = auth.uid()
      AND bm.role IN ('owner', 'manager')
  );
$$;

-- Enable RLS on all 22 tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.businesses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.suppliers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sales ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sale_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.purchase_order_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.expiry_alerts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.demand_forecasts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_insights ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.marketing_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.campaign_assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_chat_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- 1. profiles
DROP POLICY IF EXISTS profiles_select_own ON public.profiles;
CREATE POLICY profiles_select_own ON public.profiles
  FOR SELECT USING (id = auth.uid());

DROP POLICY IF EXISTS profiles_update_own ON public.profiles;
CREATE POLICY profiles_update_own ON public.profiles
  FOR UPDATE USING (id = auth.uid()) WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS profiles_insert_own ON public.profiles;
CREATE POLICY profiles_insert_own ON public.profiles
  FOR INSERT WITH CHECK (id = auth.uid());

-- 2. businesses
DROP POLICY IF EXISTS businesses_select_member ON public.businesses;
CREATE POLICY businesses_select_member ON public.businesses
  FOR SELECT USING (owner_id = auth.uid() OR public.is_business_member(id));

DROP POLICY IF EXISTS businesses_insert_owner ON public.businesses;
CREATE POLICY businesses_insert_owner ON public.businesses
  FOR INSERT WITH CHECK (owner_id = auth.uid());

DROP POLICY IF EXISTS businesses_update_manager ON public.businesses;
CREATE POLICY businesses_update_manager ON public.businesses
  FOR UPDATE USING (public.is_business_manager(id)) WITH CHECK (public.is_business_manager(id));

DROP POLICY IF EXISTS businesses_delete_owner ON public.businesses;
CREATE POLICY businesses_delete_owner ON public.businesses
  FOR DELETE USING (owner_id = auth.uid());

-- 3. business_members
DROP POLICY IF EXISTS members_select ON public.business_members;
CREATE POLICY members_select ON public.business_members
  FOR SELECT USING (user_id = auth.uid() OR public.is_business_member(business_id));

DROP POLICY IF EXISTS members_insert_manager ON public.business_members;
CREATE POLICY members_insert_manager ON public.business_members
  FOR INSERT WITH CHECK (
    public.is_business_manager(business_id)
    OR EXISTS (
      SELECT 1 FROM public.businesses b WHERE b.id = business_id AND b.owner_id = auth.uid()
    )
  );

DROP POLICY IF EXISTS members_update_manager ON public.business_members;
CREATE POLICY members_update_manager ON public.business_members
  FOR UPDATE USING (public.is_business_manager(business_id))
  WITH CHECK (public.is_business_manager(business_id));

DROP POLICY IF EXISTS members_delete_manager ON public.business_members;
CREATE POLICY members_delete_manager ON public.business_members
  FOR DELETE USING (public.is_business_manager(business_id));

-- Macro-style uniform business-scoped policies for tables 4..22
DO $$
DECLARE
  tbl TEXT;
  business_tables TEXT[] := ARRAY[
    'product_categories',
    'suppliers',
    'products',
    'inventory_batches',
    'sales',
    'sale_items',
    'stock_movements',
    'purchase_orders',
    'purchase_order_items',
    'expiry_alerts',
    'demand_forecasts',
    'ai_insights',
    'marketing_campaigns',
    'campaign_products',
    'campaign_assets',
    'notifications',
    'business_settings'
  ];
BEGIN
  FOREACH tbl IN ARRAY business_tables LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I_select ON public.%I', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY %I_select ON public.%I FOR SELECT USING (public.is_business_member(business_id))',
      tbl, tbl
    );

    EXECUTE format('DROP POLICY IF EXISTS %I_insert ON public.%I', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY %I_insert ON public.%I FOR INSERT WITH CHECK (public.is_business_member(business_id))',
      tbl, tbl
    );

    EXECUTE format('DROP POLICY IF EXISTS %I_update ON public.%I', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY %I_update ON public.%I FOR UPDATE USING (public.is_business_member(business_id)) WITH CHECK (public.is_business_member(business_id))',
      tbl, tbl
    );

    EXECUTE format('DROP POLICY IF EXISTS %I_delete ON public.%I', tbl, tbl);
    EXECUTE format(
      'CREATE POLICY %I_delete ON public.%I FOR DELETE USING (public.is_business_member(business_id))',
      tbl, tbl
    );
  END LOOP;
END $$;

-- 21. ai_chat_history (user + business isolation)
DROP POLICY IF EXISTS ai_chat_history_select ON public.ai_chat_history;
CREATE POLICY ai_chat_history_select ON public.ai_chat_history
  FOR SELECT USING (user_id = auth.uid() AND public.is_business_member(business_id));

DROP POLICY IF EXISTS ai_chat_history_insert ON public.ai_chat_history;
CREATE POLICY ai_chat_history_insert ON public.ai_chat_history
  FOR INSERT WITH CHECK (user_id = auth.uid() AND public.is_business_member(business_id));

DROP POLICY IF EXISTS ai_chat_history_delete ON public.ai_chat_history;
CREATE POLICY ai_chat_history_delete ON public.ai_chat_history
  FOR DELETE USING (user_id = auth.uid() AND public.is_business_member(business_id));

-- 22. audit_logs (read-only for members, insert allowed for members)
DROP POLICY IF EXISTS audit_logs_select ON public.audit_logs;
CREATE POLICY audit_logs_select ON public.audit_logs
  FOR SELECT USING (public.is_business_member(business_id));

DROP POLICY IF EXISTS audit_logs_insert ON public.audit_logs;
CREATE POLICY audit_logs_insert ON public.audit_logs
  FOR INSERT WITH CHECK (public.is_business_member(business_id));

-- Storage policies for grozi-assets bucket (path prefix: <business_id>/...)
DROP POLICY IF EXISTS grozi_assets_public_read ON storage.objects;
CREATE POLICY grozi_assets_public_read ON storage.objects
  FOR SELECT USING (bucket_id = 'grozi-assets');

DROP POLICY IF EXISTS grozi_assets_member_insert ON storage.objects;
CREATE POLICY grozi_assets_member_insert ON storage.objects
  FOR INSERT WITH CHECK (
    bucket_id = 'grozi-assets'
    AND auth.role() = 'authenticated'
    AND public.is_business_member((storage.foldername(name))[1]::uuid)
  );

DROP POLICY IF EXISTS grozi_assets_member_delete ON storage.objects;
CREATE POLICY grozi_assets_member_delete ON storage.objects
  FOR DELETE USING (
    bucket_id = 'grozi-assets'
    AND auth.role() = 'authenticated'
    AND public.is_business_member((storage.foldername(name))[1]::uuid)
  );

-- ============================================================================
-- VIEWS (run with security_invoker so RLS is respected on PostgreSQL 15+)
-- ============================================================================

CREATE OR REPLACE VIEW public.v_product_inventory_summary
WITH (security_invoker = true) AS
SELECT
  p.id,
  p.business_id,
  p.name,
  p.sku,
  p.barcode,
  p.category_name,
  p.unit,
  p.purchase_price,
  p.selling_price,
  p.stock_quantity,
  p.min_stock_threshold,
  p.supplier_id,
  s.name AS supplier_name,
  p.image_url,
  p.icon,
  p.is_active,
  p.is_demo,
  COALESCE(SUM(CASE WHEN b.status = 'active' AND b.quantity > 0 THEN b.quantity ELSE 0 END), 0)::INTEGER AS batch_stock_total,
  MIN(CASE WHEN b.status = 'active' AND b.quantity > 0 THEN b.expiry_date END) AS nearest_expiry_date,
  COALESCE(SUM(CASE WHEN si.created_at >= NOW() - INTERVAL '7 days' THEN si.quantity ELSE 0 END), 0)::INTEGER AS sold_last_7_days,
  COALESCE(SUM(CASE WHEN si.created_at >= NOW() - INTERVAL '30 days' THEN si.quantity ELSE 0 END), 0)::INTEGER AS sold_last_30_days,
  MAX(si.created_at) AS last_sold_at
FROM public.products p
LEFT JOIN public.suppliers s ON s.id = p.supplier_id
LEFT JOIN public.inventory_batches b ON b.product_id = p.id
LEFT JOIN public.sale_items si ON si.product_id = p.id
GROUP BY p.id, s.name;

CREATE OR REPLACE VIEW public.v_batch_expiry_risk
WITH (security_invoker = true) AS
SELECT
  b.id AS batch_id,
  b.business_id,
  b.product_id,
  p.name AS product_name,
  p.sku,
  p.category_name,
  p.selling_price,
  b.batch_number,
  b.quantity,
  b.purchase_price,
  b.expiry_date,
  (b.expiry_date - CURRENT_DATE) AS days_remaining,
  (b.quantity * b.purchase_price)::NUMERIC(12, 2) AS purchase_value_at_risk,
  CASE
    WHEN b.expiry_date IS NULL THEN 'no_expiry'
    WHEN b.expiry_date < CURRENT_DATE THEN 'expired'
    WHEN b.expiry_date <= CURRENT_DATE + INTERVAL '3 days' THEN 'critical_3d'
    WHEN b.expiry_date <= CURRENT_DATE + INTERVAL '7 days' THEN 'high_7d'
    WHEN b.expiry_date <= CURRENT_DATE + INTERVAL '15 days' THEN 'watch_15d'
    ELSE 'safe'
  END AS risk_tier
FROM public.inventory_batches b
JOIN public.products p ON p.id = b.product_id
WHERE b.status IN ('active', 'expired') AND b.quantity > 0;

CREATE OR REPLACE VIEW public.v_sales_daily_summary
WITH (security_invoker = true) AS
SELECT
  s.business_id,
  DATE_TRUNC('day', s.sold_at)::DATE AS sale_date,
  COUNT(*)::INTEGER AS transaction_count,
  COALESCE(SUM(s.total_amount), 0)::NUMERIC(12, 2) AS revenue,
  COALESCE(SUM(s.total_cogs), 0)::NUMERIC(12, 2) AS cogs,
  COALESCE(SUM(s.gross_profit), 0)::NUMERIC(12, 2) AS gross_profit
FROM public.sales s
GROUP BY s.business_id, DATE_TRUNC('day', s.sold_at)::DATE;
