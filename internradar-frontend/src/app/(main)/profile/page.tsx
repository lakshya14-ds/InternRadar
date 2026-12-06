"use client";

import { useState, useEffect, useMemo } from "react";
import { useSession } from "next-auth/react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { motion, AnimatePresence } from "framer-motion";
import { User, Bell, Save, Loader2, Check, Mail, Sparkles, Shield, MapPin, Settings2, Eye, Award, Terminal, FileText, Upload, Send } from "lucide-react";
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

  if (!session) {
    return (
      <div className="flex flex-col items-center justify-center py-24 text-on-surface-variant bg-surface-container/20 border border-border-glass rounded-2xl glass max-w-xl mx-auto mt-10">
        <div className="w-14 h-14 rounded-2xl bg-electric-blue/10 border border-electric-blue/25 flex items-center justify-center mb-4 text-electric-blue">
          <User className="w-6 h-6" />
        </div>
        <h2 className="text-white font-extrabold text-sm uppercase tracking-wider mb-1 font-label-mono">Verify Your Profile</h2>
        <p className="text-xs text-on-surface-variant max-w-xs text-center mb-4 font-semibold leading-relaxed">
          Please log in to manage preferences, configure categories, and save jobs.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-16">
      {/* Title */}
      <div>
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-electric-blue/10 border border-electric-blue/20 text-electric-blue text-xs font-semibold mb-2">
          <Settings2 className="w-3.5 h-3.5 text-electric-blue" /> Account Settings
        </div>
        <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white mb-0.5">My Profile & Alert Preferences</h1>
        <p className="text-on-surface-variant text-xs font-semibold">
          Configure job alerts, target categories, and location filters
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 items-start">
        
        {/* LEFT COLUMN: Student Card & Details */}
        <div className="lg:col-span-1 space-y-6">
          <div className="relative overflow-hidden rounded-3xl border border-border-glass bg-surface-container/20 p-6 glass">
            {/* Ambient light glow */}
            <div className="absolute -top-12 -right-12 w-32 h-32 bg-electric-blue/10 blur-2xl rounded-full"></div>

            <div className="flex flex-col items-center text-center space-y-4 relative z-10">
              <div className="relative group">
                <div className="absolute -inset-1 bg-gradient-to-r from-electric-blue to-soft-violet rounded-full blur opacity-25 group-hover:opacity-40 transition-opacity" />
                <div className="relative w-28 h-28 rounded-full border-4 border-electric-blue p-0.5">
                  <div className="w-full h-full rounded-full bg-gradient-to-tr from-electric-blue to-soft-violet flex items-center justify-center text-3xl font-black text-white uppercase shadow-inner">
                    {name.charAt(0) || "S"}
                  </div>
                </div>
              </div>

              <div>
                <h2 className="text-base font-extrabold text-white">{name || "Student Candidate"}</h2>
                <p className="text-[10px] font-label-mono text-on-surface-variant mt-0.5 font-bold uppercase tracking-wider">{session.user?.email}</p>
              </div>

              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-[9px] font-bold uppercase tracking-wider">
                <Award className="w-3.5 h-3.5 text-emerald-400" /> Verified Candidate
              </div>

              {isEditingName ? (
                <div className="w-full pt-4 space-y-2">
                  <input
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 bg-[#0a0f34]/60 border border-border-glass rounded-xl text-xs text-white focus:outline-none focus:border-electric-blue/40 text-center font-bold"
                  />
                  <button 
                    onClick={() => setIsEditingName(false)}
                    className="px-4 py-1.5 rounded-full bg-electric-blue text-background font-label-mono text-[10px] font-bold active:scale-95 transition-all"
                  >
                    Confirm Changes
                  </button>
                </div>
              ) : (
                <button 
                  onClick={() => setIsEditingName(true)}
                  className="mt-2 px-5 py-1.5 rounded-full border border-white/10 bg-white/5 backdrop-blur-md hover:bg-white/10 transition-all font-label-mono text-[10px] uppercase tracking-wider font-semibold active:scale-95"
                >
                  Edit Profile
                </button>
              )}
            </div>
          </div>

          {/* Account Details Box */}
          <div className="rounded-2xl border border-border-glass bg-surface-container/20 p-6 glass space-y-5">
            <h3 className="text-[10px] font-bold text-on-surface-variant/40 uppercase tracking-widest flex items-center gap-2 border-b border-white/5 pb-2.5 font-label-mono">
              <User className="w-4 h-4 text-electric-blue" /> General Details
            </h3>

            <div className="space-y-4">
              <div>
                <label className="block text-[9px] font-bold text-on-surface-variant uppercase tracking-widest mb-1.5 font-label-mono">Full Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-[#0a0f34]/60 border border-border-glass rounded-xl text-xs text-white focus:outline-none focus:border-electric-blue/40"
                  placeholder="Enter full name"
                />
              </div>
              <div>
                <label className="block text-[9px] font-bold text-on-surface-variant uppercase tracking-widest mb-1.5 font-label-mono">Email Address</label>
                <input
                  type="text"
                  value={session.user?.email || ""}
                  disabled
                  className="w-full px-3.5 py-2.5 bg-[#0a0f34]/30 border border-border-glass rounded-xl text-xs text-on-surface-variant/50 cursor-not-allowed font-semibold"
                />
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Profile Content Settings */}
        <div className="lg:col-span-2 space-y-6">
          
          {/* Interests & Career Goals Bento Panel */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            
            {/* Interests Section */}
            <div className="glass rounded-3xl p-6 border border-border-glass bg-surface-container/20 space-y-5">
              <div className="flex items-center gap-2">
                <Terminal className="text-electric-blue w-4 h-4" />
                <h3 className="font-label-mono text-[10px] text-on-surface-variant uppercase tracking-widest font-bold">Interests</h3>
              </div>
              <div className="flex flex-wrap gap-2">
                {prefs.preferred_categories.length > 0 ? (
                  prefs.preferred_categories.map((cat) => (
                    <span key={cat} className="px-3.5 py-1.5 rounded-full bg-[#006eff]/10 border border-electric-blue/30 text-electric-blue font-label-mono text-[10px] tag-glow cursor-default transition-all duration-300">
                      {cat}
                    </span>
                  ))
                ) : (
                  <span className="text-xs text-on-surface-variant/60 font-semibold italic">Configure target categories below.</span>
                )}
              </div>
            </div>

            {/* Career Goals Section */}
            <div className="glass rounded-3xl p-6 border border-border-glass bg-surface-container/20 space-y-5">
              <div className="flex items-center gap-2">
                <Sparkles className="text-soft-violet w-4 h-4" />
                <h3 className="font-label-mono text-[10px] text-on-surface-variant uppercase tracking-widest font-bold">Career Goals</h3>
              </div>
              <div className="p-4 bg-surface-charcoal border border-border-glass rounded-xl font-label-mono text-xs leading-relaxed text-on-surface/90">
                <span className="text-soft-violet"># Target:</span> Staff Engineer<br/>
                <span className="text-electric-blue">Aiming for technical roles at elite infrastructure firms. Focused on large-scale distributed systems and compiler optimizations.</span>
              </div>
            </div>

          </div>

          {/* Resume Upload Panel */}
          <div className="glass rounded-3xl p-6 border border-border-glass bg-surface-container/20">
            <div className="flex flex-col md:flex-row items-center justify-between gap-6">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 flex items-center justify-center rounded-xl bg-electric-blue/15 text-electric-blue border border-electric-blue/20">
                  <FileText className="w-5 h-5 text-electric-blue" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <p className="font-label-mono text-[11px] font-bold text-white uppercase tracking-wider">{name.replace(/\s+/g, "_")}_Resume.pdf</p>
                    <div className="w-4 h-4 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center">
                      <Check className="w-2.5 h-2.5 text-emerald-400 stroke-[3px]" />
                    </div>
                  </div>
                  <p className="text-[10px] font-label-mono text-on-surface-variant/60 font-semibold mt-0.5">Last updated: 2 days ago</p>
                </div>
              </div>
              <button className="w-full md:w-auto px-6 py-2.5 rounded-xl bg-electric-blue hover:bg-blue-600 text-background font-label-mono text-[11px] font-bold shadow-lg shadow-electric-blue/10 transition-all active:scale-95 flex items-center justify-center gap-1">
                <Upload className="w-3.5 h-3.5" />
                <span>Update Resume</span>
              </button>
            </div>
          </div>

          {/* Notifications Alerts Panel */}
          <div id="alerts" className="rounded-2xl border border-border-glass bg-surface-container/20 p-6 glass space-y-5">
            <h3 className="text-[10px] font-bold text-on-surface-variant/40 uppercase tracking-widest flex items-center gap-2 border-b border-white/5 pb-2.5 font-label-mono">
              <Bell className="w-4 h-4 text-electric-blue" /> Notifications & Alerts
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="flex items-center justify-between p-4 bg-[#0a0f34]/60 border border-border-glass rounded-xl">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="p-1.5 rounded-lg bg-electric-blue/10 text-electric-blue shrink-0">
                    <Mail className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-white block">Email Curation Digests</span>
                    <span className="text-[10px] text-on-surface-variant/60 block truncate font-semibold mt-0.5">Digest notifications</span>
                  </div>
                </div>
                <button
                  onClick={() => setPrefs((p) => ({ ...p, email_alerts_enabled: !p.email_alerts_enabled }))}
                  className={cn("relative w-9 h-5 rounded-full transition-colors shrink-0 focus:outline-none", prefs.email_alerts_enabled ? "bg-electric-blue" : "bg-white/10")}
                  aria-label="Toggle Email Alerts"
                >
                  <span className={cn("absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full transition-transform shadow-sm", prefs.email_alerts_enabled ? "translate-x-4" : "translate-x-0")} />
                </button>
              </div>

              <div className="flex items-center justify-between p-4 bg-[#0a0f34]/60 border border-border-glass rounded-xl">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="p-1.5 rounded-lg bg-soft-violet/10 text-soft-violet shrink-0">
                    <Eye className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="text-xs font-bold text-white block">Remote Placement Only</span>
                    <span className="text-[10px] text-on-surface-variant/60 block truncate font-semibold mt-0.5">Filter for work from home</span>
                  </div>
                </div>
                <button
                  onClick={() => setPrefs((p) => ({ ...p, remote_only: !p.remote_only }))}
                  className={cn("relative w-9 h-5 rounded-full transition-colors shrink-0 focus:outline-none", prefs.remote_only ? "bg-electric-blue" : "bg-white/10")}
                  aria-label="Toggle Remote Only Preference"
                >
                  <span className={cn("absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full transition-transform shadow-sm", prefs.remote_only ? "translate-x-4" : "translate-x-0")} />
                </button>
              </div>
            </div>

            {/* Telegram Alerts Sub-Section */}
            <div className="border-t border-white/5 pt-5 space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-white flex items-center gap-1.5 font-label-mono uppercase tracking-wider">
                    <Send className="w-3.5 h-3.5 text-electric-blue" /> Telegram Alerts Integration
                  </h4>
                  <p className="text-[10px] text-on-surface-variant/60 block font-semibold mt-0.5">
                    Receive instant alerts on Telegram when new matching internships are discovered
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={cn(
                    "text-[9px] font-bold px-2 py-0.5 rounded uppercase tracking-wider font-label-mono border",
                    profile?.telegram_connected
                      ? "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                      : "bg-white/5 border-white/5 text-on-surface-variant/70"
                  )}>
                    {profile?.telegram_connected ? "Connected" : "Disconnected"}
                  </span>
                </div>
              </div>

              {profile?.telegram_connected ? (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Username and Info */}
                    <div className="flex items-center justify-between p-4 bg-[#0a0f34]/60 border border-border-glass rounded-xl">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="p-1.5 rounded-lg bg-electric-blue/10 text-electric-blue shrink-0">
                          <User className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="text-xs font-bold text-white block">Connected Account</span>
                          <span className="text-[10px] text-on-surface-variant/60 block truncate font-semibold mt-0.5">
                            @{profile.telegram_username}
                          </span>
                        </div>
                      </div>
                      <button
                        onClick={() => disconnectTelegramMutation.mutate()}
                        disabled={disconnectTelegramMutation.isPending}
                        className="text-[9px] font-bold uppercase tracking-wider text-red-400 hover:text-red-300 px-3 py-1.5 rounded-lg border border-red-500/10 hover:bg-red-500/10 transition-all shrink-0 focus:outline-none font-label-mono disabled:opacity-50"
                      >
                        {disconnectTelegramMutation.isPending ? "Disconnecting..." : "Disconnect"}
                      </button>
                    </div>

                    {/* Telegram Alerts Toggle */}
                    <div className="flex items-center justify-between p-4 bg-[#0a0f34]/60 border border-border-glass rounded-xl">
                      <div className="flex items-start gap-3 min-w-0">
                        <div className="p-1.5 rounded-lg bg-soft-violet/10 text-soft-violet shrink-0">
                          <Bell className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <span className="text-xs font-bold text-white block">Telegram Notifications</span>
                          <span className="text-[10px] text-on-surface-variant/60 block truncate font-semibold mt-0.5">
                            Enable real-time push alerts
                          </span>
                        </div>
                      </div>
                      <button
                        onClick={() => toggleTelegramNotificationsMutation.mutate(!profile.telegram_notifications)}
                        disabled={toggleTelegramNotificationsMutation.isPending}
                        className={cn(
                          "relative w-9 h-5 rounded-full transition-colors shrink-0 focus:outline-none disabled:opacity-50",
                          profile.telegram_notifications ? "bg-electric-blue" : "bg-white/10"
                        )}
                        aria-label="Toggle Telegram Alerts"
                      >
                        <span className={cn(
                          "absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full transition-transform shadow-sm",
                          profile.telegram_notifications ? "translate-x-4" : "translate-x-0"
                        )} />
                      </button>
                    </div>
                  </div>

                  <div className="flex items-center justify-start gap-3">
                    <button
                      onClick={handleSendTestNotification}
                      disabled={testSent === "sending"}
                      className="px-4 py-2 bg-white/5 border border-white/10 hover:bg-white/10 text-white rounded-xl text-[10px] font-bold font-label-mono uppercase tracking-wider transition-all disabled:opacity-50"
                    >
                      {testSent === "sending"
                        ? "Sending Test..."
                        : testSent === "success"
                        ? "Test Sent! Check Telegram"
                        : testSent === "error"
                        ? "Test Failed"
                        : "Send Test Notification"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-5 bg-[#0a0f34]/40 border border-border-glass rounded-xl text-center space-y-3">
                  <p className="text-xs font-semibold text-on-surface-variant/85 max-w-md mx-auto leading-relaxed">
                    Connect your Telegram account to receive instant curation notifications for elite software, engineering, and data science internships.
                  </p>
                  <button
                    onClick={handleConnectTelegram}
                    disabled={connectingTelegram}
                    className="inline-flex items-center gap-1.5 px-6 py-2.5 rounded-xl bg-electric-blue hover:bg-blue-600 text-background font-label-mono text-[11px] font-bold shadow-lg shadow-electric-blue/10 transition-all active:scale-95 disabled:opacity-50"
                  >
                    {connectingTelegram ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Generating Link...</span>
                      </>
                    ) : (
                      <>
                        <Send className="w-3.5 h-3.5 text-background" />
                        <span>Connect Telegram Bot</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Preferred Categories Panel */}
          <div className="rounded-2xl border border-border-glass bg-surface-container/20 p-6 glass space-y-4">
            <div>
              <h3 className="text-[10px] font-bold text-on-surface-variant/40 uppercase tracking-widest flex items-center gap-2 mb-1 font-label-mono">
                <Sparkles className="w-4 h-4 text-electric-blue" /> Target Categories
              </h3>
              <p className="text-[9px] text-on-surface-variant/50 font-bold uppercase tracking-wider font-label-mono">Configure specific matching verticals</p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {CATEGORIES.map((cat) => {
                const selected = prefs.preferred_categories.includes(cat);
                return (
                  <button
                    key={cat}
                    onClick={() => toggleCategory(cat)}
                    className={cn(
                      "text-[9px] font-bold px-3 py-1.5 rounded-full border transition-all uppercase tracking-wider focus:outline-none font-label-mono",
                      selected
                        ? "bg-electric-blue/10 border-electric-blue/30 text-electric-blue shadow-lg shadow-electric-blue/5"
                        : "bg-white/5 border-white/5 text-on-surface-variant hover:border-electric-blue/20 hover:text-white"
                    )}
                  >
                    {selected && <Check className="w-3 h-3 inline mr-1 text-electric-blue" />}
                    {cat}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Target Locations Panel */}
          <div className="rounded-2xl border border-border-glass bg-surface-container/20 p-6 glass space-y-4">
            <div>
              <h3 className="text-[10px] font-bold text-on-surface-variant/40 uppercase tracking-widest flex items-center gap-2 mb-1 font-label-mono">
                <MapPin className="w-4 h-4 text-electric-blue" /> Target Locations
              </h3>
              <p className="text-[9px] text-on-surface-variant/50 font-bold uppercase tracking-wider font-label-mono">Select metropolitan placement hubs</p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {INDIA_CITIES.map((city) => {
                const selected = prefs.preferred_locations.includes(city);
                return (
                  <button
                    key={city}
                    onClick={() => toggleLocation(city)}
                    className={cn(
                      "text-[9px] font-bold px-3 py-1.5 rounded-full border transition-all uppercase tracking-wider focus:outline-none font-label-mono",
                      selected
                        ? "bg-electric-blue/10 border-electric-blue/30 text-electric-blue shadow-lg shadow-electric-blue/5"
                        : "bg-white/5 border-white/5 text-on-surface-variant hover:border-electric-blue/20 hover:text-white"
                    )}
                  >
                    {selected && <Check className="w-3 h-3 inline mr-1 text-electric-blue" />}
                    {city}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Saved Searches & Alerts Panel */}
          <div className="rounded-2xl border border-border-glass bg-surface-container/20 p-6 glass space-y-4">
            <div>
              <h3 className="text-[10px] font-bold text-on-surface-variant/40 uppercase tracking-widest flex items-center gap-2 mb-1 font-label-mono">
                <Settings2 className="w-4 h-4 text-electric-blue" /> Saved Searches & Active Alerts
              </h3>
              <p className="text-[9px] text-on-surface-variant/50 font-bold uppercase tracking-wider font-label-mono">Manage your custom search queries and notifications</p>
            </div>

            {savedSearchesLoading ? (
              <div className="space-y-2 animate-pulse">
                {[...Array(2)].map((_, i) => (
                  <div key={i} className="h-14 bg-white/5 border border-white/5 rounded-xl glass" />
                ))}
              </div>
            ) : savedSearches?.length ? (
              <div className="space-y-3">
                {savedSearches.map((search: any) => (
                  <div key={search._id} className="flex items-center justify-between p-4 bg-[#0a0f34]/60 border border-border-glass rounded-xl gap-4">
                    <div className="space-y-1 min-w-0">
                      <span className="text-xs font-bold text-white block truncate">{search.name}</span>
                      <div className="flex flex-wrap items-center gap-x-2 text-[9px] text-on-surface-variant font-bold uppercase tracking-wider">
                        <span className="capitalize bg-electric-blue/10 text-electric-blue border border-electric-blue/20 px-1.5 py-0.2 rounded font-extrabold font-label-mono">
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
                      className="text-[9px] font-bold uppercase tracking-wider text-red-400 hover:text-red-300 px-3 py-1.5 rounded-lg border border-red-500/10 hover:bg-red-500/10 transition-all shrink-0 focus:outline-none font-label-mono"
                    >
                      Delete Alert
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-on-surface-variant/60 text-xs bg-[#0a0f34]/20 rounded-xl border border-border-glass font-semibold leading-relaxed">
                No active saved searches found. Setup custom filters on the listings page.
              </div>
            )}
          </div>

          {/* Save Changes Floating Action Button */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              onClick={() => updateMutation.mutate()}
              disabled={updateMutation.isPending}
              className={cn(
                "flex items-center gap-2 px-6 py-3 rounded-xl text-xs font-extrabold transition-all duration-350 shadow-lg focus:outline-none",
                saved
                  ? "bg-emerald-600/15 border border-emerald-500/25 text-emerald-450"
                  : "bg-gradient-to-r from-electric-blue to-soft-violet hover:from-blue-600 hover:to-violet-600 text-white shadow-electric-blue/10"
              )}
            >
              {updateMutation.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : saved ? (
                <Check className="w-4 h-4 text-emerald-400" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              {updateMutation.isPending ? "Saving changes..." : saved ? "Preferences saved!" : "Save Configuration"}
            </button>
          </div>

        </div>

      </div>
    </div>
  );
}
