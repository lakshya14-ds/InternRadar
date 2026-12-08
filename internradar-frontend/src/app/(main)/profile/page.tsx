"use client";

import { useState, useEffect, useMemo } from "react";
import { useSession } from "next-auth/react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { User, Bell, Save, Loader2, Check, Mail, Sparkles, MapPin, Settings2, Eye, Terminal, Send } from "lucide-react";
import { usersApi } from "@/lib/api";
import { CATEGORIES } from "@/types";
import type { UserPreferences } from "@/types";
import { cn } from "@/lib/utils";

const INDIA_CITIES = ["Bangalore", "Mumbai", "Delhi", "Hyderabad", "Pune", "Chennai", "Kolkata", "Ahmedabad", "Noida", "Gurgaon", "Remote"];

export default function ProfilePage() {
  const { data: session } = useSession();
  const queryClient = useQueryClient();
  const [saved, setSaved] = useState(false);
  const [name, setName] = useState(session?.user?.name || "");
  const [isEditingName, setIsEditingName] = useState(false);
  const [prefs, setPrefs] = useState<UserPreferences>({
    preferred_categories: [],
    preferred_locations: [],
    preferred_companies: [],
    remote_only: false,
    email_alerts_enabled: true,
  });

  const { data: profile } = useQuery({
    queryKey: ["profile", session?.accessToken],
    queryFn: () => usersApi.me(session!.accessToken!),
    enabled: !!session?.accessToken,
  });

  const { data: savedSearches, isLoading: savedSearchesLoading } = useQuery({
    queryKey: ["saved-searches", session?.accessToken],
    queryFn: () => usersApi.listSavedSearches(session!.accessToken!),
    enabled: !!session?.accessToken,
  });

  const deleteSavedSearchMutation = useMutation({
    mutationFn: (searchId: string) => usersApi.deleteSavedSearch(session!.accessToken!, searchId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["saved-searches"] });
    },
  });

  useEffect(() => {
    if (profile) {
      setName(profile.name);
      setPrefs(profile.preferences);
    }
  }, [profile]);

  const updateMutation = useMutation({
    mutationFn: () => usersApi.update(session!.accessToken!, { name, preferences: prefs }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile"] });
      setSaved(true);
      setTimeout(() => setSaved(false), 2500);
    },
  });

  const [testSent, setTestSent] = useState<string | null>(null);
  const [connectingTelegram, setConnectingTelegram] = useState(false);

  const disconnectTelegramMutation = useMutation({
    mutationFn: () => usersApi.disconnectTelegram(session!.accessToken!),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
  });

  const toggleTelegramNotificationsMutation = useMutation({
    mutationFn: (enabled: boolean) => usersApi.updateTelegramNotifications(session!.accessToken!, enabled),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["profile"] });
    },
  });

  const handleConnectTelegram = async () => {
    setConnectingTelegram(true);
    try {
      const data = await usersApi.getTelegramConnectToken(session!.accessToken!);
      window.open(data.bot_url, "_blank");
    } catch (err) {
      console.error("Failed to connect Telegram", err);
    } finally {
      setConnectingTelegram(false);
    }
  };

  const handleSendTestNotification = async () => {
    setTestSent("sending");
    try {
      await usersApi.sendTelegramTestNotification(session!.accessToken!);
      setTestSent("success");
      setTimeout(() => setTestSent(null), 3000);
    } catch (err) {
      setTestSent("error");
      setTimeout(() => setTestSent(null), 3000);
    }
  };

  const toggleCategory = (cat: string) => {
    setPrefs((p) => ({
      ...p,
      preferred_categories: p.preferred_categories.includes(cat)
        ? p.preferred_categories.filter((c) => c !== cat)
        : [...p.preferred_categories, cat],
    }));
  };

  const toggleLocation = (loc: string) => {
    setPrefs((p) => ({
      ...p,
      preferred_locations: p.preferred_locations.includes(loc)
        ? p.preferred_locations.filter((l) => l !== loc)
        : [...p.preferred_locations, loc],
    }));
  };

  const initials = useMemo(() => name.charAt(0).toUpperCase() || "S", [name]);

  if (!session) {
    return (
      <div className="mx-auto mt-10 flex max-w-xl flex-col items-center justify-center rounded-2xl border border-line bg-surface px-6 py-24 text-center">
        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-raised text-action">
          <User className="h-6 w-6" />
        </div>
        <h2 className="mb-1 text-sm font-semibold text-ink">Your profile needs an account</h2>
        <p className="mb-4 max-w-xs text-center text-xs font-medium leading-relaxed text-mist">
          Please log in to manage preferences, configure categories, and save jobs.
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-8 pb-16">
      {/* Title */}
      <div>
        <h1 className="mb-0.5 text-2xl font-semibold tracking-tight text-ink md:text-3xl">Profile and alert preferences</h1>
        <p className="text-xs font-medium text-mist">
          Configure job alerts, target categories, and location filters
        </p>
      </div>

      <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-3">

        {/* LEFT COLUMN: Student Card & Details */}
        <div className="space-y-6 lg:col-span-1">
          <div className="relative overflow-hidden rounded-2xl border border-line bg-surface p-6">
            <div className="relative flex flex-col items-center space-y-4 text-center">
              <div className="flex h-28 w-28 items-center justify-center rounded-full border border-line bg-action/10 text-3xl font-bold text-action">
                {initials}
              </div>

              <div>
                <h2 className="text-base font-semibold text-ink">{name || "Student"}</h2>
                <p className="mt-0.5 text-xs font-medium text-mist">{session.user?.email}</p>
              </div>

              {isEditingName ? (
                <div className="w-full space-y-2 pt-4">
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    aria-label="Full name"
                    className="w-full rounded-xl border border-line bg-raised px-3 py-2 text-center text-xs font-semibold text-ink placeholder:text-faint"
                  />
                  <button
                    onClick={() => setIsEditingName(false)}
                    className="rounded-lg bg-action px-4 py-1.5 text-xs font-semibold text-action-ink transition-colors hover:bg-[#9CC2FF]"
                  >
                    Confirm changes
                  </button>
                </div>
              ) : (
                <button
                  onClick={() => setIsEditingName(true)}
                  className="mt-2 rounded-lg border border-line bg-raised px-5 py-1.5 text-xs font-semibold text-ink transition-colors hover:border-line-strong"
                >
                  Edit profile
                </button>
              )}
            </div>
          </div>

          {/* Account Details Box */}
          <div className="space-y-5 rounded-2xl border border-line bg-surface p-6">
            <h3 className="flex items-center gap-2 border-b border-line pb-2.5 text-xs font-semibold text-ink">
              <User className="h-4 w-4 text-faint" /> General details
            </h3>

            <div className="space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink">Full name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full rounded-xl border border-line bg-raised px-3.5 py-2.5 text-xs text-ink placeholder:text-faint"
                  placeholder="Enter full name"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-ink">Email address</label>
                <input
                  type="text"
                  value={session.user?.email || ""}
                  disabled
                  className="w-full cursor-not-allowed rounded-xl border border-line bg-raised px-3.5 py-2.5 text-xs font-medium text-faint opacity-70"
                />
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Profile Content Settings */}
        <div className="space-y-6 lg:col-span-2">

          {/* Interests Panel */}
          <div className="space-y-5 rounded-2xl border border-line bg-surface p-6">
            <div className="flex items-center gap-2">
              <Terminal className="h-4 w-4 text-faint" />
              <h3 className="text-xs font-semibold text-ink">Interests</h3>
            </div>
            <div className="flex flex-wrap gap-2">
              {prefs.preferred_categories.length > 0 ? (
                prefs.preferred_categories.map((cat) => (
                  <span key={cat} className="rounded-full border border-line bg-raised px-3.5 py-1.5 text-xs font-medium text-ink">
                    {cat}
                  </span>
                ))
              ) : (
                <span className="text-xs font-medium text-faint">Choose target categories below.</span>
              )}
            </div>
          </div>

          {/* Notifications Alerts Panel */}
          <div id="alerts" className="space-y-5 rounded-2xl border border-line bg-surface p-6">
            <h3 className="flex items-center gap-2 border-b border-line pb-2.5 text-xs font-semibold text-ink">
              <Bell className="h-4 w-4 text-faint" /> Notifications and alerts
            </h3>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="flex items-center justify-between rounded-xl border border-line bg-raised p-4">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="shrink-0 rounded-lg border border-line bg-surface p-1.5 text-faint">
                    <Mail className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-xs font-semibold text-ink">Email digests</span>
                    <span className="mt-0.5 block truncate text-[11px] font-medium text-faint">Digest notifications</span>
                  </div>
                </div>
                <button
                  onClick={() => setPrefs((p) => ({ ...p, email_alerts_enabled: !p.email_alerts_enabled }))}
                  role="switch"
                  aria-checked={prefs.email_alerts_enabled}
                  className={cn("relative h-5 w-9 shrink-0 rounded-full transition-colors", prefs.email_alerts_enabled ? "bg-action" : "bg-white/10")}
                  aria-label="Toggle email alerts"
                >
                  <span className={cn("absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform", prefs.email_alerts_enabled ? "translate-x-4" : "translate-x-0")} />
                </button>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-line bg-raised p-4">
                <div className="flex min-w-0 items-start gap-3">
                  <div className="shrink-0 rounded-lg border border-line bg-surface p-1.5 text-faint">
                    <Eye className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-xs font-semibold text-ink">Remote only</span>
                    <span className="mt-0.5 block truncate text-[11px] font-medium text-faint">Filter for work from home</span>
                  </div>
                </div>
                <button
                  onClick={() => setPrefs((p) => ({ ...p, remote_only: !p.remote_only }))}
                  role="switch"
                  aria-checked={prefs.remote_only}
                  className={cn("relative h-5 w-9 shrink-0 rounded-full transition-colors", prefs.remote_only ? "bg-action" : "bg-white/10")}
                  aria-label="Toggle remote only preference"
                >
                  <span className={cn("absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform", prefs.remote_only ? "translate-x-4" : "translate-x-0")} />
                </button>
              </div>
            </div>

            {/* Telegram Alerts Sub-Section */}
            <div className="space-y-4 border-t border-line pt-5">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                    <Send className="h-3.5 w-3.5 text-faint" /> Telegram alerts
                  </h4>
                  <p className="mt-0.5 block text-[11px] font-medium text-faint">
                    Receive instant alerts on Telegram when new matching internships are discovered
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={cn(
                    "rounded border px-2 py-0.5 text-[11px] font-semibold",
                    profile?.telegram_connected
                      ? "border-ok/30 bg-ok/10 text-ok"
                      : "border-line bg-raised text-faint"
                  )}>
                    {profile?.telegram_connected ? "Connected" : "Disconnected"}
                  </span>
                </div>
              </div>

              {profile?.telegram_connected ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {/* Username and Info */}
                    <div className="flex items-center justify-between rounded-xl border border-line bg-raised p-4">
                      <div className="flex min-w-0 items-start gap-3">
                        <div className="shrink-0 rounded-lg border border-line bg-surface p-1.5 text-faint">
                          <User className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="block text-xs font-semibold text-ink">Connected account</span>
                          <span className="mt-0.5 block truncate text-[11px] font-medium text-faint">
                            @{profile.telegram_username}
                          </span>
                        </div>
                      </div>
                      <button
                        onClick={() => disconnectTelegramMutation.mutate()}
                        disabled={disconnectTelegramMutation.isPending}
                        className="shrink-0 rounded-lg border border-risk/30 px-3 py-1.5 text-[11px] font-semibold text-risk transition-colors hover:bg-risk/10 disabled:opacity-50"
                      >
                        {disconnectTelegramMutation.isPending ? "Disconnecting..." : "Disconnect"}
                      </button>
                    </div>

                    {/* Telegram Alerts Toggle */}
                    <div className="flex items-center justify-between rounded-xl border border-line bg-raised p-4">
                      <div className="flex min-w-0 items-start gap-3">
                        <div className="shrink-0 rounded-lg border border-line bg-surface p-1.5 text-faint">
                          <Bell className="h-4 w-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="block text-xs font-semibold text-ink">Telegram notifications</span>
                          <span className="mt-0.5 block truncate text-[11px] font-medium text-faint">
                            Enable real-time push alerts
                          </span>
                        </div>
                      </div>
                      <button
                        onClick={() => toggleTelegramNotificationsMutation.mutate(!profile.telegram_notifications)}
                        disabled={toggleTelegramNotificationsMutation.isPending}
                        role="switch"
                        aria-checked={profile.telegram_notifications}
                        className={cn(
                          "relative h-5 w-9 shrink-0 rounded-full transition-colors disabled:opacity-50",
                          profile.telegram_notifications ? "bg-action" : "bg-white/10"
                        )}
                        aria-label="Toggle Telegram alerts"
                      >
                        <span className={cn(
                          "absolute left-0.5 top-0.5 h-4 w-4 rounded-full bg-white shadow-sm transition-transform",
                          profile.telegram_notifications ? "translate-x-4" : "translate-x-0"
                        )} />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-start gap-3">
                    <button
                      onClick={handleSendTestNotification}
                      disabled={testSent === "sending"}
                      className="rounded-xl border border-line bg-raised px-4 py-2 text-xs font-semibold text-ink transition-colors hover:border-line-strong disabled:opacity-50"
                    >
                      {testSent === "sending"
                        ? "Sending test..."
                        : testSent === "success"
                        ? "Test sent, check Telegram"
                        : testSent === "error"
                        ? "Test failed"
                        : "Send test notification"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3 rounded-xl border border-line bg-raised p-5 text-center">
                  <p className="mx-auto max-w-md text-xs font-medium leading-relaxed text-mist">
                    Connect your Telegram account to receive instant notifications for new matching internships.
                  </p>
                  <button
                    onClick={handleConnectTelegram}
                    disabled={connectingTelegram}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-action px-6 py-2.5 text-xs font-semibold text-action-ink transition-colors hover:bg-[#9CC2FF] disabled:opacity-50"
                  >
                    {connectingTelegram ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        <span>Generating link...</span>
                      </>
                    ) : (
                      <>
                        <Send className="h-3.5 w-3.5" />
                        <span>Connect Telegram</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Preferred Categories Panel */}
          <div className="space-y-4 rounded-2xl border border-line bg-surface p-6">
            <div>
              <h3 className="mb-1 flex items-center gap-2 text-xs font-semibold text-ink">
                <Sparkles className="h-4 w-4 text-faint" /> Target categories
              </h3>
              <p className="text-[11px] font-medium text-faint">Choose matching areas</p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => {
                const selected = prefs.preferred_categories.includes(cat);
                return (
                  <button
                    key={cat}
                    onClick={() => toggleCategory(cat)}
                    aria-pressed={selected}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                      selected
                        ? "border-action/40 bg-action/10 text-action"
                        : "border-line bg-raised text-mist hover:text-ink"
                    )}
                  >
                    {selected && <Check className="mr-1 inline h-3 w-3 text-action" />}
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Target Locations Panel */}
          <div className="space-y-4 rounded-2xl border border-line bg-surface p-6">
            <div>
              <h3 className="mb-1 flex items-center gap-2 text-xs font-semibold text-ink">
                <MapPin className="h-4 w-4 text-faint" /> Target locations
              </h3>
              <p className="text-[11px] font-medium text-faint">Choose cities</p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {INDIA_CITIES.map((city) => {
                const selected = prefs.preferred_locations.includes(city);
                return (
                  <button
                    key={city}
                    onClick={() => toggleLocation(city)}
                    aria-pressed={selected}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-xs font-medium transition-colors",
                      selected
                        ? "border-action/40 bg-action/10 text-action"
                        : "border-line bg-raised text-mist hover:text-ink"
                    )}
                  >
                    {selected && <Check className="mr-1 inline h-3 w-3 text-action" />}
                    {city}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Saved Searches & Alerts Panel */}
          <div className="space-y-4 rounded-2xl border border-line bg-surface p-6">
            <div>
              <h3 className="mb-1 flex items-center gap-2 text-xs font-semibold text-ink">
                <Settings2 className="h-4 w-4 text-faint" /> Saved searches and alerts
              </h3>
              <p className="text-[11px] font-medium text-faint">Manage your saved searches and notifications</p>
            </div>

            {savedSearchesLoading ? (
              <div className="space-y-2">
                {[...Array(2)].map((_, i) => (
                  <div key={i} className="h-14 rounded-xl border border-line bg-raised" />
                ))}
              </div>
            ) : savedSearches?.length ? (
              <div className="space-y-3">
                {savedSearches.map((search: any) => (
                  <div key={search._id} className="flex items-center justify-between gap-4 rounded-xl border border-line bg-raised p-4">
                    <div className="min-w-0 space-y-1">
                      <span className="block truncate text-xs font-semibold text-ink">{search.name}</span>
                      <div className="flex flex-wrap items-center gap-x-2 text-[11px] font-medium text-faint">
                        <span className="rounded border border-action/30 bg-action/10 px-1.5 py-0.5 font-semibold capitalize text-action">
                          {search.frequency}
                        </span>
                        <span className="truncate">
                          Parameters: {Object.entries(search.query_params || {})
                            .map(([k, v]) => `${k}=${v}`)
                            .join(", ") || "None"}
                        </span>
                      </div>
                    </div>
                    <button
                      onClick={() => deleteSavedSearchMutation.mutate(search._id)}
                      disabled={deleteSavedSearchMutation.isPending}
                      className="shrink-0 rounded-lg border border-risk/30 px-3 py-1.5 text-[11px] font-semibold text-risk transition-colors hover:bg-risk/10 disabled:opacity-50"
                    >
                      Delete alert
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="rounded-xl border border-line bg-raised px-4 py-8 text-center text-xs font-medium leading-relaxed text-mist">
                No saved searches yet. Set up custom filters on the listings page.
              </div>
            )}
          </div>

          {/* Save Changes Button */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              onClick={() => updateMutation.mutate()}
              disabled={updateMutation.isPending}
              className={cn(
                "flex items-center gap-2 rounded-xl px-6 py-3 text-xs font-semibold transition-colors disabled:opacity-60",
                saved
                  ? "border border-ok/30 bg-ok/10 text-ok"
                  : "bg-action text-action-ink hover:bg-[#9CC2FF]"
              )}
            >
              {updateMutation.isPending ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : saved ? (
                <Check className="h-4 w-4 text-ok" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              {updateMutation.isPending ? "Saving changes..." : saved ? "Preferences saved" : "Save changes"}
            </button>
          </div>

        </div>

      </div>
    </div>
  );
}
