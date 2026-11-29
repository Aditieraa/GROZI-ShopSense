import { useEffect, useState, type FormEvent } from "react";
import { Building2, Check } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { groziApi } from "@/lib/grozi-api";
import type { BusinessSettings } from "@/lib/grozi-data";
import { useWorkspace } from "@/lib/grozi-state";
import { Card, Field, PageHead } from "@/components/grozi/shared-ui";
import { LanguageSelector } from "@/components/grozi/language-selector";
import { useLanguage } from "@/lib/language";

/** Store profile, business rules, language accessibility preferences, and password/demo management. */
export function SettingsPage() {
  const {
    activeBusiness,
    settings,
    isAuthenticated,
    updateBusiness,
    updateSettings,
    createBusiness,
    seedDemoStore,
  } = useWorkspace();

  const [savedProfile, setSavedProfile] = useState(false);
  const [localSettings, setLocalSettings] = useState<BusinessSettings>(settings);
  const [newStoreOpen, setNewStoreOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");
  const [seeding, setSeeding] = useState(false);
  const { language } = useLanguage();

  useEffect(() => {
    setLocalSettings(settings);
  }, [settings]);

  const submitProfile = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    try {
      await updateBusiness({
        name: String(d.get("store")).trim(),
        ownerName: String(d.get("owner")).trim(),
        category: String(d.get("category")).trim(),
        email: String(d.get("email")).trim(),
        phone: String(d.get("phone")).trim(),
        address: String(d.get("address")).trim(),
        city: String(d.get("city")).trim(),
        pinCode: String(d.get("pinCode")).trim(),
        description: String(d.get("description")).trim(),
      });
      setSavedProfile(true);
      toast.success("Business profile saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    }
  };

  const saveStoreRules = async () => {
    try {
      await updateSettings(localSettings);
      toast.success("Inventory & notification settings saved");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save settings");
    }
  };

  const handleCreateBusiness = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    try {
      const created = await createBusiness(
        {
          name: String(d.get("bizName")).trim(),
          ownerName: String(d.get("bizOwner")).trim(),
          category: String(d.get("bizCat")).trim(),
          email: String(d.get("bizEmail")).trim(),
          phone: String(d.get("bizPhone")).trim(),
          address: String(d.get("bizAddr")).trim(),
          city: String(d.get("bizCity")).trim(),
          pinCode: String(d.get("bizPin")).trim(),
          description: "",
        },
        true,
      );
      setNewStoreOpen(false);
      toast.success(`Switched to ${created.name}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create business");
    }
  };

  return (
    <div>
      <PageHead title="Settings">
        <Button variant="outline" className="rounded-xl" onClick={() => setNewStoreOpen(true)}>
          <Building2 size={16} /> Add another store
        </Button>
      </PageHead>

      <div className="max-w-3xl space-y-5">
        <Card>
          <h2 className="font-bold text-brand-ink">Store profile</h2>
          <form onSubmit={submitProfile} className="mt-5 grid gap-4 sm:grid-cols-2">
            <Field name="store" label="Business name" value={activeBusiness.name} />
            <Field name="owner" label="Owner name" value={activeBusiness.ownerName} />
            <Field name="category" label="Category" value={activeBusiness.category} />
            <Field
              name="email"
              label="Business email"
              value={activeBusiness.email}
              required={false}
            />
            <Field
              name="phone"
              label="Phone number"
              value={activeBusiness.phone}
              required={false}
            />
            <Field name="city" label="City" value={activeBusiness.city} required={false} />
            <Field name="address" label="Address" value={activeBusiness.address} required={false} />
            <Field
              name="pinCode"
              label="PIN code"
              value={activeBusiness.pinCode}
              required={false}
            />
            <div className="sm:col-span-2">
              <Label htmlFor="description">Store description</Label>
              <Textarea
                id="description"
                name="description"
                defaultValue={activeBusiness.description}
                rows={2}
                className="mt-1"
              />
            </div>
            <Button type="submit" className="sm:col-span-2">
              {savedProfile ? (
                <>
                  <Check size={15} /> Saved changes
                </>
              ) : (
                "Save business profile"
              )}
            </Button>
          </form>
        </Card>

        <Card>
          <h2 className="font-bold text-brand-ink">Inventory rules &amp; alerts</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="dead-days">Dead stock threshold (days)</Label>
              <Input
                id="dead-days"
                type="number"
                min={1}
                max={365}
                value={localSettings.deadStockDays}
                onChange={(e) =>
                  setLocalSettings({
                    ...localSettings,
                    deadStockDays: Number(e.target.value) || 21,
                  })
                }
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="margin-pct">Target gross margin (%)</Label>
              <Input
                id="margin-pct"
                type="number"
                min={0}
                max={95}
                value={localSettings.targetMarginPct}
                onChange={(e) =>
                  setLocalSettings({
                    ...localSettings,
                    targetMarginPct: Number(e.target.value) || 25,
                  })
                }
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="currency-code">Display currency</Label>
              <Input
                id="currency-code"
                value="INR (₹)"
                readOnly
                aria-describedby="currency-code-help"
                className="mt-1"
              />
              <p id="currency-code-help" className="mt-1 text-xs text-muted-foreground">
                GROZI uses Indian rupees across inventory, reports and campaigns.
              </p>
            </div>
            <label className="flex items-center justify-between rounded-xl border border-border/70 px-3 py-2.5 text-sm">
              <span>Allow negative stock</span>
              <input
                type="checkbox"
                checked={localSettings.allowNegativeStock}
                onChange={(e) =>
                  setLocalSettings({ ...localSettings, allowNegativeStock: e.target.checked })
                }
                className="size-4 accent-[#8064d9]"
              />
            </label>
          </div>

          <div className="mt-5 space-y-3 border-t border-border pt-4">
            {(
              [
                ["notifyDailyPulse", "Daily store pulse"],
                ["notifyExpiryAlerts", "Expiry alerts"],
                ["notifyLowStock", "Low-stock recommendations"],
                ["notifyPoUpdates", "Purchase order updates"],
              ] as Array<[keyof BusinessSettings, string]>
            ).map(([key, label]) => (
              <label key={key} className="flex items-center justify-between text-sm">
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(localSettings[key])}
                  onChange={(e) => setLocalSettings({ ...localSettings, [key]: e.target.checked })}
                  className="size-4 accent-[#8064d9]"
                />
              </label>
            ))}
          </div>

          <Button className="mt-5" onClick={() => void saveStoreRules()}>
            Save rules &amp; preferences
          </Button>
        </Card>

        <Card>
          <h2 className="font-bold text-brand-ink">Language &amp; accessibility</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Choose the language GROZI uses for voice controls and AI responses. Your preference is
            saved on this device and restored automatically.
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <LanguageSelector />
            <span className="rounded-full bg-brand-soft px-3 py-1.5 text-xs font-semibold text-brand-deep">
              AI and voice: {language.nativeLabel}
            </span>
          </div>
        </Card>

        <Card>
          <h2 className="font-bold text-brand-ink">Security &amp; demo seed</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {isAuthenticated
              ? "Manage your account password or populate sample grocery store data."
              : "Sign in to persist multi-business data and security settings in PostgreSQL."}
          </p>
          {isAuthenticated && (
            <div className="mt-4 flex flex-wrap gap-2">
              <Input
                type="password"
                placeholder="New password (min 6 chars)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="max-w-xs"
              />
              <Button
                variant="outline"
                onClick={() => {
                  if (newPassword.length < 6) {
                    toast.error("Password must be at least 6 characters.");
                    return;
                  }
                  void groziApi
                    .updatePassword(newPassword)
                    .then(() => {
                      setNewPassword("");
                      toast.success("Password updated");
                    })
                    .catch((err) =>
                      toast.error(err instanceof Error ? err.message : "Update failed"),
                    );
                }}
              >
                Update password
              </Button>
              <Button
                variant="outline"
                disabled={seeding}
                onClick={() => {
                  setSeeding(true);
                  void seedDemoStore()
                    .then(() => toast.success("Demo grocery dataset added (marked is_demo)"))
                    .catch((err) => toast.error(err instanceof Error ? err.message : "Seed failed"))
                    .finally(() => setSeeding(false));
                }}
              >
                {seeding ? "Seeding…" : "Seed demo grocery data"}
              </Button>
            </div>
          )}
        </Card>
      </div>

      <Dialog open={newStoreOpen} onOpenChange={setNewStoreOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add a new business / store</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreateBusiness} className="grid gap-3 sm:grid-cols-2">
            <Field name="bizName" label="Business name" value="" />
            <Field name="bizOwner" label="Owner name" value={activeBusiness.ownerName} />
            <Field name="bizCat" label="Category" value="Grocery" />
            <Field name="bizEmail" label="Email" value={activeBusiness.email} required={false} />
            <Field name="bizPhone" label="Phone" value="" required={false} />
            <Field name="bizCity" label="City" value="" required={false} />
            <Field name="bizAddr" label="Address" value="" required={false} />
            <Field name="bizPin" label="PIN code" value="" required={false} />
            <Button className="sm:col-span-2">Create store</Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
