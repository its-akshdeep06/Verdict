"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  Calendar,
  CheckSquare,
  ChevronDown,
  ClipboardCheck,
  FileText,
  FolderKanban,
  Gavel,
  GitCompareArrows,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  RotateCcw,
  Scale,
  Settings2,
  Trophy,
  UserCheck,
  Users,
  X,
} from "lucide-react";
import type { UserRole } from "@/types/verdict";
import { useVerdict } from "@/context/VerdictContext";
import { useToast } from "@/components/ui/Toast";
import { BrandLogoMark } from "@/components/ui/BrandMark";
import { AccessDenied } from "@/components/ui/DataDisplay";
import { Countdown, StatusBadge } from "@/components/ui/Primitives";
import { getHomeRouteForRole, getWorkspaceName } from "@/lib/routes";
import { cn, formatRelativeTime } from "@/lib/formatters";

interface NavItem {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  matchExact?: boolean;
}

function getNavForRole(role: UserRole, eventSlug?: string): NavItem[] {
  if (role === "participant") {
    return [
      { href: "/participant/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/participant/team", label: "My Team", icon: Users },
      { href: "/participant/submission", label: "Project Submission", icon: FileText, matchExact: true },
      { href: "/participant/submission/status", label: "Submission Status", icon: ClipboardCheck },
      { href: eventSlug ? `/events/${eventSlug}` : "/events", label: "Event Information", icon: Calendar },
    ];
  }
  if (role === "judge") {
    return [
      { href: "/judge/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/judge/projects", label: "Assigned Projects", icon: FolderKanban },
      { href: "/judge/insights", label: "Evaluation Insights", icon: GitCompareArrows },
    ];
  }
  return [
    { href: "/organizer/dashboard", label: "Dashboard", icon: LayoutDashboard },
    { href: "/organizer/event", label: "Event Setup", icon: Settings2 },
    { href: "/organizer/teams", label: "Teams & Participants", icon: Users },
    { href: "/organizer/submissions", label: "Project Submissions", icon: FileText },
    { href: "/organizer/judges", label: "Judge Management", icon: UserCheck },
    { href: "/organizer/assignments", label: "Judge Assignments", icon: CheckSquare },
    { href: "/organizer/rubric", label: "Rubric Builder", icon: ListChecks },
    { href: "/organizer/judging", label: "Judging Progress", icon: Scale },
    { href: "/organizer/insights", label: "Evaluation Insights", icon: GitCompareArrows },
    { href: "/organizer/results", label: "Results & Publishing", icon: Trophy },
  ];
}

export function WorkspaceShell({
  requiredRole,
  pageTitle,
  breadcrumb,
  children,
}: {
  requiredRole: UserRole;
  pageTitle: string;
  breadcrumb?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { pushToast } = useToast();
  const {
    state,
    hydrated,
    currentUser,
    selectedEvent,
    currentRole,
    loginAsDemo,
    logout,
    selectEvent,
    markNotificationRead,
    markAllNotificationsRead,
    resetDemoData,
  } = useVerdict();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const navItems = useMemo(
    () => getNavForRole(requiredRole, selectedEvent?.slug),
    [requiredRole, selectedEvent?.slug]
  );

  const notifications = useMemo(() => {
    return state.notifications.filter(
      (n) =>
        (n.roleTarget === "all" || n.roleTarget === requiredRole) &&
        (!n.eventId || n.eventId === selectedEvent?.id)
    );
  }, [state.notifications, requiredRole, selectedEvent?.id]);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const workspaceName = getWorkspaceName(requiredRole);
  const accentStrip =
    requiredRole === "organizer"
      ? "border-t-vermilion"
      : requiredRole === "judge"
      ? "border-t-ink"
      : "border-t-pine";

  const roleBadgeStyle =
    requiredRole === "organizer"
      ? "bg-vermilion-soft text-vermilion border-vermilion-border"
      : requiredRole === "judge"
      ? "bg-ink text-paper border-ink"
      : "bg-pine-soft text-pine border-pine-border";

  if (!hydrated) {
    return (
      <div className="min-h-screen bg-paper flex items-center justify-center">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-ash">
          Loading {workspaceName}…
        </p>
      </div>
    );
  }

  // Unauthenticated or mismatched role guard
  if (!currentUser || currentRole !== requiredRole) {
    return (
      <div className="min-h-screen bg-paper px-5 py-12">
        <AccessDenied
          title={
            !currentUser
              ? `Sign in to enter ${workspaceName}`
              : `${workspaceName} requires ${requiredRole} access`
          }
          description={
            !currentUser
              ? "This workspace displays event-specific records. Sign in with your account or switch to a demo role to preview the workflow."
              : `You are currently signed in as ${currentUser.name} (${currentRole ?? "no role"} for this event). Use the role switcher below or return to your workspace.`
          }
          backHref={currentUser && currentRole ? getHomeRouteForRole(currentRole) : "/login"}
          backLabel={
            currentUser && currentRole
              ? `Go to ${getWorkspaceName(currentRole)}`
              : "Go to Sign In"
          }
        />
        <div className="max-w-xl mx-auto mt-4 border border-stone bg-paper-soft p-5 rounded-lg">
          <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ash mb-3">
            Quick Demo Preview (Local Mock Accounts)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {[
              { id: "user-arjun", role: "participant" as const, label: "Participant", sub: "Arjun Mehta" },
              { id: "user-maya", role: "judge" as const, label: "Judge", sub: "Dr. Maya Chen" },
              { id: "user-priya", role: "organizer" as const, label: "Organizer", sub: "Priya Nair" },
            ].map((demo) => (
              <button
                key={demo.id}
                type="button"
                onClick={() => {
                  loginAsDemo(demo.id, "evt-civic");
                  pushToast(`Switched to ${demo.sub}`, `Viewing ${getWorkspaceName(demo.role)}`, "info");
                  router.push(getHomeRouteForRole(demo.role));
                }}
                className="text-left border border-stone bg-ivory hover:border-ink px-3 py-2.5 rounded-lg transition-all duration-150 hover:-translate-y-[1px] hover:shadow-xs cursor-pointer"
              >
                <p className="text-xs font-semibold text-ink">{demo.label}</p>
                <p className="text-[11px] text-umber">{demo.sub}</p>
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  const sidebarContent = (onNavigate?: () => void) => (
    <div className={cn("flex flex-col h-full bg-ivory border-r border-stone border-t-[3px]", accentStrip)}>
      <div className="px-5 h-[68px] flex items-center justify-between border-b border-stone shrink-0">
        <Link href="/" className="group flex items-center gap-2.5 min-w-0">
          <BrandLogoMark tone="dark" size="sm" />
          <div className="leading-none min-w-0">
            <p className="font-editorial font-bold text-sm tracking-[0.12em] uppercase text-ink">
              Verdict
            </p>
            <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-ash mt-1 truncate">
              {workspaceName}
            </p>
          </div>
        </Link>
        {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            aria-label="Close sidebar"
            className="lg:hidden text-ash hover:text-ink p-1 cursor-pointer"
          >
            <X className="h-4.5 w-4.5" />
          </button>
        )}
      </div>

      <div className="px-5 py-3.5 border-b border-stone/70 bg-paper-soft">
        <p className="font-mono text-[9px] uppercase tracking-[0.14em] text-ash">
          Active Role
        </p>
        <div className="mt-1.5 flex items-center justify-between gap-2">
          <span
            className={cn(
              "inline-flex items-center gap-1.5 border rounded-full px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.08em]",
              roleBadgeStyle
            )}
          >
            {requiredRole === "judge" && <Gavel className="h-3 w-3" />}
            {requiredRole}
          </span>
          {selectedEvent && <StatusBadge status={selectedEvent.status} />}
        </div>
      </div>

      <nav
        aria-label={`${workspaceName} navigation`}
        className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5"
      >
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = item.matchExact
            ? pathname === item.href || pathname.startsWith("/participant/submission/preview")
            : pathname === item.href ||
              (item.href !== "/events" &&
                !item.href.startsWith("/events/") &&
                pathname.startsWith(`${item.href}/`));
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onNavigate}
              className={cn(
                "group flex items-center gap-3 px-3 py-2.5 rounded-lg text-[13px] font-medium transition-all duration-150 relative",
                isActive
                  ? "bg-paper text-ink border border-stone shadow-2xs"
                  : "text-umber hover:text-ink hover:bg-paper-soft hover:translate-x-[2px] border border-transparent"
              )}
            >
              {isActive && (
                <span
                  className={cn(
                    "absolute left-0 top-1.5 bottom-1.5 w-[3px]",
                    requiredRole === "organizer"
                      ? "bg-vermilion"
                      : requiredRole === "judge"
                      ? "bg-ink"
                      : "bg-pine"
                  )}
                />
              )}
              <Icon
                className={cn(
                  "h-4 w-4 shrink-0",
                  isActive ? "text-ink" : "text-ash"
                )}
              />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="p-4 border-t border-stone bg-paper-soft space-y-2.5 shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-ink text-paper flex items-center justify-center font-mono text-[11px] font-semibold shrink-0">
            {currentUser.initials}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-ink truncate">{currentUser.name}</p>
            <p className="text-[11px] text-ash truncate">{currentUser.email}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => {
            logout();
            router.push("/");
          }}
          className="w-full flex items-center justify-center gap-2 border border-stone bg-ivory hover:border-ink py-1.5 text-xs font-medium text-umber hover:text-ink rounded-lg transition-all duration-150 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-paper flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-[256px] shrink-0 sticky top-0 h-screen">
        {sidebarContent()}
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-[80] lg:hidden flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="absolute inset-0 bg-chamber/55"
            />
            <motion.aside
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="relative z-10 w-[272px] max-w-[85vw] h-full"
            >
              {sidebarContent(() => setMobileOpen(false))}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-40 h-[68px] bg-paper/94 backdrop-blur-md border-b border-stone px-4 sm:px-7 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open workspace navigation"
              className="lg:hidden h-9 w-9 flex items-center justify-center border border-stone bg-ivory hover:border-ink rounded-lg text-ink shrink-0 transition-colors cursor-pointer"
            >
              <Menu className="h-4.5 w-4.5" />
            </button>
            <div className="min-w-0">
              {breadcrumb && (
                <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-ash truncate leading-none mb-1">
                  {breadcrumb}
                </p>
              )}
              <h1 className="font-editorial text-lg sm:text-xl font-semibold text-ink tracking-[-0.02em] truncate leading-tight">
                {pageTitle}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {/* Judge deadline indicator in top bar */}
            {requiredRole === "judge" && selectedEvent && (
              <div className="hidden xl:flex items-center gap-2 border border-stone bg-ivory px-3 py-1.5 rounded-lg">
                <span className="font-mono text-[9px] uppercase tracking-[0.12em] text-ash">
                  Judging Closes:
                </span>
                <Countdown
                  targetIso={selectedEvent.dates.judgingDeadline}
                  timezone={selectedEvent.timezone}
                  compact
                />
              </div>
            )}

            {/* Event Selector */}
            <div className="hidden sm:flex items-center">
              <label htmlFor="workspace-event-select" className="sr-only">
                Selected event
              </label>
              <select
                id="workspace-event-select"
                value={selectedEvent?.id ?? ""}
                onChange={(e) => {
                  selectEvent(e.target.value || null);
                  pushToast("Event context updated", "Workspace refreshed for selected event.", "info");
                }}
                className="bg-ivory border border-stone-strong rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink max-w-[190px] cursor-pointer transition-colors hover:border-ink focus:outline-none focus:border-ink"
              >
                {state.events.map((evt) => (
                  <option key={evt.id} value={evt.id}>
                    {evt.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setProfileOpen(false);
                }}
                aria-label={`Notifications (${unreadCount} unread)`}
                className="relative h-9 w-9 flex items-center justify-center border border-stone bg-ivory hover:border-ink rounded-lg text-ink transition-all duration-150 cursor-pointer"
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 h-4 min-w-[16px] px-1 bg-vermilion text-paper font-mono text-[9px] font-bold rounded-full flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>

              <AnimatePresence>
                {notifOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    transition={{ duration: 0.14 }}
                    className="absolute right-0 mt-2 w-[320px] max-w-[calc(100vw-2rem)] bg-ivory border border-ink rounded-xl shadow-xl z-50 overflow-hidden"
                  >
                    <div className="px-4 py-3 border-b border-stone flex items-center justify-between">
                      <span className="font-mono text-[10px] uppercase tracking-[0.12em] font-semibold text-ink">
                        Notices ({unreadCount} unread)
                      </span>
                      {unreadCount > 0 && (
                        <button
                          type="button"
                          onClick={markAllNotificationsRead}
                          className="text-[11px] font-medium text-vermilion hover:underline cursor-pointer"
                        >
                          Mark all read
                        </button>
                      )}
                    </div>
                    <div className="max-h-[300px] overflow-y-auto divide-y divide-stone/70">
                      {notifications.length === 0 ? (
                        <p className="px-4 py-6 text-xs text-ash text-center">
                          No notices for this event.
                        </p>
                      ) : (
                        notifications.map((n) => (
                          <div
                            key={n.id}
                            onClick={() => {
                              markNotificationRead(n.id);
                              setNotifOpen(false);
                              if (n.href) router.push(n.href);
                            }}
                            className={cn(
                              "px-4 py-3 text-left cursor-pointer hover:bg-paper-soft transition-colors",
                              !n.read && "bg-brass-soft/45"
                            )}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="text-xs font-semibold text-ink">{n.title}</p>
                              {!n.read && (
                                <span className="h-1.5 w-1.5 rounded-full bg-vermilion mt-1 shrink-0" />
                              )}
                            </div>
                            <p className="text-xs text-umber mt-0.5 leading-relaxed">
                              {n.message}
                            </p>
                            <p className="font-mono text-[9px] text-ash uppercase mt-1.5">
                              {formatRelativeTime(n.timestamp)}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Profile & Demo Switcher */}
            <div className="relative">
              <button
                type="button"
                onClick={() => {
                  setProfileOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 border border-stone bg-ivory hover:border-ink px-2.5 h-9 rounded-lg transition-all duration-150 cursor-pointer"
              >
                <span className="h-6 w-6 bg-ink text-paper font-mono text-[10px] font-semibold flex items-center justify-center rounded-md">
                  {currentUser.initials}
                </span>
                <span className="hidden md:inline text-xs font-medium text-ink max-w-[110px] truncate">
                  {currentUser.name}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-ash" />
              </button>

              <AnimatePresence>
                {profileOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 6 }}
                    transition={{ duration: 0.14 }}
                    className="absolute right-0 mt-2 w-[260px] bg-ivory border border-ink rounded-xl shadow-xl z-50 overflow-hidden"
                  >
                    <div className="px-4 py-3 border-b border-stone bg-paper-soft">
                      <p className="text-xs font-semibold text-ink">{currentUser.name}</p>
                      <p className="text-[11px] text-ash truncate">{currentUser.email}</p>
                    </div>

                    <div className="p-2 border-b border-stone">
                      <p className="px-2 py-1 font-mono text-[9px] uppercase tracking-[0.14em] text-ash">
                        Demo Switcher (Mock Data)
                      </p>
                      {[
                        { id: "user-arjun", role: "participant" as const, label: "Participant · Arjun" },
                        { id: "user-nina", role: "participant" as const, label: "Participant · Nina (No Team)" },
                        { id: "user-maya", role: "judge" as const, label: "Judge · Dr. Maya Chen" },
                        { id: "user-priya", role: "organizer" as const, label: "Organizer · Priya Nair" },
                      ].map((demo) => (
                        <button
                          key={demo.id}
                          type="button"
                          onClick={() => {
                            loginAsDemo(demo.id, selectedEvent?.id ?? "evt-civic");
                            setProfileOpen(false);
                            pushToast("Demo role switched", demo.label, "info");
                            router.push(getHomeRouteForRole(demo.role));
                          }}
                          className={cn(
                            "w-full text-left px-2.5 py-2 text-xs rounded-lg flex items-center justify-between transition-colors cursor-pointer",
                            currentUser.id === demo.id
                              ? "bg-bone font-semibold text-ink"
                              : "text-umber hover:bg-paper-soft hover:text-ink"
                          )}
                        >
                          <span>{demo.label}</span>
                          {currentUser.id === demo.id && (
                            <span className="h-1.5 w-1.5 rounded-full bg-vermilion" />
                          )}
                        </button>
                      ))}
                    </div>

                    <div className="p-2 space-y-0.5">
                      <button
                        type="button"
                        onClick={() => {
                          resetDemoData();
                          setProfileOpen(false);
                          pushToast("Sample data restored", "Local mock state reset to initial seed.", "info");
                          router.push("/");
                        }}
                        className="w-full text-left px-2.5 py-2 text-xs text-umber hover:text-ink hover:bg-paper-soft rounded-lg flex items-center gap-2 cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reset Sample Data
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          logout();
                          setProfileOpen(false);
                          router.push("/");
                        }}
                        className="w-full text-left px-2.5 py-2 text-xs text-vermilion hover:bg-vermilion-soft rounded-lg flex items-center gap-2 cursor-pointer"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Sign Out
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </header>

        {/* Main Workspace Canvas */}
        <main
          className="flex-1 px-4 sm:px-7 py-6 sm:py-8 max-w-[1320px] w-full mx-auto"
          onClick={() => {
            if (notifOpen) setNotifOpen(false);
            if (profileOpen) setProfileOpen(false);
          }}
        >
          {children}
        </main>

        {/* Participant Mobile Sticky Quick Action */}
        {requiredRole === "participant" && pathname === "/participant/dashboard" && (
          <div className="sm:hidden sticky bottom-0 z-30 border-t border-stone bg-ivory/96 backdrop-blur px-4 py-3">
            <Link
              href="/participant/submission"
              className="w-full flex items-center justify-center bg-ink text-paper py-2.5 text-sm font-medium rounded-lg"
            >
              Open Project Submission
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
