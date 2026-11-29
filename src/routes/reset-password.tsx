import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Check, Store } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { groziApi } from "@/lib/grozi-api";
import { pageMeta } from "@/lib/route-meta";

export const Route = createFileRoute("/reset-password")({
  head: () => pageMeta("Reset password", "Set a new password for your GROZI account."),
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (password !== confirm) {
      toast.error("Passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      await groziApi.updatePassword(password);
      toast.success("Password updated. Redirecting to workspace…");
      void navigate({ to: "/workspace/overview" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not update password.");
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
          Set a new password
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Choose a strong password of at least 6 characters.
        </p>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <div>
            <Label htmlFor="new-pw">New password</Label>
            <Input
              id="new-pw"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1.5 h-11"
            />
          </div>
          <div>
            <Label htmlFor="confirm-pw">Confirm password</Label>
            <Input
              id="confirm-pw"
              type="password"
              required
              minLength={6}
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              className="mt-1.5 h-11"
            />
          </div>
          <Button disabled={loading} className="h-11 w-full rounded-xl">
            <Check size={16} /> {loading ? "Updating…" : "Update password"}
          </Button>
        </form>
      </div>
    </main>
  );
}
