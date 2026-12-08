export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      ai_requests: {
        Row: {
          created_at: string
          id: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          user_id: string
        }
        Update: {
          created_at?: string
          id?: never
          user_id?: string
        }
        Relationships: []
      }
      badges: {
        Row: {
          badge_type: string
          earned_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          badge_type: string
          earned_at?: string
          id?: string
          user_id: string
        }
        Update: {
          badge_type?: string
          earned_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      campaigns: {
        Row: {
          chapter_id: string
          council_approved_at: string | null
          council_approved_by: string | null
          cover_image_url: string | null
          created_at: string
          created_by: string
          deadline: string | null
          description: string | null
          id: string
          ministry_id: string | null
          ministry_type: Database["public"]["Enums"]["ministry_type"]
          pm_approved_at: string | null
          pm_approved_by: string | null
          purpose_doc_name: string | null
          purpose_doc_url: string | null
          raised_amount: number
          rejection_reason: string | null
          status: Database["public"]["Enums"]["campaign_status"]
          summary: string
          target_amount: number
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          chapter_id: string
          council_approved_at?: string | null
          council_approved_by?: string | null
          cover_image_url?: string | null
          created_at?: string
          created_by: string
          deadline?: string | null
          description?: string | null
          id?: string
          ministry_id?: string | null
          ministry_type: Database["public"]["Enums"]["ministry_type"]
          pm_approved_at?: string | null
          pm_approved_by?: string | null
          purpose_doc_name?: string | null
          purpose_doc_url?: string | null
          raised_amount?: number
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["campaign_status"]
          summary: string
          target_amount: number
          title: string
          updated_at?: string
        }
        Update: {
          chapter_id?: string
          council_approved_at?: string | null
          council_approved_by?: string | null
          cover_image_url?: string | null
          created_at?: string
          created_by?: string
          deadline?: string | null
          description?: string | null
          id?: string
          ministry_id?: string | null
          ministry_type?: Database["public"]["Enums"]["ministry_type"]
          pm_approved_at?: string | null
          pm_approved_by?: string | null
          purpose_doc_name?: string | null
          purpose_doc_url?: string | null
          raised_amount?: number
          rejection_reason?: string | null
          status?: Database["public"]["Enums"]["campaign_status"]
          summary?: string
          target_amount?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "campaigns_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "chapters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "campaigns_ministry_id_fkey"
            columns: ["ministry_id"]
            isOneToOne: false
            referencedRelation: "ministries"
            referencedColumns: ["id"]
          },
        ]
      }
      chapters: {
        Row: {
          accent_color: string
          area_name: string
          boundary_geojson: Json | null
          civic_score: number
          created_at: string
          id: string
          name: string
          pm_user_id: string | null
        }
        ComputedFields: never
        Insert: {
          accent_color?: string
          area_name: string
          boundary_geojson?: Json | null
          civic_score?: number
          created_at?: string
          id?: string
          name: string
          pm_user_id?: string | null
        }
        Update: {
          accent_color?: string
          area_name?: string
          boundary_geojson?: Json | null
          civic_score?: number
          created_at?: string
          id?: string
          name?: string
          pm_user_id?: string | null
        }
        Relationships: []
      }
      issue_clusters: {
        Row: {
          authority_tag: string | null
          center_lat: number | null
          center_lng: number | null
          chapter_id: string
          created_at: string
          id: string
          issues_count: number
          ministry_type: Database["public"]["Enums"]["ministry_type"]
          priority: Database["public"]["Enums"]["issue_priority"]
          summary: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          authority_tag?: string | null
          center_lat?: number | null
          center_lng?: number | null
          chapter_id: string
          created_at?: string
          id?: string
          issues_count?: number
          ministry_type: Database["public"]["Enums"]["ministry_type"]
          priority?: Database["public"]["Enums"]["issue_priority"]
          summary?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          authority_tag?: string | null
          center_lat?: number | null
          center_lng?: number | null
          chapter_id?: string
          created_at?: string
          id?: string
          issues_count?: number
          ministry_type?: Database["public"]["Enums"]["ministry_type"]
          priority?: Database["public"]["Enums"]["issue_priority"]
          summary?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "issue_clusters_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "chapters"
            referencedColumns: ["id"]
          },
        ]
      }
      issues: {
        Row: {
          ai_rewritten: boolean
          authority_tag: string | null
          chapter_id: string
          cluster_id: string | null
          created_at: string
          description: string | null
          id: string
          lat: number | null
          lng: number | null
          location_text: string | null
          ministry_id: string | null
          ministry_type: Database["public"]["Enums"]["ministry_type"]
          original_description: string | null
          original_title: string | null
          photo_url: string | null
          priority: Database["public"]["Enums"]["issue_priority"]
          raised_by: string
          resolution_photo_url: string | null
          resolved_at: string | null
          status: Database["public"]["Enums"]["issue_status"]
          title: string
          updated_at: string
          upvotes_count: number
          xp_awarded: number
        }
        ComputedFields: never
        Insert: {
          ai_rewritten?: boolean
          authority_tag?: string | null
          chapter_id: string
          cluster_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          location_text?: string | null
          ministry_id?: string | null
          ministry_type: Database["public"]["Enums"]["ministry_type"]
          original_description?: string | null
          original_title?: string | null
          photo_url?: string | null
          priority?: Database["public"]["Enums"]["issue_priority"]
          raised_by: string
          resolution_photo_url?: string | null
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["issue_status"]
          title: string
          updated_at?: string
          upvotes_count?: number
          xp_awarded?: number
        }
        Update: {
          ai_rewritten?: boolean
          authority_tag?: string | null
          chapter_id?: string
          cluster_id?: string | null
          created_at?: string
          description?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          location_text?: string | null
          ministry_id?: string | null
          ministry_type?: Database["public"]["Enums"]["ministry_type"]
          original_description?: string | null
          original_title?: string | null
          photo_url?: string | null
          priority?: Database["public"]["Enums"]["issue_priority"]
          raised_by?: string
          resolution_photo_url?: string | null
          resolved_at?: string | null
          status?: Database["public"]["Enums"]["issue_status"]
          title?: string
          updated_at?: string
          upvotes_count?: number
          xp_awarded?: number
        }
        Relationships: [
          {
            foreignKeyName: "issues_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "chapters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "issues_cluster_fk"
            columns: ["cluster_id"]
            isOneToOne: false
            referencedRelation: "issue_clusters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "issues_ministry_id_fkey"
            columns: ["ministry_id"]
            isOneToOne: false
            referencedRelation: "ministries"
            referencedColumns: ["id"]
          },
        ]
      }
      ministries: {
        Row: {
          chapter_id: string
          created_at: string
          head_user_id: string | null
          id: string
          open_issues_count: number
          type: Database["public"]["Enums"]["ministry_type"]
        }
        ComputedFields: never
        Insert: {
          chapter_id: string
          created_at?: string
          head_user_id?: string | null
          id?: string
          open_issues_count?: number
          type: Database["public"]["Enums"]["ministry_type"]
        }
        Update: {
          chapter_id?: string
          created_at?: string
          head_user_id?: string | null
          id?: string
          open_issues_count?: number
          type?: Database["public"]["Enums"]["ministry_type"]
        }
        Relationships: [
          {
            foreignKeyName: "ministries_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "chapters"
            referencedColumns: ["id"]
          },
        ]
      }
      ministry_assignments: {
        Row: {
          active: boolean
          assigned_by: string | null
          chapter_id: string
          created_at: string
          id: string
          ministry_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          assigned_by?: string | null
          chapter_id: string
          created_at?: string
          id?: string
          ministry_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          active?: boolean
          assigned_by?: string | null
          chapter_id?: string
          created_at?: string
          id?: string
          ministry_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ministry_assignments_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "chapters"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ministry_assignments_ministry_id_fkey"
            columns: ["ministry_id"]
            isOneToOne: false
            referencedRelation: "ministries"
            referencedColumns: ["id"]
          },
        ]
      }
      post_likes: {
        Row: {
          created_at: string
          post_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_likes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "timeline_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          aadhaar_verified: boolean
          avatar_url: string | null
          chapter_id: string | null
          created_at: string
          id: string
          institution_name: string | null
          internship_hours: number
          name: string
          phone: string | null
          tier: Database["public"]["Enums"]["user_tier"]
          updated_at: string
          xp_points: number
        }
        ComputedFields: never
        Insert: {
          aadhaar_verified?: boolean
          avatar_url?: string | null
          chapter_id?: string | null
          created_at?: string
          id: string
          institution_name?: string | null
          internship_hours?: number
          name?: string
          phone?: string | null
          tier?: Database["public"]["Enums"]["user_tier"]
          updated_at?: string
          xp_points?: number
        }
        Update: {
          aadhaar_verified?: boolean
          avatar_url?: string | null
          chapter_id?: string | null
          created_at?: string
          id?: string
          institution_name?: string | null
          internship_hours?: number
          name?: string
          phone?: string | null
          tier?: Database["public"]["Enums"]["user_tier"]
          updated_at?: string
          xp_points?: number
        }
        Relationships: [
          {
            foreignKeyName: "profiles_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "chapters"
            referencedColumns: ["id"]
          },
        ]
      }
      timeline_posts: {
        Row: {
          author_id: string | null
          chapter_id: string
          content: string
          created_at: string
          id: string
          likes_count: number
          media_url: string | null
          ministry_type: Database["public"]["Enums"]["ministry_type"] | null
          post_type: Database["public"]["Enums"]["post_type"]
          ref_id: string | null
        }
        ComputedFields: never
        Insert: {
          author_id?: string | null
          chapter_id: string
          content: string
          created_at?: string
          id?: string
          likes_count?: number
          media_url?: string | null
          ministry_type?: Database["public"]["Enums"]["ministry_type"] | null
          post_type: Database["public"]["Enums"]["post_type"]
          ref_id?: string | null
        }
        Update: {
          author_id?: string | null
          chapter_id?: string
          content?: string
          created_at?: string
          id?: string
          likes_count?: number
          media_url?: string | null
          ministry_type?: Database["public"]["Enums"]["ministry_type"] | null
          post_type?: Database["public"]["Enums"]["post_type"]
          ref_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "timeline_posts_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "chapters"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          chapter_id: string | null
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          chapter_id?: string | null
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          chapter_id?: string | null
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_chapter_id_fkey"
            columns: ["chapter_id"]
            isOneToOne: false
            referencedRelation: "chapters"
            referencedColumns: ["id"]
          },
        ]
      }
      xp_transactions: {
        Row: {
          action: string
          created_at: string
          id: string
          points: number
          ref_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: string
          points: number
          ref_id?: string | null
          user_id: string
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          points?: number
          ref_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      award_xp: {
        Args: {
          _action: string
          _points: number
          _ref_id?: string
          _user_id: string
        }
        Returns: undefined
      }
      consume_ai_quota: {
        Args: { _limit: number; _user: string }
        Returns: boolean
      }
      get_issue_coordinates: {
        Args: { _issue: string }
        Returns: {
          lat: number
          lng: number
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_ministry_head_of: { Args: { _chapter: string }; Returns: boolean }
      is_pm_of: { Args: { _chapter: string }; Returns: boolean }
      my_chapter_id: { Args: Record<PropertyKey, never>; Returns: string }
      pending_campaign_stages: {
        Args: Record<PropertyKey, never>
        Returns: {
          id: string
          pm_stage_done: boolean
        }[]
      }
      refund_ai_quota: { Args: { _user: string }; Returns: undefined }
      review_campaign: {
        Args: { _approve: boolean; _campaign: string; _reason?: string }
        Returns: Database["public"]["Enums"]["campaign_status"]
      }
      set_user_role: {
        Args: {
          _grant?: boolean
          _role: Database["public"]["Enums"]["app_role"]
          _user: string
        }
        Returns: undefined
      }
      simulate_aadhaar_verification: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      tier_for_xp: {
        Args: { _xp: number }
        Returns: Database["public"]["Enums"]["user_tier"]
      }
    }
    Enums: {
      app_role:
        | "super_admin"
        | "city_council"
        | "local_pm"
        | "ministry_head"
        | "citizen"
        | "volunteer"
        | "student_reporter"
      campaign_status:
        | "draft"
        | "pending_review"
        | "approved"
        | "rejected"
        | "active"
        | "completed"
        | "cancelled"
      issue_priority: "high" | "medium" | "low"
      issue_status:
        | "open"
        | "assigned"
        | "in_progress"
        | "escalated"
        | "resolved"
      ministry_type:
        | "education"
        | "water"
        | "electricity"
        | "health"
        | "security"
        | "governance"
        | "environment"
        | "infrastructure"
      post_type:
        | "issue_update"
        | "fund_milestone"
        | "badge_earned"
        | "student_report"
        | "ministry_update"
        | "announcement"
      user_tier: "saathi" | "prahari" | "sevak" | "nagrik_ratna" | "jan_neta"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: [
        "super_admin",
        "city_council",
        "local_pm",
        "ministry_head",
        "citizen",
        "volunteer",
        "student_reporter",
      ],
      campaign_status: [
        "draft",
        "pending_review",
        "approved",
        "rejected",
        "active",
        "completed",
        "cancelled",
      ],
      issue_priority: ["high", "medium", "low"],
      issue_status: [
        "open",
        "assigned",
        "in_progress",
        "escalated",
        "resolved",
      ],
      ministry_type: [
        "education",
        "water",
        "electricity",
        "health",
        "security",
        "governance",
        "environment",
        "infrastructure",
      ],
      post_type: [
        "issue_update",
        "fund_milestone",
        "badge_earned",
        "student_report",
        "ministry_update",
        "announcement",
      ],
      user_tier: ["saathi", "prahari", "sevak", "nagrik_ratna", "jan_neta"],
    },
  },
} as const
