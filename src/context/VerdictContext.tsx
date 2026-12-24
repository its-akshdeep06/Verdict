"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { UserRole } from "@/types/verdict";
import { authApi, eventsApi, notificationsApi } from "@/services/verdictService";

export interface SessionUser {
  id: string;
  email: string;
  emailVerified: boolean;
  name: string;
  initials: string;
  title: string | null;
  organization: string | null;
  memberships: { eventId: string; role: UserRole }[];
}

export interface EventSummary {
  id: string;
  slug: string;
  docketCode: string;
  name: string;
  tagline: string;
  description: string;
  organizerOrg: string;
  location: string;
  format: "Online" | "Hybrid" | "In-Person";
  status: string;
  featured: boolean;
  timezone: string;
  eventStart: string | null;
  tracks: { id: string; name: string }[];
}

export interface NotificationEntry {
  id: string;
  eventId: string | null;
  title: string;
  message: string;
  href: string | null;
  read: boolean;
  timestamp: string;
}

interface AuthResponse {
  ok: boolean;
  error?: string;
  role?: UserRole;
  emailVerificationRequired?: boolean;
}

interface VerdictContextValue {
  hydrated: boolean;
  loadingEvents: boolean;
  backendError: string | null;
  currentUser: SessionUser | null;
  events: EventSummary[];
  publicEvents: EventSummary[];
  selectedEvent: EventSummary | null;
  currentRole: UserRole | null;
  notifications: NotificationEntry[];

  refreshSession: () => Promise<boolean>;
  refreshEvents: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
  selectEventByIdOrSlug: (idOrSlug: string) => void;
  loadEventByIdOrSlug: (idOrSlug: string) => Promise<boolean>;

  login: (email: string, password: string) => Promise<AuthResponse>;
  registerParticipant: (name: string, email: string, password: string) => Promise<AuthResponse>;
  logout: () => Promise<void>;
  markNotificationRead: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;
}

const VerdictContext = createContext<VerdictContextValue | null>(null);

function makeInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "U";
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

/**
 * Clean session & event context backed strictly by real /api/v1 endpoints.
 * Zero localStorage business-state persistence, zero plaintext demo passwords,
 * and zero production demo role switching.
 */
export function VerdictProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [loadingEvents, setLoadingEvents] = useState(true);
  const [backendError, setBackendError] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<SessionUser | null>(null);
  const [publicEvents, setPublicEvents] = useState<EventSummary[]>([]);
  const [memberEvents, setMemberEvents] = useState<EventSummary[]>([]);
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [notifications, setNotifications] = useState<NotificationEntry[]>([]);

  const refreshEvents = useCallback(async () => {
    setLoadingEvents(true);
    const res = await eventsApi.list();
    setLoadingEvents(false);
    if (!res.ok) {
      setBackendError(res.error.message);
      setPublicEvents([]);
      return;
    }
    setBackendError(null);
    const mapped: EventSummary[] = res.data.events.map((e) => ({
      id: e.id,
      slug: e.slug,
      docketCode: e.docket_code,
      name: e.name,
      tagline: e.tagline,
      description: e.description,
      organizerOrg: e.organizer_org,
      location: e.location,
      format: e.format,
      status: e.status,
      featured: e.featured,
      timezone: e.iana_timezone,
      eventStart: e.event_start,
      tracks: e.tracks,
    }));
    setPublicEvents(mapped);
    setSelectedEventId((prev) => prev ?? mapped[0]?.id ?? null);
  }, []);

  const refreshNotifications = useCallback(async () => {
    const res = await notificationsApi.list();
    if (!res.ok) {
      setNotifications([]);
      return;
    }
    setNotifications(
      res.data.notifications.map((n) => ({
        id: n.id,
        eventId: n.event_id,
        title: n.title,
        message: n.body,
        href: n.href,
        read: Boolean(n.read_at),
        timestamp: n.created_at,
      }))
    );
  }, []);

  const refreshSession = useCallback(async () => {
    const res = await authApi.me();
    if (!res.ok) {
      setCurrentUser(null);
      setMemberEvents([]);
      setNotifications([]);
      return false;
    }
    const name = res.data.fullName || res.data.email.split("@")[0];
    setCurrentUser({
      id: res.data.id,
      email: res.data.email,
      emailVerified: res.data.emailVerified,
      name,
      initials: makeInitials(name),
      title: res.data.title,
      organization: res.data.organization,
      memberships: res.data.memberships.map((m) => ({
        eventId: m.eventId,
        role: m.role,
      })),
    });
    setMemberEvents(res.data.memberEvents.map((event) => ({
      id: event.id,
      slug: event.slug,
      docketCode: event.docket_code,
      name: event.name,
      tagline: event.tagline,
      description: event.description,
      organizerOrg: event.organizer_org,
      location: event.location,
      format: event.format,
      status: event.status,
      featured: event.featured,
      timezone: event.iana_timezone,
      eventStart: event.event_start,
      tracks: event.tracks,
    })));
    setSelectedEventId((previous) => {
      const activeMemberships = new Set(res.data.memberships.map((membership) => membership.eventId));
      if (previous && activeMemberships.has(previous)) return previous;
      return res.data.memberships[0]?.eventId ?? previous;
    });
    void refreshNotifications();
    return true;
  }, [refreshNotifications]);

  useEffect(() => {
    let active = true;
    (async () => {
      await Promise.all([refreshEvents(), refreshSession()]);
      if (active) setHydrated(true);
    })();
    return () => {
      active = false;
    };
  }, [refreshEvents, refreshSession]);

  const events = useMemo(() => {
    const byId = new Map<string, EventSummary>();
    for (const event of publicEvents) byId.set(event.id, event);
    for (const event of memberEvents) byId.set(event.id, event);
    return [...byId.values()];
  }, [publicEvents, memberEvents]);

  const selectedEvent = useMemo(() => {
    if (!selectedEventId) return events[0] ?? null;
    return events.find((e) => e.id === selectedEventId) ?? events[0] ?? null;
  }, [events, selectedEventId]);

  const currentRole: UserRole | null = useMemo(() => {
    if (!currentUser) return null;
    if (selectedEvent) {
      const m = currentUser.memberships.find((mem) => mem.eventId === selectedEvent.id);
      if (m) return m.role;
    }
    return currentUser.memberships[0]?.role ?? null;
  }, [currentUser, selectedEvent]);

  const selectEventByIdOrSlug = useCallback(
    (idOrSlug: string) => {
      const found = events.find((e) => e.id === idOrSlug || e.slug === idOrSlug);
      if (found) setSelectedEventId(found.id);
    },
    [events]
  );
  const loadEventByIdOrSlug = useCallback(
    async (idOrSlug: string): Promise<boolean> => {
      const found = events.find((event) => event.id === idOrSlug || event.slug === idOrSlug);
      if (found) {
        setSelectedEventId(found.id);
        return true;
      }

      const result = await eventsApi.getBySlug(idOrSlug);
      if (!result.ok) return false;

      const source = result.data.event;
      const mapped: EventSummary = {
        id: source.id,
        slug: source.slug,
        docketCode: source.docket_code,
        name: source.name,
        tagline: source.tagline,
        description: source.description,
        organizerOrg: source.organizer_org,
        location: source.location,
        format: source.format,
        status: source.status,
        featured: source.featured,
        timezone: source.iana_timezone,
        eventStart: result.data.schedule?.event_starts_at ?? null,
        tracks: result.data.tracks.map((track) => ({ id: track.id, name: track.name })),
      };

      const updateEventList = source.is_public ? setPublicEvents : setMemberEvents;
      updateEventList((previous) =>
        previous.some((event) => event.id === mapped.id)
          ? previous.map((event) => event.id === mapped.id ? mapped : event)
          : [...previous, mapped]
      );
      setSelectedEventId(mapped.id);
      return true;
    },
    [events]
  );

  const login = useCallback(
    async (email: string, password: string): Promise<AuthResponse> => {
      const res = await authApi.login({ email, password });
      if (!res.ok) {
        return { ok: false, error: res.error.message };
      }
      const sessionRestored = await refreshSession();
      if (!sessionRestored) {
        return { ok: false, error: "Credentials accepted, but session restoration failed. Please try again." };
      }
      if (res.data.memberships.length === 0) {
        return { ok: true };
      }
      const preferredMembership =
        (selectedEvent &&
          res.data.memberships.find((m) => m.eventId === selectedEvent.id)) ||
        res.data.memberships[0];
      if (preferredMembership) setSelectedEventId(preferredMembership.eventId);
      return { ok: true, role: preferredMembership?.role };
    },
    [refreshSession, selectedEvent]
  );

  const registerParticipant = useCallback(
    async (name: string, email: string, password: string): Promise<AuthResponse> => {
      const res = await authApi.signup({
        name,
        email,
        password,
        acceptTerms: true,
      });
      if (!res.ok) {
        return { ok: false, error: res.error.message };
      }
      if (!res.data.emailVerificationRequired) {
        await refreshSession();
      }
      return {
        ok: true,
        role: "participant",
        emailVerificationRequired: res.data.emailVerificationRequired,
      };
    },
    [refreshSession]
  );

  const logout = useCallback(async () => {
    await authApi.logout();
    setCurrentUser(null);
    setMemberEvents([]);
    setNotifications([]);
  }, []);

  const markNotificationRead = useCallback(async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
    await notificationsApi.markRead(id);
  }, []);

  const markAllNotificationsRead = useCallback(async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    await notificationsApi.markAllRead();
  }, []);

  const value: VerdictContextValue = {
    hydrated,
    loadingEvents,
    backendError,
    currentUser,
    events,
    publicEvents,
    selectedEvent,
    currentRole,
    notifications,
    refreshSession,
    refreshEvents,
    refreshNotifications,
    selectEventByIdOrSlug,
    loadEventByIdOrSlug,
    login,
    registerParticipant,
    logout,
    markNotificationRead,
    markAllNotificationsRead,
  };

  return <VerdictContext.Provider value={value}>{children}</VerdictContext.Provider>;
}

export function useVerdict() {
  const ctx = useContext(VerdictContext);
  if (!ctx) throw new Error("useVerdict must be used within VerdictProvider");
  return ctx;
}
