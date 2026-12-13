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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      client_inquiries: {
        Row: {
          brief: string
          budget: string
          company: string
          consent: boolean
          created_at: string
          email: string
          id: string
          name: string
          role: string
          timeline: string
        }
        ComputedFields: never
        Insert: {
          brief: string
          budget: string
          company?: string
          consent: boolean
          created_at?: string
          email: string
          id: string
          name: string
          role: string
          timeline: string
        }
        Update: {
          brief?: string
          budget?: string
          company?: string
          consent?: boolean
          created_at?: string
          email?: string
          id?: string
          name?: string
          role?: string
          timeline?: string
        }
        Relationships: []
      }
      editorial_audit: {
        Row: {
          commit_count: number
          created_at: string
          decision: string
          delivery_id: string
          ghost_attempts: number
          ghost_draft_created: boolean
          ghost_last_error: string | null
          ghost_status: string
          id: string
          internal_hits: number
          reader_mentions: number
          reasons: string[]
          repo: string
          unverified_hits: number
        }
        ComputedFields: never
        Insert: {
          commit_count?: number
          created_at?: string
          decision: string
          delivery_id: string
          ghost_attempts?: number
          ghost_draft_created?: boolean
          ghost_last_error?: string | null
          ghost_status?: string
          id?: string
          internal_hits?: number
          reader_mentions?: number
          reasons?: string[]
          repo: string
          unverified_hits?: number
        }
        Update: {
          commit_count?: number
          created_at?: string
          decision?: string
          delivery_id?: string
          ghost_attempts?: number
          ghost_draft_created?: boolean
          ghost_last_error?: string | null
          ghost_status?: string
          id?: string
          internal_hits?: number
          reader_mentions?: number
          reasons?: string[]
          repo?: string
          unverified_hits?: number
        }
        Relationships: []
      }
      editorial_settings: {
        Row: {
          id: boolean
          max_internal_hits: number
          max_unverified_hits: number
          min_reader_mentions: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          max_internal_hits?: number
          max_unverified_hits?: number
          min_reader_mentions?: number
          updated_at?: string
        }
        Update: {
          id?: boolean
          max_internal_hits?: number
          max_unverified_hits?: number
          min_reader_mentions?: number
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      webhook_deliveries: {
        Row: {
          attempts: number
          commit_count: number
          delivery_id: string
          duplicate_count: number
          event: string
          last_error: string | null
          processed_at: string | null
          received_at: string
          repo: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          commit_count?: number
          delivery_id: string
          duplicate_count?: number
          event: string
          last_error?: string | null
          processed_at?: string | null
          received_at?: string
          repo?: string | null
          status?: string
        }
        Update: {
          attempts?: number
          commit_count?: number
          delivery_id?: string
          duplicate_count?: number
          event?: string
          last_error?: string | null
          processed_at?: string | null
          received_at?: string
          repo?: string | null
          status?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      record_duplicate_delivery: {
        Args: { p_delivery_id: string }
        Returns: undefined
      }
    }
    Enums: {
      [_ in never]: never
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
    Enums: {},
  },
} as const
