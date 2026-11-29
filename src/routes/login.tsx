import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { ArrowRight, Eye, EyeOff, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { groziApi } from "@/lib/grozi-api";
import { pageMeta } from "@/lib/route-meta";
import { BrandLogo } from "@/components/grozi/brand-logo";
import { LanguageSelector } from "@/components/grozi/language-selector";
import { useLanguage } from "@/lib/language";

export const Route = createFileRoute("/login")({
  head: () => pageMeta("Log in", "Open your GROZI workspace."),
  component: LoginPage,
});

function LoginPage() {
  const { t } = useLanguage();
  const [show, setShow] = useState(false);
  const [forgotMode, setForgotMode] = useState(false);
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const navigate = useNavigate();

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    try {
      if (forgotMode) {
        await groziApi.requestPasswordReset(email);
        toast.success("Password reset link sent. Check your inbox.");
        setForgotMode(false);
      } else {
        await groziApi.signIn(email, password);
        toast.success("Welcome back to GROZI");
        void navigate({ to: "/workspace/overview" });
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Authentication failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="grid min-h-screen bg-background lg:grid-cols-2">
      <section className="relative hidden overflow-hidden bg-[linear-gradient(145deg,#8064d9,#6850bd)] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="flex items-center justify-between gap-4">
          <Link to="/" aria-label="GROZI home">
            <BrandLogo inverted />
          </Link>
          <LanguageSelector />
        </div>
        <div>
          <p className="text-sm font-bold uppercase tracking-[.18em] text-white/65">
            Smart Inventory. Smarter Commerce.
          </p>
          <h1 className="display-font mt-4 max-w-lg text-5xl font-extrabold leading-tight">
            Good decisions start with a clearer shelf.
          </h1>
          <div className="mt-10 flex gap-3 text-5xl">
            🥑 <span className="translate-y-7">🥬</span> 🍓
          </div>
        </div>
        <p className="text-sm text-white/70">Built for the people behind neighbourhood shops.</p>
      </section>
      <section className="flex items-center justify-center px-5 py-12">
        <div className="w-full max-w-md">
          <div className="flex items-center justify-between gap-3 lg:hidden">
            <Link to="/" aria-label="GROZI home">
              <BrandLogo />
            </Link>
            <LanguageSelector />
          </div>
          <p className="mt-10 text-sm font-bold uppercase tracking-[.14em] text-primary">
            {forgotMode ? t("Reset access") : t("Welcome back")}
          </p>
          <h2 className="display-font mt-2 text-3xl font-extrabold text-brand-ink">
            {forgotMode ? t("Recover your password.") : t("Log in to your workspace.")}
          </h2>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            {forgotMode
              ? "Enter your store email and we will send a secure reset link."
              : "Sign in with your merchant account or explore the live demo workspace."}
          </p>
          <form onSubmit={submit} className="mt-8 space-y-4">
            <div>
              <Label htmlFor="email">Email address</Label>
              <Input
                id="email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="aarav@annapurnakirana.in"
                className="mt-1.5 h-11"
              />
            </div>
            {!forgotMode && (
              <div>
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Password</Label>
                  <button
                    type="button"
                    onClick={() => setForgotMode(true)}
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    Forgot password?
                  </button>
                </div>
                <div className="relative mt-1.5">
                  <Input
                    id="password"
                    type={show ? "text" : "password"}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="h-11 pr-11"
                  />
                  <button
                    type="button"
                    aria-label="Toggle password visibility"
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground"
                    onClick={() => setShow(!show)}
                  >
                    {show ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>
            )}
            <Button disabled={loading} className="h-11 w-full rounded-xl">
              {loading ? (
                "Please wait…"
              ) : forgotMode ? (
                <>
                  Send reset link <KeyRound size={16} />
                </>
              ) : (
                <>
                  Log in <ArrowRight size={16} />
                </>
              )}
            </Button>
          </form>

          {forgotMode ? (
            <button
              type="button"
              onClick={() => setForgotMode(false)}
              className="mt-4 w-full text-center text-sm font-semibold text-primary hover:underline"
            >
              Back to log in
            </button>
          ) : (
            <div className="mt-4">
              <Button asChild variant="outline" className="h-11 w-full rounded-xl">
                <Link to="/workspace/overview">{t("Explore Demo Store (no login required)")}</Link>
              </Button>
            </div>
          )}

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {t("New to GROZI?")}{" "}
            <Link to="/signup" className="font-bold text-primary">
              {t("Create your account")}
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}
