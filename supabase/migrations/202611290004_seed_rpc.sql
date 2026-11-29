-- ============================================================================
-- GROZI — Migration 0004: Indian Kaggle BigBasket Store Seed RPC
-- Source dataset: BigBasket Entire Product List (surajjha25/bigbasket-entire-product-list-28k-rows)
-- Clearly marked is_demo = TRUE so demo data is never mixed with live entries.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.seed_demo_grocery_store(p_business_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_s1 UUID := gen_random_uuid();
  v_s2 UUID := gen_random_uuid();
  v_s3 UUID := gen_random_uuid();
  v_p_sapota UUID := gen_random_uuid();
  v_p_cabbage UUID := gen_random_uuid();
  v_p_lemon UUID := gen_random_uuid();
  v_p_bstem UUID := gen_random_uuid();
  v_p_bread UUID := gen_random_uuid();
  v_p_milk UUID := gen_random_uuid();
  v_p_badam UUID := gen_random_uuid();
  v_p_cheese UUID := gen_random_uuid();
  v_p_turmeric UUID := gen_random_uuid();
  v_p_chhole UUID := gen_random_uuid();
  v_p_oil UUID := gen_random_uuid();
  v_p_dhania UUID := gen_random_uuid();
  v_p_cookies UUID := gen_random_uuid();
  v_p_poha UUID := gen_random_uuid();
  v_p_oats UUID := gen_random_uuid();
  v_p_chai UUID := gen_random_uuid();
  v_p_spicedtea UUID := gen_random_uuid();
  v_p_sugarcane UUID := gen_random_uuid();
  v_p_haldi UUID := gen_random_uuid();
  v_p_coffee UUID := gen_random_uuid();
  v_po_id UUID := gen_random_uuid();
  v_camp_id UUID := gen_random_uuid();
  v_day INTEGER;
  v_sale_id UUID;
  v_sold_at TIMESTAMPTZ;
  v_sap_qty INTEGER;
  v_lem_qty INTEGER;
  v_brd_qty INTEGER;
  v_chai_qty INTEGER;
  v_ck_qty INTEGER;
BEGIN
  IF v_user_id IS NULL OR NOT public.is_business_member(p_business_id) THEN
    RAISE EXCEPTION 'Unauthorized business access.';
  END IF;

  UPDATE public.businesses SET is_demo = TRUE WHERE id = p_business_id;
  UPDATE public.business_settings SET currency_code = 'INR', timezone = 'Asia/Kolkata' WHERE business_id = p_business_id;

  -- Indian Suppliers
  INSERT INTO public.suppliers (id, business_id, name, contact_person, phone, email, address, lead_days)
  VALUES
    (v_s1, p_business_id, 'Sahyadri Agri & Fresh Farms', 'Ramesh Deshpande', '+91 98230 11842', 'orders@sahyadrifresh.in', 'APMC Market Yard, Nashik', 2),
    (v_s2, p_business_id, 'Anand Dairy & Bakery Distributors', 'Kavita Joshi', '+91 98451 67210', 'supply@ananddairy.in', 'Yeshwanthpur, Bengaluru', 1),
    (v_s3, p_business_id, 'Deccan Kirana Wholesale Hub', 'Suresh Iyer', '+91 99001 54321', 'dispatch@deccankirana.in', 'KR Market Block, Bengaluru', 3);

  -- 20 Curated Indian SKUs from Kaggle BigBasket Products dataset
  INSERT INTO public.products (
    id, business_id, category_name, supplier_id, name, sku, barcode, description,
    unit, purchase_price, selling_price, stock_quantity, min_stock_threshold, max_stock_threshold, icon, is_demo
  )
  VALUES
    (v_p_sapota, p_business_id, 'Fruits & Vegetables', v_s1, 'Sapota - Organically Grown', 'BB-116', '890101000116', 'Fresho organically grown sweet sapota (500g)', '500g pack', 26.00, 35.00, 16, 20, 60, '🥝', TRUE),
    (v_p_cabbage, p_business_id, 'Fruits & Vegetables', v_s1, 'Cabbage - Red', 'BB-123', '890101000123', 'Fresho fresh red cabbage', 'head', 17.00, 23.00, 9, 12, 35, '🥬', TRUE),
    (v_p_lemon, p_business_id, 'Fruits & Vegetables', v_s1, 'Lemon - Organically Grown', 'BB-226', '890101000226', 'Fresho farm-picked organic lemons', '250g pack', 24.00, 33.60, 5, 14, 45, '🍋', TRUE),
    (v_p_bstem, p_business_id, 'Fruits & Vegetables', v_s1, 'Banana Stem - Diced', 'BB-233', '890101000233', 'Fresho neatly cleaned and diced banana stem', 'pack', 23.00, 32.00, 14, 8, 30, '🥒', TRUE),
    (v_p_bread, p_business_id, 'Bakery, Cakes & Dairy', v_s2, 'Bread - Fruit', 'BB-146', '890101000146', 'English Oven tutti fruity fruit bread', 'pack', 15.00, 20.00, 6, 10, 30, '🍞', TRUE),
    (v_p_milk, p_business_id, 'Bakery, Cakes & Dairy', v_s2, 'Topp Up Milk - Elaichi', 'BB-093', '890101000093', 'Gowardhan 100% cow elaichi flavoured milk', 'pack', 62.00, 80.01, 22, 10, 40, '🥛', TRUE),
    (v_p_badam, p_business_id, 'Bakery, Cakes & Dairy', v_s2, 'Kool - Badam', 'BB-372', '890101000372', 'Amul Kool refreshing badam milk beverage', 'bottle', 15.00, 20.00, 36, 15, 60, '🧋', TRUE),
    (v_p_cheese, p_business_id, 'Bakery, Cakes & Dairy', v_s2, 'Cheese Spread - Asli Pepper', 'BB-944', '890101000944', 'Britannia creamy cow milk cheese spread', 'tub', 78.00, 101.25, 11, 8, 25, '🧀', TRUE),
    (v_p_turmeric, p_business_id, 'Foodgrains, Oil & Masala', v_s3, 'Turmeric Powder/Arisina Pudi', 'BB-145', '890101000145', 'Aashirvaad bright yellow turmeric powder', 'pack', 22.00, 32.00, 28, 12, 50, '🫙', TRUE),
    (v_p_chhole, p_business_id, 'Foodgrains, Oil & Masala', v_s3, 'Masala - Punjabi Chhole', 'BB-313', '890101000313', 'Tata Sampann Punjabi Chhole spice blend', 'pack', 21.00, 28.05, 30, 10, 50, '🌶️', TRUE),
    (v_p_oil, p_business_id, 'Foodgrains, Oil & Masala', v_s3, 'Rice Bran Oil', 'BB-492', '890101000492', 'Fortune physically refined Rice Bran Health Oil', '1L pouch', 142.00, 173.00, 19, 10, 40, '🫗', TRUE),
    (v_p_dhania, p_business_id, 'Foodgrains, Oil & Masala', v_s3, 'Dhania - Dal', 'BB-036', '890101000036', 'bb Royal roasted salted split coriander seeds', 'pack', 74.00, 98.00, 38, 8, 30, '🌾', TRUE),
    (v_p_cookies, p_business_id, 'Snacks & Branded Foods', v_s2, 'Good Day Cashew Cookies', 'BB-1088', '890101001088', 'Britannia Good Day rich cashew cookies', 'pack', 42.00, 53.64, 29, 12, 50, '🍪', TRUE),
    (v_p_poha, p_business_id, 'Snacks & Branded Foods', v_s3, 'Ready To Eat - Khatta Meetha Poha', 'BB-336', '890101000336', 'MTR instant breakfast Khatta Meetha Poha cup', 'cup', 46.00, 60.00, 17, 10, 36, '🥣', TRUE),
    (v_p_oats, p_business_id, 'Snacks & Branded Foods', v_s3, 'Masala Oats - Veggie Twist', 'BB-340', '890101000340', 'Saffola wholegrain masala oats with veggies', 'pack', 145.00, 180.00, 24, 8, 30, '🍲', TRUE),
    (v_p_chai, p_business_id, 'Beverages', v_s3, 'Quick Chai Masala', 'BB-579', '890101000579', 'Tata Tea Quick Chai premix masala flavour', 'pack', 84.00, 109.20, 21, 10, 45, '☕', TRUE),
    (v_p_spicedtea, p_business_id, 'Beverages', v_s3, 'Spiced Tea - Blend Of 7 Spices', 'BB-117', '890101000117', 'Wagh Bakri tea blended with 7 Indian spices', 'pack', 118.00, 150.00, 34, 10, 36, '🫖', TRUE),
    (v_p_sugarcane, p_business_id, 'Beverages', v_s2, 'Fruit Power - Masala Sugarcane', 'BB-031', '890101000031', 'Real Masala Sugarcane drink 200ml', '200ml pack', 14.00, 19.00, 0, 12, 48, '🥤', TRUE),
    (v_p_haldi, p_business_id, 'Beverages', v_s3, 'Haldi Doodh Mix With Cardamom', 'BB-3793', '890101003793', 'Tata Sampann Haldi Milk Mix with cardamom & pepper', 'box', 66.00, 85.00, 15, 8, 30, '🥛', TRUE),
    (v_p_coffee, p_business_id, 'Beverages', v_s3, 'Sunrise Instant Coffee', 'BB-4512', '890101004512', 'Nescafe Sunrise 70% coffee 30% chicory blend', 'jar', 54.00, 70.54, 18, 8, 30, '☕', TRUE);

  -- Multi-batch inventory tracking
  INSERT INTO public.inventory_batches (
    business_id, product_id, batch_number, quantity, initial_quantity, purchase_price, manufacturing_date, expiry_date, supplier_id, status
  )
  VALUES
    (p_business_id, v_p_sapota, 'SAP-IND-01', 10, 24, 26.00, CURRENT_DATE - 3, CURRENT_DATE + 3, v_s1, 'active'),
    (p_business_id, v_p_sapota, 'SAP-IND-02', 6, 12, 26.00, CURRENT_DATE - 1, CURRENT_DATE + 7, v_s1, 'active'),
    (p_business_id, v_p_cabbage, 'CAB-RED-01', 9, 20, 17.00, CURRENT_DATE - 3, CURRENT_DATE + 2, v_s1, 'active'),
    (p_business_id, v_p_lemon, 'LEM-ORG-01', 5, 25, 24.00, CURRENT_DATE - 2, CURRENT_DATE + 6, v_s1, 'active'),
    (p_business_id, v_p_bstem, 'BST-EXP-01', 14, 14, 23.00, CURRENT_DATE - 6, CURRENT_DATE - 1, v_s1, 'expired'),
    (p_business_id, v_p_bread, 'BRD-FRT-01', 6, 20, 15.00, CURRENT_DATE - 1, CURRENT_DATE + 1, v_s2, 'active'),
    (p_business_id, v_p_milk, 'GOW-MLK-01', 22, 30, 62.00, CURRENT_DATE - 5, CURRENT_DATE + 14, v_s2, 'active'),
    (p_business_id, v_p_badam, 'AML-BDM-01', 36, 48, 15.00, CURRENT_DATE - 6, CURRENT_DATE + 21, v_s2, 'active'),
    (p_business_id, v_p_cheese, 'BRT-CHS-01', 11, 18, 78.00, CURRENT_DATE - 12, CURRENT_DATE + 5, v_s2, 'active'),
    (p_business_id, v_p_turmeric, 'ASH-TUR-01', 28, 40, 22.00, CURRENT_DATE - 20, CURRENT_DATE + 120, v_s3, 'active'),
    (p_business_id, v_p_chhole, 'TAT-CHL-01', 30, 40, 21.00, CURRENT_DATE - 15, CURRENT_DATE + 95, v_s3, 'active'),
    (p_business_id, v_p_oil, 'FOR-RBO-01', 19, 28, 142.00, CURRENT_DATE - 18, CURRENT_DATE + 140, v_s3, 'active'),
    (p_business_id, v_p_dhania, 'BBR-DHN-01', 38, 40, 74.00, CURRENT_DATE - 30, CURRENT_DATE + 110, v_s3, 'active'),
    (p_business_id, v_p_cookies, 'BRT-GDY-01', 29, 45, 42.00, CURRENT_DATE - 12, CURRENT_DATE + 65, v_s2, 'active'),
    (p_business_id, v_p_poha, 'MTR-PHA-01', 17, 24, 46.00, CURRENT_DATE - 14, CURRENT_DATE + 45, v_s3, 'active'),
    (p_business_id, v_p_oats, 'SAF-OAT-01', 24, 26, 145.00, CURRENT_DATE - 28, CURRENT_DATE + 75, v_s3, 'active'),
    (p_business_id, v_p_chai, 'TAT-CHA-01', 21, 36, 84.00, CURRENT_DATE - 10, CURRENT_DATE + 90, v_s3, 'active'),
    (p_business_id, v_p_spicedtea, 'WGB-TEA-01', 34, 36, 118.00, CURRENT_DATE - 28, CURRENT_DATE + 130, v_s3, 'active'),
    (p_business_id, v_p_haldi, 'TAT-HLD-01', 15, 20, 66.00, CURRENT_DATE - 20, CURRENT_DATE + 4, v_s3, 'active'),
    (p_business_id, v_p_coffee, 'NES-SUN-01', 18, 24, 54.00, CURRENT_DATE - 15, CURRENT_DATE + 150, v_s3, 'active');

  -- 28 days of realistic Indian store sales for forecasting & affinity analytics
  FOR v_day IN 1..28 LOOP
    v_sold_at := NOW() - (v_day || ' days')::INTERVAL;
    v_sap_qty := 4 + (v_day % 3) + CASE WHEN EXTRACT(DOW FROM v_sold_at) IN (0, 5, 6) THEN 2 ELSE 0 END;
    v_lem_qty := 3 + (v_day % 2) + CASE WHEN v_day <= 7 THEN 2 ELSE 0 END;
    v_brd_qty := 3 + (v_day % 3) + CASE WHEN v_day <= 7 THEN 1 ELSE 0 END;
    v_chai_qty := 3 + (v_day % 2);
    v_ck_qty := 3 + (v_day % 3);

    v_sale_id := gen_random_uuid();
    INSERT INTO public.sales (
      id, business_id, sale_number, customer_name, payment_method,
      subtotal, discount_amount, total_amount, total_cogs, sold_by, sold_at, is_demo
    )
    VALUES (
      v_sale_id,
      p_business_id,
      'INV-' || (1000 + v_day),
      CASE WHEN v_day % 3 = 0 THEN 'Priya Nair' WHEN v_day % 3 = 1 THEN 'Rohan Deshmukh' ELSE 'Ananya Iyer' END,
      CASE WHEN v_day % 3 = 0 THEN 'cash' ELSE 'upi' END,
      ROUND((v_sap_qty * 35 + v_lem_qty * 33.6 + v_brd_qty * 20 + v_chai_qty * 109.2 + v_ck_qty * 53.64)::NUMERIC, 2),
      0,
      ROUND((v_sap_qty * 35 + v_lem_qty * 33.6 + v_brd_qty * 20 + v_chai_qty * 109.2 + v_ck_qty * 53.64)::NUMERIC, 2),
      ROUND((v_sap_qty * 26 + v_lem_qty * 24 + v_brd_qty * 15 + v_chai_qty * 84 + v_ck_qty * 42)::NUMERIC, 2),
      v_user_id,
      v_sold_at,
      TRUE
    );

    INSERT INTO public.sale_items (business_id, sale_id, product_id, product_name, quantity, unit_price, unit_cost, line_total, line_cogs, created_at)
    VALUES
      (p_business_id, v_sale_id, v_p_sapota, 'Sapota - Organically Grown', v_sap_qty, 35.00, 26.00, ROUND(v_sap_qty * 35.00, 2), ROUND(v_sap_qty * 26.00, 2), v_sold_at),
      (p_business_id, v_sale_id, v_p_lemon, 'Lemon - Organically Grown', v_lem_qty, 33.60, 24.00, ROUND(v_lem_qty * 33.60, 2), ROUND(v_lem_qty * 24.00, 2), v_sold_at),
      (p_business_id, v_sale_id, v_p_bread, 'Bread - Fruit', v_brd_qty, 20.00, 15.00, ROUND(v_brd_qty * 20.00, 2), ROUND(v_brd_qty * 15.00, 2), v_sold_at),
      (p_business_id, v_sale_id, v_p_chai, 'Quick Chai Masala', v_chai_qty, 109.20, 84.00, ROUND(v_chai_qty * 109.20, 2), ROUND(v_chai_qty * 84.00, 2), v_sold_at),
      (p_business_id, v_sale_id, v_p_cookies, 'Good Day Cashew Cookies', v_ck_qty, 53.64, 42.00, ROUND(v_ck_qty * 53.64, 2), ROUND(v_ck_qty * 42.00, 2), v_sold_at);
  END LOOP;

  -- Sample PO
  INSERT INTO public.purchase_orders (id, business_id, supplier_id, po_number, status, expected_delivery_date, ordered_at, subtotal, notes, created_by)
  VALUES (v_po_id, p_business_id, v_s1, 'PO-1049', 'ordered', CURRENT_DATE + 2, NOW() - INTERVAL '1 day', 760.00, 'Urgent fresh produce replenishment', v_user_id);

  INSERT INTO public.purchase_order_items (business_id, purchase_order_id, product_id, quantity_ordered, unit_cost, expiry_date, batch_number)
  VALUES
    (p_business_id, v_po_id, v_p_sapota, 20, 26.00, CURRENT_DATE + 8, 'SAP-IND-03'),
    (p_business_id, v_po_id, v_p_lemon, 10, 24.00, CURRENT_DATE + 10, 'LEM-ORG-02');

  -- Sample WhatsApp & In-Store Rescue Campaign
  INSERT INTO public.marketing_campaigns (
    id, business_id, title, headline, description, objective, discount_percentage, duration_days,
    language, channel, whatsapp_message, whatsapp_share_url, social_caption, instore_display_text,
    poster_headline, poster_subtext, status, projected_sell_through_pct, estimated_rescue_value, created_by
  )
  VALUES (
    v_camp_id, p_business_id,
    'Evening Chai & Bakery Rescue · 20% off',
    'Fresh evening deals from Annapurna Kirana!',
    'Save 20% today on English Oven Fruit Bread (₹16) & Fresho Organic Sapota (₹28) while fresh stock lasts.',
    'Move near-expiry stock', 20, 2, 'English', 'WhatsApp',
    'FRESH DEALS! Get 20% OFF English Oven Fruit Bread (₹16) & Fresho Organic Sapota (₹28) today!',
    'https://wa.me/?text=FRESH%20DEALS!%20Get%2020%25%20OFF%20Fruit%20Bread%20%26%20Sapota%20today!',
    'Neighborhood Rescue Deals — 20% off in-date bread & fresh sapota!',
    'FRESH RESCUE: 20% OFF Fruit Bread (₹16) & Fresho Sapota (₹28)',
    'Fresh evening deals from Annapurna Kirana!',
    '20% OFF selected in-date produce & bakery',
    'ready', 76, 590.00, v_user_id
  );

  INSERT INTO public.campaign_products (business_id, campaign_id, product_id, original_price, discounted_price, discount_percentage, quantity_allocated)
  VALUES
    (p_business_id, v_camp_id, v_p_sapota, 35.00, 28.00, 20, 16),
    (p_business_id, v_camp_id, v_p_bread, 20.00, 16.00, 20, 6);

  INSERT INTO public.stock_movements (business_id, product_id, movement_type, quantity_delta, quantity_before, quantity_after, unit_cost, reason, created_by)
  VALUES
    (p_business_id, v_p_lemon, 'sale', -6, 11, 5, 24.00, 'Morning UPI checkout (INV-1028)', v_user_id),
    (p_business_id, v_p_badam, 'purchase_receipt', 24, 12, 36, 15.00, 'Received PO-1048 from Anand Dairy', v_user_id);

  INSERT INTO public.notifications (business_id, notification_type, title, message, action_route, severity, dedupe_key)
  VALUES
    (p_business_id, 'expired_batch', '1 expired batch blocked from sale', 'Fresho Banana Stem - Diced (BST-EXP-01) expired yesterday. Write off batch.', '/workspace/expiry', 'critical', 'demo-expired-bstem'),
    (p_business_id, 'upcoming_expiry', '5 batches approaching expiry', 'English Oven Fruit Bread (1d) & Fresho Red Cabbage (2d) ready for WhatsApp rescue.', '/workspace/expiry', 'warning', 'demo-upcoming-expiry'),
    (p_business_id, 'out_of_stock', 'Real Masala Sugarcane is out of stock', 'Create a purchase order with Anand Dairy Distributors.', '/workspace/forecast', 'critical', 'demo-oos-sugarcane');
END;
$$;
