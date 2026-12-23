export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

/**
 * Typed Database schema matching supabase/migrations/001..005.
 * Once Supabase CLI + Docker are available locally, regenerate directly with:
 *   supabase gen types typescript --local > src/lib/supabase/types.ts
 */
export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          full_name: string;
          title: string | null;
          organization: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email: string;
          full_name: string;
          title?: string | null;
          organization?: string | null;
        };
        Update: {
          full_name?: string;
          title?: string | null;
          organization?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
      event_memberships: {
        Row: {
          id: string;
          event_id: string;
          user_id: string;
          role: "participant" | "judge" | "organizer";
          status: "active" | "suspended";
          joined_at: string;
        };
        Insert: {
          id?: string;
          event_id: string;
          user_id: string;
          role: "participant" | "judge" | "organizer";
          status?: "active" | "suspended";
        };
        Update: {
          status?: "active" | "suspended";
        };
        Relationships: [];
      };
      event_invitations: {
        Row: {
          id: string;
          event_id: string;
          email: string;
          role: "judge" | "organizer";
          token_hash: string;
          invitee_name: string | null;
          invitee_title: string | null;
          invitee_organization: string | null;
          invitee_expertise: string[];
          invited_by: string;
          expires_at: string;
          accepted_at: string | null;
          revoked_at: string | null;
          created_at: string;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
      events: {
        Row: {
          id: string;
          slug: string;
          docket_code: string;
          name: string;
          tagline: string;
          description: string;
          organizer_org: string;
          location: string;
          format: "Online" | "Hybrid" | "In-Person";
          status: string;
          featured: boolean;
          is_public: boolean;
          iana_timezone: string;
          contact_email: string;
          reveal_at: string | null;
          reveal_by: string | null;
          published_snapshot_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
      event_schedules: {
        Row: {
          event_id: string;
          registration_opens_at: string;
          registration_closes_at: string;
          team_formation_closes_at: string;
          event_starts_at: string;
          event_ends_at: string;
          submission_opens_at: string;
          submission_closes_at: string;
          judging_starts_at: string;
          judging_closes_at: string;
          results_announcement_at: string;
          updated_at: string;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
      event_rules: {
        Row: {
          event_id: string;
          eligibility: string;
          solo_allowed: boolean;
          min_team_size: number;
          max_team_size: number;
          accepted_mime_types: string[];
          max_upload_size_mb: number;
          late_policy: string;
          judges_required_per_project: number;
          score_scale_max: number;
          public_show_criterion_averages: boolean;
          public_show_approved_feedback: boolean;
          public_show_links: boolean;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
      event_tracks: {
        Row: {
          id: string;
          event_id: string;
          name: string;
          description: string;
          instructions: string | null;
          position: number;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
      teams: {
        Row: {
          id: string;
          event_id: string;
          track_id: string | null;
          name: string;
          leader_id: string | null;
          status: "Active" | "Incomplete" | "Disqualified" | "Withdrawn" | "Empty";
          created_at: string;
          updated_at: string;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
      team_members: {
        Row: {
          id: string;
          event_id: string;
          team_id: string;
          user_id: string;
          role_label: string;
          joined_at: string;
          left_at: string | null;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
      team_join_codes: {
        Row: {
          id: string;
          event_id: string;
          team_id: string;
          code_hash: string;
          created_by: string;
          expires_at: string;
          revoked_at: string | null;
          max_uses: number | null;
          use_count: number;
          created_at: string;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
      team_invitations: {
        Row: {
          id: string;
          event_id: string;
          team_id: string;
          email: string;
          token_hash: string;
          invited_by: string;
          expires_at: string;
          accepted_at: string | null;
          revoked_at: string | null;
          created_at: string;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
      submissions: {
        Row: {
          id: string;
          event_id: string;
          team_id: string;
          docket_id: string;
          track_id: string | null;
          title: string;
          tagline: string;
          problem: string;
          target_users: string;
          solution: string;
          value_proposition: string;
          differentiator: string;
          features: string[];
          tech_stack: string[];
          github_url: string;
          live_demo_url: string;
          video_url: string;
          pre_existing_work_disclosure: string;
          ai_tools_disclosure: string;
          status: "Draft" | "Submitted" | "Locked" | "Reopened";
          submitted_at: string | null;
          reopened_reason: string | null;
          reopened_deadline_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
      submission_files: {
        Row: {
          id: string;
          event_id: string;
          submission_id: string;
          team_id: string;
          storage_bucket: string;
          storage_path: string;
          original_filename: string;
          mime_type: string;
          size_bytes: number;
          category: "presentation" | "screenshot" | "diagram" | "other";
          uploaded_by: string;
          upload_status: "pending" | "confirmed" | "rejected";
          created_at: string;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
      submission_receipts: {
        Row: {
          id: string;
          event_id: string;
          submission_id: string;
          receipt_code: string;
          content_sha256: string;
          submitted_by: string;
          submitted_at: string;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
      judge_profiles: {
        Row: {
          id: string;
          event_id: string;
          user_id: string;
          title: string;
          organization: string;
          expertise: string[];
          role_status: "Active" | "Invited" | "Inactive";
          created_at: string;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
      judge_assignments: {
        Row: {
          id: string;
          event_id: string;
          judge_id: string;
          submission_id: string;
          assigned_by: string;
          assigned_at: string;
          status: "Not Started" | "In Progress" | "Submitted" | "Revision Requested";
          conflict_state: "None" | "Declared" | "Resolved";
          conflict_reason: string | null;
          conflict_declared_at: string | null;
          extension_deadline_at: string | null;
          extension_reason: string | null;
          extension_authorized_by: string | null;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
      rubric_versions: {
        Row: {
          id: string;
          event_id: string;
          version_number: number;
          status: "draft" | "active" | "locked";
          locked_at: string | null;
          created_by: string;
          created_at: string;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
      rubric_criteria: {
        Row: {
          id: string;
          rubric_version_id: string;
          position: number;
          name: string;
          description: string;
          weight: number;
          max_score: number;
          required_comment: boolean;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
      evaluations: {
        Row: {
          id: string;
          event_id: string;
          assignment_id: string;
          rubric_version_id: string;
          judge_id: string;
          submission_id: string;
          status: "In Progress" | "Submitted" | "Revision Requested";
          overall_summary: string | null;
          submitted_at: string | null;
          updated_at: string;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
      evaluation_scores: {
        Row: {
          id: string;
          evaluation_id: string;
          criterion_id: string;
          score: number;
          comment: string;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
      evaluation_revisions: {
        Row: {
          id: string;
          evaluation_id: string;
          revision_number: number;
          authorized_by: string;
          authorization_reason: string;
          authorized_at: string;
          submitted_by: string | null;
          submitted_at: string | null;
          previous_payload: Json;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
      tie_break_rounds: {
        Row: {
          id: string;
          event_id: string;
          status: "open" | "completed" | "cancelled";
          tied_score: number;
          initiated_by: string;
          initiated_at: string;
          completed_at: string | null;
          outcome_summary: string | null;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
      tie_break_entries: {
        Row: {
          id: string;
          round_id: string;
          submission_id: string;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
      tie_break_assignments: {
        Row: {
          id: string;
          round_id: string;
          judge_id: string;
          assigned_by: string;
          assigned_at: string;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
      tie_break_scores: {
        Row: {
          id: string;
          round_id: string;
          submission_id: string;
          judge_id: string;
          score: number;
          comment: string;
          submitted_at: string;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
      evaluation_exceptions: {
        Row: {
          id: string;
          event_id: string;
          submission_id: string;
          reason: string;
          approved_by: string;
          approved_at: string;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
      publication_snapshots: {
        Row: {
          id: string;
          event_id: string;
          version_number: number;
          status: "published" | "superseded" | "unpublished_for_correction";
          published_by: string;
          published_at: string;
          correction_reason: string | null;
          unpublished_at: string | null;
          payload: Json;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
      awards: {
        Row: {
          id: string;
          event_id: string;
          submission_id: string;
          label: string;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
      announcements: {
        Row: {
          id: string;
          event_id: string;
          title: string;
          body: string;
          pinned: boolean;
          author_id: string;
          created_at: string;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
      insight_notes: {
        Row: {
          id: string;
          event_id: string;
          submission_id: string;
          author_id: string;
          note: string;
          created_at: string;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
      audit_logs: {
        Row: {
          id: string;
          event_id: string | null;
          actor_user_id: string | null;
          actor_role: string;
          action: string;
          entity_type: string;
          entity_id: string | null;
          reason: string | null;
          old_value: Json | null;
          new_value: Json | null;
          created_at: string;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          event_id: string | null;
          recipient_user_id: string;
          title: string;
          body: string;
          href: string | null;
          read_at: string | null;
          created_at: string;
        };
        Insert: Record<string, unknown>;
        Update: Record<string, unknown>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, { Args: Record<string, unknown>; Returns: unknown }>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
