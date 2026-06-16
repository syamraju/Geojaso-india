import { useState, useCallback, useRef, useMemo, useEffect } from "react";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { ModalPortal } from "@/components/ModalPortal";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { StatusBadge } from "@/components/StatusBadge";
import {
  settingsApi,
  type OrganizationSettings,
  type SecuritySettings,
  type NotificationSettings,
} from "@/api/settings-api";
import {
  usersApi,
  type SystemUser,
  type CreateUserPayload,
} from "@/api/users-api";
import {
  rolesApi,
  type Role,
  type Permission,
} from "@/api/roles-api";
import { Building2, Shield, Bell, Save, Loader2, UsersRound, KeyRound, Plus, Pencil, Trash2, X, Search, ImagePlus } from "lucide-react";
import { cn } from "@/lib/utils";

/* ======================== Tabs ============================================ */

type SettingsTab = "organization" | "security" | "notifications" | "users" | "roles";

const TABS: readonly { key: SettingsTab; label: string; icon: React.ReactNode }[] = [
  { key: "organization", label: "Organization", icon: <Building2 className="h-4 w-4" /> },
  { key: "security", label: "Security", icon: <Shield className="h-4 w-4" /> },
  { key: "notifications", label: "Notifications", icon: <Bell className="h-4 w-4" /> },
  { key: "users", label: "Users", icon: <UsersRound className="h-4 w-4" /> },
  { key: "roles", label: "Roles", icon: <KeyRound className="h-4 w-4" /> },
];

/* ======================== Field helpers ==================================== */

function FieldLabel({ children }: { readonly children: React.ReactNode }) {
  return (
    <label className="block text-[13px] font-medium text-foreground mb-1.5">{children}</label>
  );
}

function FieldInput({
  value,
  onChange,
  type = "text",
  placeholder,
  disabled,
}: {
  readonly value: string | number;
  readonly onChange: (v: string) => void;
  readonly type?: string;
  readonly placeholder?: string;
  readonly disabled?: boolean;
}) {
  return (
    <input
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      disabled={disabled}
      className="h-9 w-full rounded-lg border border-black/[0.08] bg-white px-3 text-[13px] text-foreground shadow-sm transition-all duration-200 placeholder:text-foreground/30 focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20 disabled:bg-muted disabled:opacity-60"
    />
  );
}

function FieldToggle({
  checked,
  onChange,
  label,
}: {
  readonly checked: boolean;
  readonly onChange: (v: boolean) => void;
  readonly label: string;
}) {
  return (
    <label className="flex items-center justify-between rounded-lg border border-black/[0.06] bg-white p-3 cursor-pointer transition-all duration-200 hover:bg-black/[0.01]">
      <span className="text-[13px] text-foreground">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative inline-flex h-5 w-9 items-center rounded-full transition-colors duration-200",
          checked ? "bg-primary" : "bg-black/[0.12]",
        )}
      >
        <span
          className={cn(
            "inline-block h-3.5 w-3.5 rounded-full bg-white shadow-sm transition-transform duration-200",
            checked ? "translate-x-4.5" : "translate-x-0.5",
          )}
        />
      </button>
    </label>
  );
}

/* ======================== Organization Tab ================================ */

const DEFAULT_ORG: OrganizationSettings = {
  orgName: "",
  orgLogo: "",
  orgDomain: "",
  dpoName: "",
  dpoEmail: "",
  address: "",
  country: "India",
  dataRetentionDays: 365,
  defaultLanguage: "en",
};

function OrganizationTab() {
  const [form, setForm] = useState<OrganizationSettings>(DEFAULT_ORG);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    settingsApi.getOrganization().then((res) => {
      if (res.success && res.data) setForm({ ...DEFAULT_ORG, ...res.data });
    });
  }, []);

  const update = useCallback((key: keyof OrganizationSettings, value: string | number) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  }, []);

  const handleLogoUpload = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Resize to max 256x256 square for storage efficiency
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const size = Math.min(img.width, img.height, 256);
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d")!;
        // Center-crop to square
        const sx = (img.width - size) / 2;
        const sy = (img.height - size) / 2;
        ctx.drawImage(img, sx, sy, size, size, 0, 0, size, size);
        const dataUrl = canvas.toDataURL("image/png", 0.9);
        setForm((prev) => ({ ...prev, orgLogo: dataUrl }));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  }, []);

  const save = useCallback(async () => {
    setSaving(true);
    setMessage(null);
    const res = await settingsApi.updateOrganization(form);
    setSaving(false);
    setMessage(res.success ? "Settings saved successfully." : (res.error ?? "Failed to save settings."));
  }, [form]);

  return (
    <div className="space-y-6">
      {/* Organization Identity — Logo & Name */}
      <Card>
        <CardHeader>
          <CardTitle>Organization Identity</CardTitle>
          <CardDescription>Your logo and name are displayed on privacy notices, consent forms, and cookie banners.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex items-start gap-6">
            {/* Square Logo Upload */}
            <div className="flex flex-col items-center gap-2.5">
              <div
                className="group relative flex cursor-pointer items-center justify-center overflow-hidden rounded-xl border-2 border-dashed border-zinc-300 bg-zinc-50 transition-all hover:border-primary/50 hover:bg-zinc-100"
                style={{ width: 100, height: 100 }}
                onClick={() => logoInputRef.current?.click()}
              >
                {form.orgLogo ? (
                  <>
                    <img
                      src={form.orgLogo}
                      alt="Organization logo"
                      className="h-full w-full object-contain p-2"
                    />
                    <div className="absolute inset-0 flex items-center justify-center bg-black/0 opacity-0 transition-all group-hover:bg-black/40 group-hover:opacity-100">
                      <span className="text-xs font-medium text-white">Change</span>
                    </div>
                  </>
                ) : (
                  <div className="flex flex-col items-center gap-1.5 text-zinc-400">
                    <ImagePlus className="h-6 w-6" />
                    <span className="text-[10px] font-medium">Upload Logo</span>
                  </div>
                )}
              </div>
              {form.orgLogo ? (
                <button
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, orgLogo: "" }))}
                  className="text-[11px] text-zinc-400 hover:text-red-500 transition"
                >
                  Remove logo
                </button>
              ) : (
                <p className="text-[10px] text-zinc-400 text-center max-w-[100px]">
                  Square, 256px recommended
                </p>
              )}
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/svg+xml,image/webp"
                className="hidden"
                onChange={handleLogoUpload}
              />
            </div>

            {/* Org Name (large, prominent) */}
            <div className="flex-1 space-y-3">
              <div>
                <FieldLabel>Organization Name</FieldLabel>
                <input
                  type="text"
                  value={form.orgName}
                  onChange={(e) => update("orgName", e.target.value)}
                  placeholder="e.g., Kerala State Co-operative Bank"
                  className="h-11 w-full rounded-lg border border-black/[0.08] bg-white px-4 text-base font-medium text-foreground shadow-sm transition-all duration-200 placeholder:text-foreground/25 focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
                />
                <p className="mt-1.5 text-[11px] text-zinc-400">
                  This name and logo will appear on all privacy notices, consent forms, and cookie banners you create.
                </p>
              </div>
              {/* Preview */}
              {(form.orgLogo || form.orgName) && (
                <div className="rounded-lg border border-zinc-100 bg-zinc-50 p-3">
                  <p className="text-[10px] font-medium uppercase tracking-wider text-zinc-400 mb-2">Preview</p>
                  <div className="flex items-center gap-3">
                    {form.orgLogo && (
                      <img src={form.orgLogo} alt="" className="h-8 w-8 rounded-lg object-contain" />
                    )}
                    {form.orgName && (
                      <span className="text-sm font-semibold text-foreground">{form.orgName}</span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Organization Details</CardTitle>
          <CardDescription>Contact and compliance information for DPDP Act reporting.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <FieldLabel>Domain</FieldLabel>
              <FieldInput value={form.orgDomain} onChange={(v) => update("orgDomain", v)} placeholder="acme.com" />
            </div>
            <div>
              <FieldLabel>DPO Name</FieldLabel>
              <FieldInput value={form.dpoName} onChange={(v) => update("dpoName", v)} placeholder="Data Protection Officer" />
            </div>
            <div>
              <FieldLabel>DPO Email</FieldLabel>
              <FieldInput value={form.dpoEmail} onChange={(v) => update("dpoEmail", v)} placeholder="dpo@acme.com" type="email" />
            </div>
            <div>
              <FieldLabel>Country</FieldLabel>
              <FieldInput value={form.country} onChange={(v) => update("country", v)} />
            </div>
            <div className="sm:col-span-2">
              <FieldLabel>Address</FieldLabel>
              <FieldInput value={form.address} onChange={(v) => update("address", v)} placeholder="Registered address" />
            </div>
            <div>
              <FieldLabel>Default Language</FieldLabel>
              <select
                value={form.defaultLanguage}
                onChange={(e) => update("defaultLanguage", e.target.value)}
                className="h-9 w-full rounded-lg border border-black/[0.08] bg-white px-3 text-[13px] shadow-sm transition-all duration-200 focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
              >
                <option value="en">English</option>
                <option value="hi">Hindi</option>
                <option value="ta">Tamil</option>
                <option value="te">Telugu</option>
                <option value="kn">Kannada</option>
              </select>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Data Retention</CardTitle>
          <CardDescription>Configure how long personal data is retained before automatic purge.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="max-w-xs">
            <FieldLabel>Retention Period (days)</FieldLabel>
            <FieldInput
              value={form.dataRetentionDays}
              onChange={(v) => update("dataRetentionDays", parseInt(v, 10) || 0)}
              type="number"
            />
          </div>
        </CardContent>
      </Card>

      {message && (
        <p className={cn("text-[13px]", message.includes("success") ? "text-emerald-600" : "text-red-600")}>
          {message}
        </p>
      )}

      <div className="flex justify-end">
        <Button variant="primary" onClick={save} disabled={saving}>
          {saving ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Save className="h-3.5 w-3.5 mr-1.5" />}
          Save Changes
        </Button>
      </div>
    </div>
  );
}

/* ======================== Security Tab ==================================== */

const DEFAULT_SEC: SecuritySettings = {
  sessionTimeoutMinutes: 30,
  maxLoginAttempts: 5,
  mfaEnabled: false,
  passwordMinLength: 8,
  passwordRequireUppercase: true,
  passwordRequireNumbers: true,
  passwordRequireSpecial: true,
  ipWhitelistEnabled: false,
  ipWhitelist: [],
};

function SecurityTab() {
  const [form, setForm] = useState<SecuritySettings>(DEFAULT_SEC);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    settingsApi.getSecurity().then((res) => {
      if (res.success && res.data) setForm({ ...DEFAULT_SEC, ...res.data });
    });
  }, []);

  const update = useCallback((key: keyof SecuritySettings, value: unknown) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  }, []);

  const save = useCallback(async () => {
    setSaving(true);
    setMessage(null);
    const res = await settingsApi.updateSecurity(form);
    setSaving(false);
    setMessage(res.success ? "Security settings saved." : (res.error ?? "Failed to save."));
  }, [form]);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Session &amp; Login</CardTitle>
          <CardDescription>Configure session timeouts and login attempt limits.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 max-w-lg">
            <div>
              <FieldLabel>Session Timeout (min)</FieldLabel>
              <FieldInput
                value={form.sessionTimeoutMinutes}
                onChange={(v) => update("sessionTimeoutMinutes", parseInt(v, 10) || 0)}
                type="number"
              />
            </div>
            <div>
              <FieldLabel>Max Login Attempts</FieldLabel>
              <FieldInput
                value={form.maxLoginAttempts}
                onChange={(v) => update("maxLoginAttempts", parseInt(v, 10) || 0)}
                type="number"
              />
            </div>
          </div>
          <div className="mt-4">
            <FieldToggle checked={form.mfaEnabled} onChange={(v) => update("mfaEnabled", v)} label="Enable Multi-Factor Authentication (MFA)" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Password Policy</CardTitle>
          <CardDescription>Define password complexity requirements for all users.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="max-w-xs mb-4">
            <FieldLabel>Minimum Length</FieldLabel>
            <FieldInput
              value={form.passwordMinLength}
              onChange={(v) => update("passwordMinLength", parseInt(v, 10) || 0)}
              type="number"
            />
          </div>
          <div className="space-y-2">
            <FieldToggle checked={form.passwordRequireUppercase} onChange={(v) => update("passwordRequireUppercase", v)} label="Require uppercase letters" />
            <FieldToggle checked={form.passwordRequireNumbers} onChange={(v) => update("passwordRequireNumbers", v)} label="Require numbers" />
            <FieldToggle checked={form.passwordRequireSpecial} onChange={(v) => update("passwordRequireSpecial", v)} label="Require special characters" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>IP Whitelist</CardTitle>
          <CardDescription>Restrict access to specific IP addresses.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldToggle checked={form.ipWhitelistEnabled} onChange={(v) => update("ipWhitelistEnabled", v)} label="Enable IP Whitelist" />
          {form.ipWhitelistEnabled && (
            <div className="mt-3">
              <FieldLabel>Allowed IPs (comma-separated)</FieldLabel>
              <FieldInput
                value={form.ipWhitelist.join(", ")}
                onChange={(v) => update("ipWhitelist", v.split(",").map((s) => s.trim()).filter(Boolean))}
                placeholder="192.168.1.1, 10.0.0.0/24"
              />
            </div>
          )}
        </CardContent>
      </Card>

      {message && (
        <p className={cn("text-[13px]", message.includes("saved") ? "text-emerald-600" : "text-red-600")}>
          {message}
        </p>
      )}

      <div className="flex justify-end">
        <Button variant="primary" onClick={save} disabled={saving}>
          {saving ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Save className="h-3.5 w-3.5 mr-1.5" />}
          Save Changes
        </Button>
      </div>
    </div>
  );
}

/* ======================== Notifications Tab ================================ */

const DEFAULT_NOTIF: NotificationSettings = {
  emailEnabled: true,
  smsEnabled: false,
  webhookEnabled: false,
  webhookUrl: "",
  notifyOnConsentChange: true,
  notifyOnRightsRequest: true,
  notifyOnGrievance: true,
  notifyOnBreach: true,
  dailyDigestEnabled: false,
  dailyDigestTime: "09:00",
};

function NotificationsTab() {
  const [form, setForm] = useState<NotificationSettings>(DEFAULT_NOTIF);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    settingsApi.getNotifications().then((res) => {
      if (res.success && res.data) setForm({ ...DEFAULT_NOTIF, ...res.data });
    });
  }, []);

  const update = useCallback((key: keyof NotificationSettings, value: unknown) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  }, []);

  const save = useCallback(async () => {
    setSaving(true);
    setMessage(null);
    const res = await settingsApi.updateNotifications(form);
    setSaving(false);
    setMessage(res.success ? "Notification settings saved." : (res.error ?? "Failed to save."));
  }, [form]);

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Channels</CardTitle>
          <CardDescription>Enable or disable notification delivery channels.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <FieldToggle checked={form.emailEnabled} onChange={(v) => update("emailEnabled", v)} label="Email notifications" />
            <FieldToggle checked={form.smsEnabled} onChange={(v) => update("smsEnabled", v)} label="SMS notifications" />
            <FieldToggle checked={form.webhookEnabled} onChange={(v) => update("webhookEnabled", v)} label="Webhook notifications" />
          </div>
          {form.webhookEnabled && (
            <div className="mt-3">
              <FieldLabel>Webhook URL</FieldLabel>
              <FieldInput
                value={form.webhookUrl}
                onChange={(v) => update("webhookUrl", v)}
                placeholder="https://your-webhook-endpoint.com/notify"
              />
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Events</CardTitle>
          <CardDescription>Choose which events trigger notifications.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <FieldToggle checked={form.notifyOnConsentChange} onChange={(v) => update("notifyOnConsentChange", v)} label="Consent changes" />
            <FieldToggle checked={form.notifyOnRightsRequest} onChange={(v) => update("notifyOnRightsRequest", v)} label="New rights requests" />
            <FieldToggle checked={form.notifyOnGrievance} onChange={(v) => update("notifyOnGrievance", v)} label="New grievances" />
            <FieldToggle checked={form.notifyOnBreach} onChange={(v) => update("notifyOnBreach", v)} label="Breach incidents" />
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Daily Digest</CardTitle>
          <CardDescription>Receive a daily summary of all platform activity.</CardDescription>
        </CardHeader>
        <CardContent>
          <FieldToggle checked={form.dailyDigestEnabled} onChange={(v) => update("dailyDigestEnabled", v)} label="Enable daily digest" />
          {form.dailyDigestEnabled && (
            <div className="mt-3 max-w-xs">
              <FieldLabel>Delivery Time</FieldLabel>
              <FieldInput
                value={form.dailyDigestTime}
                onChange={(v) => update("dailyDigestTime", v)}
                type="time"
              />
            </div>
          )}
        </CardContent>
      </Card>

      {message && (
        <p className={cn("text-[13px]", message.includes("saved") ? "text-emerald-600" : "text-red-600")}>
          {message}
        </p>
      )}

      <div className="flex justify-end">
        <Button variant="primary" onClick={save} disabled={saving}>
          {saving ? <Loader2 className="h-3.5 w-3.5 mr-1.5 animate-spin" /> : <Save className="h-3.5 w-3.5 mr-1.5" />}
          Save Changes
        </Button>
      </div>
    </div>
  );
}

/* ======================== Users Tab ======================================== */

function UsersTab() {
  const [users, setUsers] = useState<readonly SystemUser[]>([]);
  const [availableRoles, setAvailableRoles] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editUser, setEditUser] = useState<SystemUser | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(() => {
    usersApi.getUsers({ size: 200 }).then((res) => { if (res.success && res.data) setUsers(res.data.content); });
  }, []);

  useEffect(() => {
    refresh();
    rolesApi.getRoles().then((res) => { if (res.success && res.data) setAvailableRoles(res.data.map((r) => r.name)); });
  }, [refresh]);

  const [form, setForm] = useState<CreateUserPayload>({
    username: "", email: "", firstName: "", lastName: "", password: "", role: "",
  });

  const filteredUsers = users.filter((u) => {
    const matchesSearch = !search || `${u.firstName} ${u.lastName} ${u.email} ${u.username}`.toLowerCase().includes(search.toLowerCase());
    const matchesRole = !roleFilter || u.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  const openCreate = useCallback(() => {
    setEditUser(null);
    setForm({ username: "", email: "", firstName: "", lastName: "", password: "", role: availableRoles[availableRoles.length - 1] ?? "Super Admin" });
    setShowModal(true);
  }, [availableRoles]);

  const openEdit = useCallback((user: SystemUser) => {
    setEditUser(user);
    setForm({ username: user.username, email: user.email, firstName: user.firstName, lastName: user.lastName, password: "", role: user.role });
    setShowModal(true);
  }, []);

  const handleSave = useCallback(async () => {
    setSaving(true);
    setError(null);
    const res = editUser
      ? await usersApi.updateUser(editUser.id, { firstName: form.firstName, lastName: form.lastName, email: form.email, role: form.role })
      : await usersApi.createUser(form);
    setSaving(false);
    if (res.success) {
      setShowModal(false);
      refresh();
    } else {
      setError(res.error ?? "Failed to save user.");
    }
  }, [editUser, form, refresh]);

  const handleDelete = useCallback(async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this user? This action cannot be undone.")) return;
    const res = await usersApi.deleteUser(id);
    if (res.success) refresh();
    else window.alert(res.error ?? "Failed to delete user.");
  }, [refresh]);

  const updateForm = useCallback((key: keyof CreateUserPayload, value: string) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  }, []);

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex gap-2 flex-1">
          <div className="relative flex-1 max-w-xs">
            <Search className="absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-foreground/30" />
            <input
              type="text"
              placeholder="Search users..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="h-9 w-full rounded-lg border border-black/[0.08] bg-white pl-8 pr-3 text-sm transition-all duration-200 focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="h-9 rounded-lg border border-black/[0.08] bg-white px-3 text-sm"
          >
            <option value="">All Roles</option>
            {availableRoles.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
        <Button variant="primary" size="sm" onClick={openCreate}>
          <Plus className="h-3.5 w-3.5 mr-1" /> Add User
        </Button>
      </div>

      {/* User table */}
      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-black/[0.06] bg-black/[0.02]">
                  <th className="px-4 py-3 text-left font-medium text-foreground/60">Name</th>
                  <th className="px-4 py-3 text-left font-medium text-foreground/60">Email</th>
                  <th className="px-4 py-3 text-left font-medium text-foreground/60">Role</th>
                  <th className="px-4 py-3 text-left font-medium text-foreground/60">Status</th>
                  <th className="px-4 py-3 text-left font-medium text-foreground/60">Last Login</th>
                  <th className="px-4 py-3 text-right font-medium text-foreground/60">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredUsers.length === 0 ? (
                  <tr><td colSpan={6} className="px-4 py-12 text-center text-foreground/40">No users found.</td></tr>
                ) : (
                  filteredUsers.map((user) => (
                    <tr key={user.id} className="border-b border-black/[0.06] hover:bg-black/[0.01] transition-colors">
                      <td className="px-4 py-3">
                        <div>
                          <p className="font-medium text-foreground">{user.firstName} {user.lastName}</p>
                          <p className="text-[11px] text-foreground/40">@{user.username}</p>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-foreground/70">{user.email}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center rounded-lg bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">{user.role}</span>
                      </td>
                      <td className="px-4 py-3"><StatusBadge status={user.status} /></td>
                      <td className="px-4 py-3 text-foreground/50 text-[12px]">
                        {user.lastLogin ? new Date(user.lastLogin).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "-"}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          <button type="button" onClick={() => openEdit(user)} className="p-1.5 rounded-md hover:bg-black/[0.04] text-foreground/40 hover:text-foreground transition-colors">
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button type="button" onClick={() => handleDelete(user.id)} className="p-1.5 rounded-md hover:bg-red-50 text-foreground/40 hover:text-red-600 transition-colors">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {/* Create / Edit Modal */}
      {showModal && (
        <ModalPortal>
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4" style={{ paddingTop: "10vh", backgroundColor: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)" }}>
          <div className="w-full max-w-md overflow-y-auto rounded-xl card-gradient border border-black/[0.06] shadow-xl animate-fade-in-up" style={{ maxHeight: "85vh" }}>
            {/* Sticky Header */}
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-black/[0.06] bg-white px-6 py-4 rounded-t-xl">
              <h3 className="text-lg font-semibold text-foreground">{editUser ? "Edit User" : "Create User"}</h3>
              <button type="button" onClick={() => setShowModal(false)} className="p-1 rounded-md hover:bg-black/[0.04] text-foreground/40"><X className="h-4 w-4" /></button>
            </div>
            <div className="space-y-3 p-6">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <FieldLabel>First Name</FieldLabel>
                  <FieldInput value={form.firstName} onChange={(v) => updateForm("firstName", v)} placeholder="John" />
                </div>
                <div>
                  <FieldLabel>Last Name</FieldLabel>
                  <FieldInput value={form.lastName} onChange={(v) => updateForm("lastName", v)} placeholder="Doe" />
                </div>
              </div>
              {!editUser && (
                <div>
                  <FieldLabel>Username</FieldLabel>
                  <FieldInput value={form.username} onChange={(v) => updateForm("username", v)} placeholder="johndoe" />
                </div>
              )}
              <div>
                <FieldLabel>Email</FieldLabel>
                <FieldInput value={form.email} onChange={(v) => updateForm("email", v)} placeholder="john@example.com" type="email" />
              </div>
              {!editUser && (
                <div>
                  <FieldLabel>Password</FieldLabel>
                  <FieldInput value={form.password} onChange={(v) => updateForm("password", v)} placeholder="Min 8 characters" type="password" />
                </div>
              )}
              <div>
                <FieldLabel>Role</FieldLabel>
                <select
                  value={form.role}
                  onChange={(e) => updateForm("role", e.target.value)}
                  className="h-9 w-full rounded-lg border border-black/[0.08] bg-white px-3 text-[13px] shadow-sm transition-all duration-200 focus:border-primary/40 focus:outline-none focus:ring-1 focus:ring-primary/20"
                >
                  {availableRoles.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
              </div>
            </div>
            {/* Sticky Footer */}
            <div className="sticky bottom-0 z-10 flex items-center justify-end gap-2 border-t border-black/[0.06] bg-white px-6 py-4 rounded-b-xl">
              {error && <span className="mr-auto text-[12px] text-red-600">{error}</span>}
              <Button variant="outline" size="sm" onClick={() => setShowModal(false)}>Cancel</Button>
              <Button variant="primary" size="sm" onClick={handleSave} disabled={saving}>
                {saving ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <Save className="h-3.5 w-3.5 mr-1" />}
                {editUser ? "Update" : "Create"}
              </Button>
            </div>
          </div>
        </div>
        </ModalPortal>
      )}
    </div>
  );
}

/* ======================== Roles & Permissions Tab ========================= */

const ACTIONS_PER_MODULE = ["VIEW", "CREATE", "UPDATE", "DELETE", "EXPORT"] as const;

function RolesTab() {
  const [roles, setRoles] = useState<readonly Role[]>([]);
  const [permissions, setPermissions] = useState<readonly Permission[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editRole, setEditRole] = useState<Role | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [formName, setFormName] = useState("");
  const [formDesc, setFormDesc] = useState("");
  const [selectedPerms, setSelectedPerms] = useState<Set<string>>(new Set());

  // Modules are derived from the backend permission catalogue (MODULE:ACTION codes).
  const moduleList = useMemo(() => [...new Set(permissions.map((p) => p.module))], [permissions]);

  const refresh = useCallback(() => {
    rolesApi.getRoles().then((res) => { if (res.success && res.data) setRoles(res.data); });
  }, []);

  useEffect(() => {
    refresh();
    rolesApi.getPermissions().then((res) => { if (res.success && res.data) setPermissions(res.data); });
  }, [refresh]);

  const openCreate = useCallback(() => {
    setEditRole(null);
    setFormName("");
    setFormDesc("");
    setSelectedPerms(new Set());
    setShowModal(true);
  }, []);

  const openEdit = useCallback((role: Role) => {
    setEditRole(role);
    setFormName(role.name);
    setFormDesc(role.description);
    setSelectedPerms(new Set(role.permissions.map((p) => p.id)));
    setShowModal(true);
  }, []);

  const togglePerm = useCallback((id: string) => {
    setSelectedPerms((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  }, []);

  const toggleModule = useCallback((module: string) => {
    const modulePerms = permissions.filter((p) => p.module === module);
    const allSelected = modulePerms.every((p) => selectedPerms.has(p.id));
    setSelectedPerms((prev) => {
      const next = new Set(prev);
      for (const p of modulePerms) {
        if (allSelected) next.delete(p.id); else next.add(p.id);
      }
      return next;
    });
  }, [permissions, selectedPerms]);

  const handleSave = useCallback(async () => {
    setSaving(true);
    setError(null);
    const permissionIds = [...selectedPerms];
    const res = editRole
      ? await rolesApi.updateRole(editRole.id, { name: formName, description: formDesc, permissionIds })
      : await rolesApi.createRole({ name: formName, description: formDesc, permissionIds });
    setSaving(false);
    if (res.success) {
      setShowModal(false);
      refresh();
    } else {
      setError(res.error ?? "Failed to save role.");
    }
  }, [editRole, formName, formDesc, selectedPerms, refresh]);

  const handleDelete = useCallback(async (id: string) => {
    if (!window.confirm("Are you sure you want to delete this role? This action cannot be undone.")) return;
    const res = await rolesApi.deleteRole(id);
    if (res.success) refresh();
    else window.alert(res.error ?? "Failed to delete role.");
  }, [refresh]);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <p className="text-[13px] text-foreground/50">{roles.length} role{roles.length !== 1 ? "s" : ""} configured</p>
        <Button variant="primary" size="sm" onClick={openCreate}>
          <Plus className="h-3.5 w-3.5 mr-1" /> Add Role
        </Button>
      </div>

      {/* Role cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        {roles.map((role) => (
          <Card key={role.id} className="relative">
            <CardContent className="p-4">
              <div className="flex items-start justify-between">
                <div>
                  <h4 className="text-[14px] font-semibold text-foreground">{role.name}</h4>
                  <p className="text-[12px] text-foreground/50 mt-0.5">{role.description}</p>
                </div>
                {!role.isSystem && (
                  <div className="flex gap-1">
                    <button type="button" onClick={() => openEdit(role)} className="p-1.5 rounded-md hover:bg-black/[0.04] text-foreground/40 hover:text-foreground transition-colors">
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button type="button" onClick={() => handleDelete(role.id)} className="p-1.5 rounded-md hover:bg-red-50 text-foreground/40 hover:text-red-600 transition-colors">
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                )}
              </div>
              <div className="mt-3 flex flex-wrap gap-1">
                {role.permissions.slice(0, 6).map((p) => (
                  <span key={p.id} className="inline-flex items-center rounded-md bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-foreground/50">
                    {p.code}
                  </span>
                ))}
                {role.permissions.length > 6 && (
                  <span className="inline-flex items-center rounded-md bg-secondary px-1.5 py-0.5 text-[10px] font-medium text-foreground/50">
                    +{role.permissions.length - 6} more
                  </span>
                )}
              </div>
              <div className="mt-2 flex items-center gap-3 text-[11px] text-foreground/40">
                <span>{role.userCount} user{role.userCount !== 1 ? "s" : ""}</span>
                {role.isSystem && <span className="text-amber-600 font-medium">System role</span>}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Create / Edit Role Modal */}
      {showModal && (<ModalPortal>
        <div className="fixed inset-0 z-50 flex items-start justify-center p-4" style={{ paddingTop: "5vh", backgroundColor: "rgba(0,0,0,0.5)", backdropFilter: "blur(4px)" }}>
          <div className="w-full max-w-2xl overflow-y-auto rounded-xl card-gradient border border-black/[0.06] shadow-xl animate-fade-in-up" style={{ maxHeight: "85vh" }}>
            {/* Sticky Header */}
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-black/[0.06] bg-white px-6 py-4 rounded-t-xl">
              <h3 className="text-lg font-semibold text-foreground">{editRole ? "Edit Role" : "Create Role"}</h3>
              <button type="button" onClick={() => setShowModal(false)} className="p-1 rounded-md hover:bg-black/[0.04] text-foreground/40"><X className="h-4 w-4" /></button>
            </div>
            <div className="space-y-4 p-6">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <FieldLabel>Role Name</FieldLabel>
                  <FieldInput value={formName} onChange={setFormName} placeholder="e.g. Data Analyst" />
                </div>
                <div>
                  <FieldLabel>Description</FieldLabel>
                  <FieldInput value={formDesc} onChange={setFormDesc} placeholder="Brief description" />
                </div>
              </div>

              {/* Permissions matrix */}
              <div>
                <FieldLabel>Permissions</FieldLabel>
                <div className="mt-2 rounded-lg border border-black/[0.06] overflow-hidden">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="bg-black/[0.02] border-b border-black/[0.06]">
                        <th className="px-3 py-2 text-left text-[11px] font-medium text-foreground/50 uppercase">Module</th>
                        {ACTIONS_PER_MODULE.map((a) => (
                          <th key={a} className="px-2 py-2 text-center text-[11px] font-medium text-foreground/50 uppercase">{a}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {moduleList.map((mod) => {
                        const modulePerms = permissions.filter((p) => p.module === mod);
                        const allSelected = modulePerms.length > 0 && modulePerms.every((p) => selectedPerms.has(p.id));
                        return (
                          <tr key={mod} className="border-b border-black/[0.04] hover:bg-black/[0.01]">
                            <td className="px-3 py-2">
                              <button type="button" onClick={() => toggleModule(mod)} className="text-[13px] font-medium text-foreground hover:text-primary transition-colors">
                                {mod}
                                {allSelected && <span className="ml-1 text-[10px] text-emerald-600">(all)</span>}
                              </button>
                            </td>
                            {ACTIONS_PER_MODULE.map((action) => {
                              const perm = permissions.find((p) => p.module === mod && p.code === `${mod}:${action}`);
                              if (!perm) return <td key={action} className="px-2 py-2 text-center text-foreground/20">-</td>;
                              return (
                                <td key={action} className="px-2 py-2 text-center">
                                  <input
                                    type="checkbox"
                                    checked={selectedPerms.has(perm.id)}
                                    onChange={() => togglePerm(perm.id)}
                                    className="h-3.5 w-3.5 rounded border-black/[0.15] text-primary focus:ring-primary/20"
                                  />
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <p className="mt-1 text-[11px] text-foreground/40">{selectedPerms.size} permission{selectedPerms.size !== 1 ? "s" : ""} selected. Click module name to toggle all.</p>
              </div>
            </div>
            {/* Sticky Footer */}
            <div className="sticky bottom-0 z-10 flex items-center justify-end gap-2 border-t border-black/[0.06] bg-white px-6 py-4 rounded-b-xl">
              {error && <span className="mr-auto text-[12px] text-red-600">{error}</span>}
              <Button variant="outline" size="sm" onClick={() => setShowModal(false)}>Cancel</Button>
              <Button variant="primary" size="sm" onClick={handleSave} disabled={saving}>
                {saving ? <Loader2 className="h-3.5 w-3.5 mr-1 animate-spin" /> : <Save className="h-3.5 w-3.5 mr-1" />}
                {editRole ? "Update Role" : "Create Role"}
              </Button>
            </div>
          </div>
        </div>
        </ModalPortal>)}
    </div>
  );
}

/* ======================== Main Settings Page =============================== */

export function SettingsPage() {
  const [activeTab, setActiveTab] = useState<SettingsTab>("organization");

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Settings"
        description="Configure your DPCMS platform preferences and compliance parameters."
      />

      {/* Tab Navigation */}
      <div className="mb-6 flex gap-1 overflow-x-auto rounded-lg border border-black/[0.06] bg-secondary/50 p-1">
        {TABS.map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={cn(
              "flex items-center gap-2 rounded-md px-4 py-2 text-[13px] font-medium whitespace-nowrap transition-all duration-200",
              activeTab === tab.key
                ? "bg-white text-foreground shadow-sm"
                : "text-foreground/50 hover:text-foreground/70",
            )}
          >
            {tab.icon}
            {tab.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="animate-fade-in">
        {activeTab === "organization" && <OrganizationTab />}
        {activeTab === "security" && <SecurityTab />}
        {activeTab === "notifications" && <NotificationsTab />}
        {activeTab === "users" && <UsersTab />}
        {activeTab === "roles" && <RolesTab />}
      </div>
    </div>
  );
}
