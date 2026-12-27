// Manually maintained Supabase PostgreSQL type definitions aligned with supabase/migrations/001-016
// and @supabase/postgrest-js v2.121+ GenericSchema contract.
// Regenerate from a live/local Supabase database with:
//   npx supabase gen types typescript --local > src/lib/supabase/database.types.ts

export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Views: Record<string, never>;
    Tables: {
      profiles: {
        Row: {
          id: string;
          user_id: string;
          username: string;
          full_name: string;
          display_name: string;
          avatar_path: string | null;
          bio: string;
          designation: string;
          website_url: string;
          github_url: string;
          linkedin_url: string;
          country: string;
          timezone: string;
          preferred_language: string;
          onboarding_completed: boolean;
          last_seen_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["profiles"]["Row"]> & {
          id: string;
          user_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["profiles"]["Row"]>;
        Relationships: [];
      };
      user_preferences: {
        Row: {
          id: string;
          user_id: string;
          theme: string;
          language: string;
          editor_preferences: Json;
          notification_preferences: Json;
          motion_preferences: Json;
          default_platform: string;
          default_device: string;
          last_workspace_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["user_preferences"]["Row"]> & { user_id: string };
        Update: Partial<Database["public"]["Tables"]["user_preferences"]["Row"]>;
        Relationships: [];
      };
      workspaces: {
        Row: {
          id: string;
          name: string;
          slug: string;
          description: string;
          logo_path: string | null;
          workspace_type: "personal" | "team";
          created_by: string;
          settings: Json;
          status: "active" | "deleted";
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        };
        Insert: Partial<Database["public"]["Tables"]["workspaces"]["Row"]> & {
          name: string;
          slug: string;
          created_by: string;
        };
        Update: Partial<Database["public"]["Tables"]["workspaces"]["Row"]>;
        Relationships: [];
      };
      workspace_members: {
        Row: {
          id: string;
          workspace_id: string;
          user_id: string;
          role: "owner" | "admin" | "editor" | "viewer";
          status: "active" | "suspended";
          invited_by: string | null;
          joined_at: string;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["workspace_members"]["Row"]> & {
          workspace_id: string;
          user_id: string;
          role: "owner" | "admin" | "editor" | "viewer";
        };
        Update: Partial<Database["public"]["Tables"]["workspace_members"]["Row"]>;
        Relationships: [
          {
            foreignKeyName: "workspace_members_workspace_id_fkey";
            columns: ["workspace_id"];
            isOneToOne: false;
            referencedRelation: "workspaces";
            referencedColumns: ["id"];
          },
        ];
      };
      workspace_invitations: {
        Row: {
          id: string;
          workspace_id: string;
          invited_email: string;
          role: "admin" | "editor" | "viewer";
          token_hash: string;
          invited_by: string;
          status: "pending" | "accepted" | "expired" | "revoked";
          expires_at: string;
          accepted_by: string | null;
          accepted_at: string | null;
          revoked_at: string | null;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["workspace_invitations"]["Row"]> & {
          workspace_id: string;
          invited_email: string;
          role: "admin" | "editor" | "viewer";
          token_hash: string;
          invited_by: string;
          expires_at: string;
        };
        Update: Partial<Database["public"]["Tables"]["workspace_invitations"]["Row"]>;
        Relationships: [];
      };
      project_folders: {
        Row: {
          id: string;
          workspace_id: string;
          parent_id: string | null;
          name: string;
          created_by: string;
          position: number;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        };
        Insert: Partial<Database["public"]["Tables"]["project_folders"]["Row"]> & {
          workspace_id: string;
          name: string;
          created_by: string;
        };
        Update: Partial<Database["public"]["Tables"]["project_folders"]["Row"]>;
        Relationships: [];
      };
      projects: {
        Row: {
          id: string;
          workspace_id: string;
          folder_id: string | null;
          name: string;
          slug: string;
          description: string;
          created_by: string;
          updated_by: string;
          thumbnail_path: string | null;
          project_type: string;
          supported_platforms: string[];
          status: "active" | "archived" | "trashed";
          settings: Json;
          created_at: string;
          updated_at: string;
          archived_at: string | null;
          deleted_at: string | null;
        };
        Insert: Partial<Database["public"]["Tables"]["projects"]["Row"]> & {
          workspace_id: string;
          name: string;
          slug: string;
          created_by: string;
          updated_by: string;
        };
        Update: Partial<Database["public"]["Tables"]["projects"]["Row"]>;
        Relationships: [];
      };
      project_documents: {
        Row: {
          project_id: string;
          document: Json;
          schema_version: number;
          revision: number;
          updated_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["project_documents"]["Row"]> & {
          project_id: string;
          document: Json;
        };
        Update: Partial<Database["public"]["Tables"]["project_documents"]["Row"]>;
        Relationships: [];
      };
      project_versions: {
        Row: {
          id: string;
          project_id: string;
          revision: number;
          schema_version: number;
          title: string;
          description: string;
          snapshot: Json;
          version_type: "manual" | "automatic" | "pre_restore" | "pre_import" | "milestone";
          created_by: string;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["project_versions"]["Row"]> & {
          project_id: string;
          revision: number;
          schema_version: number;
          title: string;
          snapshot: Json;
          created_by: string;
        };
        Update: Partial<Database["public"]["Tables"]["project_versions"]["Row"]>;
        Relationships: [];
      };
      project_assets: {
        Row: {
          id: string;
          project_id: string;
          uploaded_by: string;
          original_filename: string;
          storage_bucket: string;
          storage_path: string;
          mime_type: string;
          size_bytes: number;
          width: number;
          height: number;
          asset_type: string;
          status: "pending" | "ready" | "failed" | "deleted";
          metadata: Json;
          created_at: string;
          updated_at: string;
          deleted_at: string | null;
        };
        Insert: Partial<Database["public"]["Tables"]["project_assets"]["Row"]> & {
          project_id: string;
          uploaded_by: string;
          original_filename: string;
          storage_bucket: string;
          storage_path: string;
          mime_type: string;
        };
        Update: Partial<Database["public"]["Tables"]["project_assets"]["Row"]>;
        Relationships: [];
      };
      project_favorites: {
        Row: {
          user_id: string;
          project_id: string;
          created_at: string;
        };
        Insert: { user_id: string; project_id: string; created_at?: string };
        Update: Partial<{ user_id: string; project_id: string }>;
        Relationships: [];
      };
      recent_projects: {
        Row: {
          user_id: string;
          project_id: string;
          last_opened_at: string;
        };
        Insert: { user_id: string; project_id: string; last_opened_at?: string };
        Update: Partial<{ last_opened_at: string }>;
        Relationships: [];
      };
      project_templates: {
        Row: {
          id: string;
          workspace_id: string | null;
          name: string;
          description: string;
          category: string;
          thumbnail_path: string | null;
          document: Json;
          schema_version: number;
          visibility: "global" | "workspace" | "personal";
          created_by: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["project_templates"]["Row"]> & {
          name: string;
          document: Json;
        };
        Update: Partial<Database["public"]["Tables"]["project_templates"]["Row"]>;
        Relationships: [];
      };
      notifications: {
        Row: {
          id: string;
          user_id: string;
          workspace_id: string | null;
          type: string;
          title: string;
          message: string;
          metadata: Json;
          read_at: string | null;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["notifications"]["Row"]> & {
          user_id: string;
          type: string;
          title: string;
        };
        Update: Partial<Database["public"]["Tables"]["notifications"]["Row"]>;
        Relationships: [];
      };
      activity_logs: {
        Row: {
          id: string;
          workspace_id: string;
          project_id: string | null;
          actor_user_id: string | null;
          action: string;
          entity_type: string;
          entity_id: string | null;
          metadata: Json;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["activity_logs"]["Row"]> & {
          workspace_id: string;
          action: string;
          entity_type: string;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
      workspace_usage: {
        Row: {
          workspace_id: string;
          project_count: number;
          storage_bytes: number;
          active_member_count: number;
          updated_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["workspace_usage"]["Row"]> & {
          workspace_id: string;
        };
        Update: Partial<Database["public"]["Tables"]["workspace_usage"]["Row"]>;
        Relationships: [];
      };
      project_save_operations: {
        Row: {
          operation_id: string;
          project_id: string;
          actor_user_id: string;
          expected_revision: number;
          resulting_revision: number;
          request_digest: string;
          created_at: string;
        };
        Insert: Partial<Database["public"]["Tables"]["project_save_operations"]["Row"]> & {
          operation_id: string;
          project_id: string;
          actor_user_id: string;
          expected_revision: number;
          resulting_revision: number;
          request_digest: string;
        };
        Update: Record<string, never>;
        Relationships: [];
      };
    };
    Functions: {
      ensure_profile: {
        Args: Record<string, never>;
        Returns: Database["public"]["Tables"]["profiles"]["Row"];
      };
      create_workspace_with_owner: {
        Args: {
          p_name: string;
          p_workspace_type?: "personal" | "team";
          p_description?: string;
        };
        Returns: Database["public"]["Tables"]["workspaces"]["Row"];
      };
      create_project_atomically: {
        Args: {
          p_workspace_id: string;
          p_name: string;
          p_description: string;
          p_supported_platforms: string[];
          p_document: Json;
          p_schema_version?: number;
          p_settings?: Json;
        };
        Returns: { project_id: string; revision: number }[];
      };
      save_project_document: {
        Args: {
          p_project_id: string;
          p_expected_revision: number;
          p_operation_id: string;
          p_document: Json;
          p_schema_version: number;
          p_request_digest?: string;
        };
        Returns: {
          status: string;
          code: string;
          revision: number | null;
          already_applied: boolean;
          updated_at: string | null;
        }[];
      };
      restore_project_version: {
        Args: {
          p_project_id: string;
          p_version_id: string;
          p_expected_revision: number;
        };
        Returns: {
          status: string;
          code: string;
          new_revision: number | null;
        }[];
      };
      accept_workspace_invitation: {
        Args: {
          p_token_hash: string;
        };
        Returns: {
          status: string;
          code: string;
          workspace_id: string | null;
        }[];
      };
      transfer_workspace_ownership: {
        Args: {
          p_workspace_id: string;
          p_new_owner_user_id: string;
        };
        Returns: { status: string; code: string }[];
      };
    };
  };
}
