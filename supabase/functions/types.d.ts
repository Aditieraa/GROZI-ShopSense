declare namespace Deno {
  export const env: {
    get(key: string): string | undefined;
  };
}

declare module "https://deno.land/std@0.224.0/http/server.ts" {
  export function serve(
    handler: (req: Request) => Response | Promise<Response>,
  ): Promise<void> | void;
}

declare module "https://esm.sh/@supabase/supabase-js@2.49.1" {
  export type SupabaseRow = {
    id: string;
    name: string;
    sku: string;
    city: string;
    category: string;
    category_name: string;
    unit: string;
    stock_quantity: number;
    min_stock_threshold: number;
    purchase_price: number;
    selling_price: number;
    product_id: string;
    product_name: string;
    batch_id: string;
    batch_number: string;
    quantity: number;
    expiry_date: string | null;
    days_remaining: number;
    risk_tier: string;
    purchase_value_at_risk: number;
    line_total: number;
    line_cogs: number;
    created_at: string;
    supplier_id: string;
    lead_days: number;
    horizon_days: number;
    predicted_demand: number;
    recommended_reorder_qty: number;
    days_until_stockout: number;
    confidence_score: number;
    role: string;
  };
  export type SupabaseQueryResult<T = SupabaseRow> = {
    data: T[] | null;
    error: { message: string } | null;
  };
  export type SupabaseSingleResult<T = SupabaseRow> = {
    data: T | null;
    error: { message: string } | null;
  };
  export interface SupabaseQueryBuilder extends PromiseLike<SupabaseQueryResult> {
    select(columns?: string): SupabaseQueryBuilder;
    insert(values: unknown): SupabaseQueryBuilder;
    update(values: unknown): SupabaseQueryBuilder;
    upsert(values: unknown, options?: Record<string, unknown>): SupabaseQueryBuilder;
    eq(column: string, value: unknown): SupabaseQueryBuilder;
    in(column: string, values: unknown[]): SupabaseQueryBuilder;
    gt(column: string, value: unknown): SupabaseQueryBuilder;
    gte(column: string, value: unknown): SupabaseQueryBuilder;
    order(column: string, options?: { ascending?: boolean }): SupabaseQueryBuilder;
    single(): Promise<SupabaseSingleResult>;
    maybeSingle(): Promise<SupabaseSingleResult>;
  }
  export type SupabaseClient = {
    auth: {
      getUser(): Promise<{ data: { user: { id: string } | null }; error: unknown }>;
    };
    from(table: string): SupabaseQueryBuilder;
  };
  export function createClient(
    url: string,
    key: string,
    options?: Record<string, unknown>,
  ): SupabaseClient;
}
