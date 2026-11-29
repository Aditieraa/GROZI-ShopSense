import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Check, Store } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { pageMeta } from "@/lib/route-meta";

export const Route = createFileRoute("/reset-password")({
  head: () => pageMeta("Open demo", "Open the no-login GROZI evaluation workspace."),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    try {
      toast.success("Demo access is already open. Redirecting to the workspace…");
      void navigate({ to: "/workspace/overview" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not open the demo workspace.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-5 py-12">
      <div className="w-full max-w-md rounded-3xl border border-border bg-card p-8 shadow-soft">
        <Link
          to="/"
          className="display-font flex items-center gap-2 text-xl font-extrabold text-brand-ink"
        >
          <span className="grid size-10 place-items-center rounded-2xl brand-gradient text-white">
            <Store size={19} />
          </span>
          grozi.
        </Link>
        <h1 className="display-font mt-6 text-2xl font-extrabold text-brand-ink">
          Open the demo workspace
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Passwords are not required in this evaluation build. All GROZI workflows are available in
          the open demo.
        </p>
        <form onSubmit={submit} className="mt-6">
          <Button disabled={loading} className="h-11 w-full rounded-xl">
            <Check size={16} /> {loading ? "Opening…" : "Open demo workspace"}
          </Button>
        </form>
      </div>
    </main>
  );
}
