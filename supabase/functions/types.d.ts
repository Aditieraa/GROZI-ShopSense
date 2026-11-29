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
  export type SupabaseQueryResult<T = Record<string, unknown>> = {
    data: T[] | null;
    error: { message: string } | null;
  };
  export type SupabaseSingleResult<T = Record<string, unknown>> = {
    data: T | null;
    error: { message: string } | null;
  };
  export type SupabaseClient = {
    auth: {
      getUser(): Promise<{ data: { user: { id: string } | null }; error: unknown }>;
    };
    from(table: string): any;
  };
  export function createClient(
    url: string,
    key: string,
    options?: Record<string, unknown>,
  ): SupabaseClient;
}
