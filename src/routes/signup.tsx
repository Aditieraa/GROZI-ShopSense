import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { ArrowRight, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Textarea } from "@/components/ui/textarea";
import { groziApi } from "@/lib/grozi-api";
import { pageMeta } from "@/lib/route-meta";
import { BrandLogo } from "@/components/grozi/brand-logo";
import { LanguageSelector } from "@/components/grozi/language-selector";
import { useLanguage } from "@/lib/language";

export const Route = createFileRoute("/signup")({
  head: () => pageMeta("Create account", "Set up your GROZI workspace."),
  component: SignupPage,
});

function SignupPage() {
  const { t } = useLanguage();
  const [step, setStep] = useState(1);
  const [loading, setLoading] = useState(false);
  const [businessName, setBusinessName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [category, setCategory] = useState("Grocery");
  const [description, setDescription] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [pinCode, setPinCode] = useState("");
  const [password, setPassword] = useState("");
  const [seedDemoData, setSeedDemoData] = useState(true);
  const navigate = useNavigate();

  const next = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (step === 1) {
      setStep(2);
      return;
    }

    setLoading(true);
    try {
      const result = await groziApi.signUpWithBusiness({
        email,
        password,
        businessName,
        ownerName,
        category,
        phone,
        address,
        city,
        pinCode,
        description,
        seedDemoData,
      });
      if (result.requiresEmailConfirmation) {
        toast.success("Account created! Please confirm your email to sign in.");
        void navigate({ to: "/login" });
      } else {
        toast.success("Your GROZI workspace is ready");
        void navigate({ to: "/workspace/overview" });
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create workspace.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_85%_8%,#eee9ff,transparent_28%),#f7f5ff] px-5 py-8">
      <div className="mx-auto max-w-lg">
        <div className="flex items-center justify-between gap-3">
          <Link to="/" aria-label="GROZI home">
            <BrandLogo />
          </Link>
          <LanguageSelector />
        </div>
        <section className="mt-10 rounded-3xl border border-border bg-card p-6 shadow-soft sm:p-9">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-primary">
              {t("Set up your workspace")}
            </span>
            <span className="text-xs font-semibold text-muted-foreground">Step {step} of 2</span>
          </div>
          <Progress value={step * 50} className="mt-3" />
          <h1 className="display-font mt-7 text-2xl font-extrabold text-brand-ink">
            {step === 1 ? "Tell us about your business." : "Store contact & account."}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {step === 1
              ? "We’ll configure your private store database and inventory workspace."
              : "Your data is protected with per-business security isolation."}
          </p>
          <form className="mt-7 grid gap-4 sm:grid-cols-2" onSubmit={next}>
            {step === 1 ? (
              <>
                <Field
                  name="business"
                  label="Business name"
                  placeholder="Annapurna Kirana & Fresh Mart"
                  value={businessName}
                  onChange={setBusinessName}
                />
                <Field
                  name="owner"
                  label="Owner name"
                  placeholder="Aarav Kulkarni"
                  value={ownerName}
                  onChange={setOwnerName}
                />
                <div className="sm:col-span-2">
                  <Label htmlFor="category">Business category</Label>
                  <select
                    id="category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    required
                    className="mt-1.5 h-11 w-full rounded-md border border-input bg-background px-3 text-sm"
                  >
                    <option>Grocery</option>
                    <option>Bakery</option>
                    <option>Pharmacy</option>
                    <option>Boutique</option>
                    <option>Specialty Store</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="description">Store description (optional)</Label>
                  <Textarea
                    id="description"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Fresh neighborhood produce, bakery, and pantry essentials."
                    className="mt-1.5"
                    rows={3}
                  />
                </div>
              </>
            ) : (
              <>
                <Field
                  name="email"
                  label="Email address"
                  placeholder="aarav@annapurnakirana.in"
                  type="email"
                  value={email}
                  onChange={setEmail}
                />
                <Field
                  name="phone"
                  label="Phone number"
                  placeholder="+91 98450 23190"
                  value={phone}
                  onChange={setPhone}
                />
                <div className="sm:col-span-2">
                  <Field
                    name="address"
                    label="Store address"
                    placeholder="100 Feet Road, Indiranagar"
                    value={address}
                    onChange={setAddress}
                  />
                </div>
                <Field
                  name="city"
                  label="City"
                  placeholder="Bengaluru"
                  value={city}
                  onChange={setCity}
                />
                <Field
                  name="pinCode"
                  label="PIN code"
                  placeholder="560038"
                  value={pinCode}
                  onChange={setPinCode}
                />
                <div className="sm:col-span-2">
                  <Field
                    name="password"
                    label="Password"
                    placeholder="At least 6 characters"
                    type="password"
                    value={password}
                    onChange={setPassword}
                  />
                </div>
                <label className="flex items-center gap-2.5 text-xs text-muted-foreground sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={seedDemoData}
                    onChange={(e) => setSeedDemoData(e.target.checked)}
                    className="size-4 accent-[#8064d9]"
                  />
                  <span>
                    Pre-populate with sample grocery products &amp; sales (marked as demo)
                  </span>
                </label>
              </>
            )}
            <div className="mt-2 flex gap-2 sm:col-span-2">
              {step === 2 && (
                <Button type="button" variant="outline" className="h-11" onClick={() => setStep(1)}>
                  {t("Back")}
                </Button>
              )}
              <Button disabled={loading} className="h-11 flex-1">
                {loading ? (
                  "Creating workspace…"
                ) : step === 1 ? (
                  <>
                    {t("Continue")} <ArrowRight size={16} />
                  </>
                ) : (
                  <>
                    <Check size={16} /> Create GROZI workspace
                  </>
                )}
              </Button>
            </div>
          </form>
        </section>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link to="/login" className="font-bold text-primary">
            {t("Log in")}
          </Link>
        </p>
      </div>
    </main>
  );
}

function Field({
  name,
  label,
  placeholder,
  type = "text",
  value,
  onChange,
}: {
  name: string;
  label: string;
  placeholder: string;
  type?: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div>
      <Label htmlFor={name}>{label}</Label>
      <Input
        id={name}
        name={name}
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required
        minLength={type === "password" ? 6 : undefined}
        className="mt-1.5 h-11"
      />
    </div>
  );
}
