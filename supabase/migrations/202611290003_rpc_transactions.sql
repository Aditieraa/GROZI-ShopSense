-- ============================================================================
-- GROZI — Migration 0003: Transaction-Safe RPC Functions
-- ============================================================================

-- 1. Create a business during onboarding or from Settings, linking owner & default settings
CREATE OR REPLACE FUNCTION public.create_business_with_owner(
  p_name TEXT,
  p_owner_name TEXT,
  p_category TEXT DEFAULT 'Grocery',
  p_email TEXT DEFAULT '',
  p_phone TEXT DEFAULT '',
  p_address TEXT DEFAULT '',
  p_city TEXT DEFAULT '',
  p_pin_code TEXT DEFAULT '',
  p_description TEXT DEFAULT '',
  p_is_demo BOOLEAN DEFAULT FALSE
)
RETURNS public.businesses
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_business public.businesses;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Authentication required to create a business.';
  END IF;

  INSERT INTO public.businesses (
    owner_id, name, owner_name, category, email, phone, address, city, pin_code, description, is_demo
  )
  VALUES (
    v_user_id, trim(p_name), trim(p_owner_name), COALESCE(NULLIF(trim(p_category), ''), 'Grocery'),
    COALESCE(p_email, ''), COALESCE(p_phone, ''), COALESCE(p_address, ''),
    COALESCE(p_city, ''), COALESCE(p_pin_code, ''), COALESCE(p_description, ''), COALESCE(p_is_demo, FALSE)
  )
  RETURNING * INTO v_business;

  INSERT INTO public.business_members (business_id, user_id, role)
  VALUES (v_business.id, v_user_id, 'owner')
  ON CONFLICT (business_id, user_id) DO NOTHING;

  INSERT INTO public.business_settings (business_id)
  VALUES (v_business.id)
  ON CONFLICT (business_id) DO NOTHING;

  INSERT INTO public.product_categories (business_id, name, color_token)
  VALUES
    (v_business.id, 'Produce', 'var(--chart-violet)'),
    (v_business.id, 'Bakery', 'var(--chart-mint)'),
    (v_business.id, 'Pantry', 'var(--chart-coral)'),
    (v_business.id, 'Dairy & drinks', 'var(--chart-4)')
  ON CONFLICT (business_id, name) DO NOTHING;

  UPDATE public.profiles
  SET default_business_id = COALESCE(default_business_id, v_business.id),
      full_name = COALESCE(NULLIF(full_name, ''), trim(p_owner_name))
  WHERE id = v_user_id;

  INSERT INTO public.audit_logs (business_id, actor_id, action, entity_type, entity_id, details_json)
  VALUES (v_business.id, v_user_id, 'business.created', 'business', v_business.id, jsonb_build_object('name', v_business.name));

  RETURN v_business;
END;
$$;

-- 2. Transaction-safe stock adjustment with batch & movement logging
CREATE OR REPLACE FUNCTION public.adjust_inventory_stock(
  p_business_id UUID,
  p_product_id UUID,
  p_delta INTEGER,
  p_reason TEXT DEFAULT 'Manual stock adjustment',
  p_batch_id UUID DEFAULT NULL
)
RETURNS public.products
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_product public.products;
  v_allow_negative BOOLEAN := FALSE;
  v_new_stock INTEGER;
  v_movement_type TEXT;
  v_target_batch_id UUID := p_batch_id;
BEGIN
  IF v_user_id IS NULL OR NOT public.is_business_member(p_business_id) THEN
    RAISE EXCEPTION 'Unauthorized business access.';
  END IF;

  SELECT * INTO v_product
  FROM public.products
  WHERE id = p_product_id AND business_id = p_business_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Product not found for this business.';
  END IF;

  SELECT COALESCE(allow_negative_stock, FALSE) INTO v_allow_negative
  FROM public.business_settings
  WHERE business_id = p_business_id;

  v_new_stock := v_product.stock_quantity + p_delta;
  IF v_new_stock < 0 AND NOT v_allow_negative THEN
    RAISE EXCEPTION 'Insufficient stock for % (available: %, requested delta: %).', v_product.name, v_product.stock_quantity, p_delta;
  END IF;

  -- Clamp to 0 if product table constraint prevents negative stock
  IF v_new_stock < 0 THEN
    v_new_stock := 0;
  END IF;

  IF v_target_batch_id IS NOT NULL THEN
    UPDATE public.inventory_batches
    SET quantity = GREATEST(0, quantity + p_delta),
        status = CASE WHEN GREATEST(0, quantity + p_delta) = 0 THEN 'exhausted' ELSE 'active' END
    WHERE id = v_target_batch_id AND business_id = p_business_id AND product_id = p_product_id;
  ELSIF p_delta < 0 THEN
    -- FEFO deduction on nearest-expiring active batch
    SELECT id INTO v_target_batch_id
    FROM public.inventory_batches
    WHERE business_id = p_business_id AND product_id = p_product_id AND status = 'active' AND quantity > 0
    ORDER BY expiry_date ASC NULLS LAST, received_at ASC
    LIMIT 1;

    IF v_target_batch_id IS NOT NULL THEN
      UPDATE public.inventory_batches
      SET quantity = GREATEST(0, quantity + p_delta),
          status = CASE WHEN GREATEST(0, quantity + p_delta) = 0 THEN 'exhausted' ELSE 'active' END
      WHERE id = v_target_batch_id;
    END IF;
  END IF;

  UPDATE public.products
  SET stock_quantity = v_new_stock
  WHERE id = p_product_id
  RETURNING * INTO v_product;

  v_movement_type := CASE WHEN p_delta >= 0 THEN 'adjustment_in' ELSE 'adjustment_out' END;

  INSERT INTO public.stock_movements (
    business_id, product_id, batch_id, movement_type, quantity_delta,
    quantity_before, quantity_after, unit_cost, reference_type, reason, created_by
  )
  VALUES (
    p_business_id, p_product_id, v_target_batch_id, v_movement_type, p_delta,
    v_product.stock_quantity - p_delta, v_new_stock, v_product.purchase_price, 'manual', COALESCE(NULLIF(p_reason, ''), 'Manual adjustment'), v_user_id
  );

  RETURN v_product;
END;
$$;

-- 3. Transaction-safe POS sale recording with FEFO batch deduction & COGS calculation
CREATE OR REPLACE FUNCTION public.record_sale_transaction(
  p_business_id UUID,
  p_items JSONB,
  p_customer_name TEXT DEFAULT 'Walk-in customer',
  p_customer_phone TEXT DEFAULT '',
  p_payment_method TEXT DEFAULT 'cash',
  p_notes TEXT DEFAULT ''
)
RETURNS public.sales
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_allow_negative BOOLEAN := FALSE;
  v_sale public.sales;
  v_item JSONB;
  v_product public.products;
  v_batch RECORD;
  v_qty INTEGER;
  v_remaining INTEGER;
  v_deduct INTEGER;
  v_unit_price NUMERIC(12, 2);
  v_discount_pct NUMERIC(5, 2);
  v_line_total NUMERIC(12, 2);
  v_line_cogs NUMERIC(12, 2);
  v_subtotal NUMERIC(12, 2) := 0;
  v_discount_total NUMERIC(12, 2) := 0;
  v_total_amount NUMERIC(12, 2) := 0;
  v_total_cogs NUMERIC(12, 2) := 0;
  v_sale_number TEXT;
BEGIN
  IF v_user_id IS NULL OR NOT public.is_business_member(p_business_id) THEN
    RAISE EXCEPTION 'Unauthorized business access.';
  END IF;

  IF jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'At least one sale item is required.';
  END IF;

  SELECT COALESCE(allow_negative_stock, FALSE) INTO v_allow_negative
  FROM public.business_settings
  WHERE business_id = p_business_id;

  v_sale_number := 'SL-' || to_char(NOW(), 'YYMMDD-HH24MISS') || '-' || substr(gen_random_uuid()::text, 1, 4);

  INSERT INTO public.sales (
    business_id, sale_number, customer_name, customer_phone, payment_method, notes, sold_by
  )
  VALUES (
    p_business_id, v_sale_number, COALESCE(NULLIF(trim(p_customer_name), ''), 'Walk-in customer'),
    COALESCE(p_customer_phone, ''), COALESCE(NULLIF(p_payment_method, ''), 'cash'), COALESCE(p_notes, ''), v_user_id
  )
  RETURNING * INTO v_sale;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_qty := (v_item ->> 'quantity')::INTEGER;
    IF v_qty IS NULL OR v_qty <= 0 THEN
      RAISE EXCEPTION 'Sale item quantity must be positive.';
    END IF;

    SELECT * INTO v_product
    FROM public.products
    WHERE id = (v_item ->> 'product_id')::UUID AND business_id = p_business_id
    FOR UPDATE;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Product % not found in business.', v_item ->> 'product_id';
    END IF;

    IF v_product.stock_quantity < v_qty AND NOT v_allow_negative THEN
      RAISE EXCEPTION 'Insufficient stock for % (available: %, requested: %).', v_product.name, v_product.stock_quantity, v_qty;
    END IF;

    v_unit_price := COALESCE((v_item ->> 'unit_price')::NUMERIC, v_product.selling_price);
    v_discount_pct := COALESCE((v_item ->> 'discount_percent')::NUMERIC, 0);
    v_line_total := ROUND(v_qty * v_unit_price * (1 - v_discount_pct / 100.0), 2);
    v_subtotal := v_subtotal + ROUND(v_qty * v_unit_price, 2);
    v_discount_total := v_discount_total + ROUND(v_qty * v_unit_price * (v_discount_pct / 100.0), 2);
    v_total_amount := v_total_amount + v_line_total;

    -- FEFO batch allocation (never sell expired batches automatically)
    v_remaining := v_qty;
    v_line_cogs := 0;

    FOR v_batch IN
      SELECT *
      FROM public.inventory_batches
      WHERE business_id = p_business_id
        AND product_id = v_product.id
        AND status = 'active'
        AND quantity > 0
        AND (expiry_date IS NULL OR expiry_date >= CURRENT_DATE)
      ORDER BY expiry_date ASC NULLS LAST, received_at ASC
      FOR UPDATE
    LOOP
      EXIT WHEN v_remaining <= 0;
      v_deduct := LEAST(v_remaining, v_batch.quantity);
      v_remaining := v_remaining - v_deduct;
      v_line_cogs := v_line_cogs + (v_deduct * v_batch.purchase_price);

      UPDATE public.inventory_batches
      SET quantity = quantity - v_deduct,
          status = CASE WHEN quantity - v_deduct = 0 THEN 'exhausted' ELSE 'active' END
      WHERE id = v_batch.id;

      INSERT INTO public.sale_items (
        business_id, sale_id, product_id, batch_id, product_name,
        quantity, unit_price, unit_cost, discount_percent, line_total, line_cogs
      )
      VALUES (
        p_business_id, v_sale.id, v_product.id, v_batch.id, v_product.name,
        v_deduct, v_unit_price, v_batch.purchase_price, v_discount_pct,
        ROUND(v_deduct * v_unit_price * (1 - v_discount_pct / 100.0), 2),
        ROUND(v_deduct * v_batch.purchase_price, 2)
      );

      INSERT INTO public.stock_movements (
        business_id, product_id, batch_id, movement_type, quantity_delta,
        quantity_before, quantity_after, unit_cost, reference_type, reference_id, reason, created_by
      )
      VALUES (
        p_business_id, v_product.id, v_batch.id, 'sale', -v_deduct,
        v_product.stock_quantity, GREATEST(0, v_product.stock_quantity - v_deduct),
        v_batch.purchase_price, 'sale', v_sale.id, 'POS Sale ' || v_sale_number, v_user_id
      );
    END LOOP;

    -- Fallback if product had stock without batch records
    IF v_remaining > 0 THEN
      v_line_cogs := v_line_cogs + (v_remaining * v_product.purchase_price);

      INSERT INTO public.sale_items (
        business_id, sale_id, product_id, batch_id, product_name,
        quantity, unit_price, unit_cost, discount_percent, line_total, line_cogs
      )
      VALUES (
        p_business_id, v_sale.id, v_product.id, NULL, v_product.name,
        v_remaining, v_unit_price, v_product.purchase_price, v_discount_pct,
        ROUND(v_remaining * v_unit_price * (1 - v_discount_pct / 100.0), 2),
        ROUND(v_remaining * v_product.purchase_price, 2)
      );

      INSERT INTO public.stock_movements (
        business_id, product_id, batch_id, movement_type, quantity_delta,
        quantity_before, quantity_after, unit_cost, reference_type, reference_id, reason, created_by
      )
      VALUES (
        p_business_id, v_product.id, NULL, 'sale', -v_remaining,
        v_product.stock_quantity, GREATEST(0, v_product.stock_quantity - v_qty),
        v_product.purchase_price, 'sale', v_sale.id, 'POS Sale ' || v_sale_number, v_user_id
      );
    END IF;

    v_total_cogs := v_total_cogs + v_line_cogs;

    UPDATE public.products
    SET stock_quantity = GREATEST(0, stock_quantity - v_qty)
    WHERE id = v_product.id;
  END LOOP;

  UPDATE public.sales
  SET subtotal = v_subtotal,
      discount_amount = v_discount_total,
      total_amount = v_total_amount,
      total_cogs = v_total_cogs
  WHERE id = v_sale.id
  RETURNING * INTO v_sale;

  INSERT INTO public.audit_logs (business_id, actor_id, action, entity_type, entity_id, details_json)
  VALUES (p_business_id, v_user_id, 'sale.recorded', 'sale', v_sale.id, jsonb_build_object('sale_number', v_sale_number, 'total_amount', v_total_amount));

  RETURN v_sale;
END;
$$;

-- 4. Transaction-safe purchase order receiving (creates batches + updates stock + logs movements)
CREATE OR REPLACE FUNCTION public.receive_purchase_order(
  p_business_id UUID,
  p_purchase_order_id UUID
)
RETURNS public.purchase_orders
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_po public.purchase_orders;
  v_item RECORD;
  v_product public.products;
  v_batch_id UUID;
  v_batch_no TEXT;
BEGIN
  IF v_user_id IS NULL OR NOT public.is_business_member(p_business_id) THEN
    RAISE EXCEPTION 'Unauthorized business access.';
  END IF;

  SELECT * INTO v_po
  FROM public.purchase_orders
  WHERE id = p_purchase_order_id AND business_id = p_business_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Purchase order not found.';
  END IF;

  IF v_po.status = 'received' THEN
    RETURN v_po;
  END IF;

  IF v_po.status = 'cancelled' THEN
    RAISE EXCEPTION 'Cancelled purchase order cannot be received.';
  END IF;

  FOR v_item IN
    SELECT * FROM public.purchase_order_items WHERE purchase_order_id = v_po.id
  LOOP
    SELECT * INTO v_product
    FROM public.products
    WHERE id = v_item.product_id AND business_id = p_business_id
    FOR UPDATE;

    v_batch_no := COALESCE(NULLIF(v_item.batch_number, ''), v_po.po_number || '-' || substr(v_item.id::text, 1, 4));

    INSERT INTO public.inventory_batches (
      business_id, product_id, batch_number, quantity, initial_quantity,
      purchase_price, expiry_date, supplier_id, purchase_order_id, status
    )
    VALUES (
      p_business_id, v_item.product_id, v_batch_no, v_item.quantity_ordered, v_item.quantity_ordered,
      v_item.unit_cost, v_item.expiry_date, v_po.supplier_id, v_po.id, 'active'
    )
    ON CONFLICT (business_id, product_id, batch_number)
    DO UPDATE SET
      quantity = public.inventory_batches.quantity + EXCLUDED.quantity,
      initial_quantity = public.inventory_batches.initial_quantity + EXCLUDED.initial_quantity,
      status = 'active'
    RETURNING id INTO v_batch_id;

    UPDATE public.products
    SET stock_quantity = stock_quantity + v_item.quantity_ordered,
        purchase_price = CASE WHEN v_item.unit_cost > 0 THEN v_item.unit_cost ELSE purchase_price END
    WHERE id = v_item.product_id;

    UPDATE public.purchase_order_items
    SET quantity_received = quantity_ordered
    WHERE id = v_item.id;

    INSERT INTO public.stock_movements (
      business_id, product_id, batch_id, movement_type, quantity_delta,
      quantity_before, quantity_after, unit_cost, reference_type, reference_id, reason, created_by
    )
    VALUES (
      p_business_id, v_item.product_id, v_batch_id, 'purchase_receipt', v_item.quantity_ordered,
      v_product.stock_quantity, v_product.stock_quantity + v_item.quantity_ordered,
      v_item.unit_cost, 'purchase_order', v_po.id, 'Received PO ' || v_po.po_number, v_user_id
    );
  END LOOP;

  UPDATE public.purchase_orders
  SET status = 'received',
      received_at = NOW()
  WHERE id = v_po.id
  RETURNING * INTO v_po;

  INSERT INTO public.audit_logs (business_id, actor_id, action, entity_type, entity_id, details_json)
  VALUES (p_business_id, v_user_id, 'purchase_order.received', 'purchase_order', v_po.id, jsonb_build_object('po_number', v_po.po_number));

  RETURN v_po;
END;
$$;
