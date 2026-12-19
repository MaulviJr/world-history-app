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
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      ai_chronicles: {
        Row: {
          content: NonNullable<Json>
          entity_id: string
          generated_at: string
          model: string
          reviewed_by: string | null
        }
        ComputedFields: never
        Insert: {
          content: NonNullable<Json>
          entity_id: string
          generated_at?: string
          model: string
          reviewed_by?: string | null
        }
        Update: {
          content?: NonNullable<Json>
          entity_id?: string
          generated_at?: string
          model?: string
          reviewed_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ai_chronicles_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: true
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ai_chronicles_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: true
            referencedRelation: "entities_full"
            referencedColumns: ["id"]
          },
        ]
      }
      ai_usage: {
        Row: {
          count: number
          day: string
          kind: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          count?: number
          day: string
          kind: string
          user_id: string
        }
        Update: {
          count?: number
          day?: string
          kind?: string
          user_id?: string
        }
        Relationships: []
      }
      battle_participants: {
        Row: {
          battle_id: string
          entity_id: string
          impact: string | null
          leader: string | null
          side: string | null
        }
        ComputedFields: never
        Insert: {
          battle_id: string
          entity_id: string
          impact?: string | null
          leader?: string | null
          side?: string | null
        }
        Update: {
          battle_id?: string
          entity_id?: string
          impact?: string | null
          leader?: string | null
          side?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "battle_participants_battle_id_fkey"
            columns: ["battle_id"]
            isOneToOne: false
            referencedRelation: "battles"
            referencedColumns: ["entity_id"]
          },
          {
            foreignKeyName: "battle_participants_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "battle_participants_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities_full"
            referencedColumns: ["id"]
          },
        ]
      }
      battles: {
        Row: {
          battle_year: number
          belligerents: string | null
          context: string | null
          entity_id: string
          leaders: string | null
          outcome: string | null
          significance: string | null
        }
        ComputedFields: never
        Insert: {
          battle_year: number
          belligerents?: string | null
          context?: string | null
          entity_id: string
          leaders?: string | null
          outcome?: string | null
          significance?: string | null
        }
        Update: {
          battle_year?: number
          belligerents?: string | null
          context?: string | null
          entity_id?: string
          leaders?: string | null
          outcome?: string | null
          significance?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "battles_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: true
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "battles_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: true
            referencedRelation: "entities_full"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_messages: {
        Row: {
          cited_entity_ids: string[]
          content: string
          created_at: string
          feedback: number | null
          grounded: boolean
          id: string
          role: string
          session_id: string
        }
        ComputedFields: never
        Insert: {
          cited_entity_ids?: string[]
          content: string
          created_at?: string
          feedback?: number | null
          grounded?: boolean
          id?: string
          role: string
          session_id: string
        }
        Update: {
          cited_entity_ids?: string[]
          content?: string
          created_at?: string
          feedback?: number | null
          grounded?: boolean
          id?: string
          role?: string
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "chat_messages_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "chat_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      chat_sessions: {
        Row: {
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      entities: {
        Row: {
          created_at: string
          created_by: string | null
          end_year: number | null
          geopolitical_notes: string | null
          id: string
          name: string
          pinnacle_end: number | null
          pinnacle_start: number | null
          significance: string | null
          slug: string
          start_year: number | null
          status: Database["public"]["Enums"]["publish_status"]
          summary: string
          type: Database["public"]["Enums"]["entity_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          end_year?: number | null
          geopolitical_notes?: string | null
          id?: string
          name: string
          pinnacle_end?: number | null
          pinnacle_start?: number | null
          significance?: string | null
          slug: string
          start_year?: number | null
          status?: Database["public"]["Enums"]["publish_status"]
          summary: string
          type: Database["public"]["Enums"]["entity_type"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          end_year?: number | null
          geopolitical_notes?: string | null
          id?: string
          name?: string
          pinnacle_end?: number | null
          pinnacle_start?: number | null
          significance?: string | null
          slug?: string
          start_year?: number | null
          status?: Database["public"]["Enums"]["publish_status"]
          summary?: string
          type?: Database["public"]["Enums"]["entity_type"]
          updated_at?: string
        }
        Relationships: []
      }
      entity_battles: {
        Row: {
          battle_id: string
          entity_id: string
          impact: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          battle_id: string
          entity_id: string
          impact: string
          sort_order: number
        }
        Update: {
          battle_id?: string
          entity_id?: string
          impact?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "entity_battles_battle_id_fkey"
            columns: ["battle_id"]
            isOneToOne: false
            referencedRelation: "battles"
            referencedColumns: ["entity_id"]
          },
          {
            foreignKeyName: "entity_battles_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_battles_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities_full"
            referencedColumns: ["id"]
          },
        ]
      }
      entity_chunks: {
        Row: {
          content: string
          embedding: string | null
          entity_id: string
          fts: unknown
          id: number
          kind: string
        }
        ComputedFields: never
        Insert: {
          content: string
          embedding?: string | null
          entity_id: string
          fts?: never
          id?: number
          kind: string
        }
        Update: {
          content?: string
          embedding?: string | null
          entity_id?: string
          fts?: never
          id?: number
          kind?: string
        }
        Relationships: [
          {
            foreignKeyName: "entity_chunks_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_chunks_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities_full"
            referencedColumns: ["id"]
          },
        ]
      }
      entity_regions: {
        Row: {
          entity_id: string
          is_primary: boolean
          region_id: number
          sub_area: string | null
        }
        ComputedFields: never
        Insert: {
          entity_id: string
          is_primary?: boolean
          region_id: number
          sub_area?: string | null
        }
        Update: {
          entity_id?: string
          is_primary?: boolean
          region_id?: number
          sub_area?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "entity_regions_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_regions_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities_full"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_regions_region_id_fkey"
            columns: ["region_id"]
            isOneToOne: false
            referencedRelation: "regions"
            referencedColumns: ["id"]
          },
        ]
      }
      entity_relations: {
        Row: {
          from_id: string | null
          from_label: string | null
          id: string
          note: string | null
          to_id: string | null
          to_label: string | null
          type: Database["public"]["Enums"]["relation_type"]
        }
        ComputedFields: never
        Insert: {
          from_id?: string | null
          from_label?: string | null
          id?: string
          note?: string | null
          to_id?: string | null
          to_label?: string | null
          type: Database["public"]["Enums"]["relation_type"]
        }
        Update: {
          from_id?: string | null
          from_label?: string | null
          id?: string
          note?: string | null
          to_id?: string | null
          to_label?: string | null
          type?: Database["public"]["Enums"]["relation_type"]
        }
        Relationships: [
          {
            foreignKeyName: "entity_relations_from_id_fkey"
            columns: ["from_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_relations_from_id_fkey"
            columns: ["from_id"]
            isOneToOne: false
            referencedRelation: "entities_full"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_relations_to_id_fkey"
            columns: ["to_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_relations_to_id_fkey"
            columns: ["to_id"]
            isOneToOne: false
            referencedRelation: "entities_full"
            referencedColumns: ["id"]
          },
        ]
      }
      entity_sources: {
        Row: {
          entity_id: string
          note: string | null
          source_id: string
        }
        ComputedFields: never
        Insert: {
          entity_id: string
          note?: string | null
          source_id: string
        }
        Update: {
          entity_id?: string
          note?: string | null
          source_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "entity_sources_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_sources_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities_full"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "entity_sources_source_id_fkey"
            columns: ["source_id"]
            isOneToOne: false
            referencedRelation: "sources"
            referencedColumns: ["id"]
          },
        ]
      }
      eras: {
        Row: {
          id: number
          label: string
          sort_order: number
          year: number
        }
        ComputedFields: never
        Insert: {
          id?: number
          label: string
          sort_order: number
          year: number
        }
        Update: {
          id?: number
          label?: string
          sort_order?: number
          year?: number
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      regions: {
        Row: {
          description: string
          id: number
          slug: string
          sort_order: number
          title: string
        }
        ComputedFields: never
        Insert: {
          description: string
          id?: number
          slug: string
          sort_order: number
          title: string
        }
        Update: {
          description?: string
          id?: number
          slug?: string
          sort_order?: number
          title?: string
        }
        Relationships: []
      }
      reigns: {
        Row: {
          end_year: number
          entity_id: string
          id: string
          name: string
          phase: string
          sort_order: number
          start_year: number
        }
        ComputedFields: never
        Insert: {
          end_year: number
          entity_id: string
          id?: string
          name: string
          phase: string
          sort_order: number
          start_year: number
        }
        Update: {
          end_year?: number
          entity_id?: string
          id?: string
          name?: string
          phase?: string
          sort_order?: number
          start_year?: number
        }
        Relationships: [
          {
            foreignKeyName: "reigns_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reigns_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities_full"
            referencedColumns: ["id"]
          },
        ]
      }
      revisions: {
        Row: {
          changed_at: string
          changed_by: string | null
          entity_id: string
          id: string
          note: string | null
          snapshot: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          entity_id: string
          id?: string
          note?: string | null
          snapshot: NonNullable<Json>
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          entity_id?: string
          id?: string
          note?: string | null
          snapshot?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "revisions_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revisions_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities_full"
            referencedColumns: ["id"]
          },
        ]
      }
      sources: {
        Row: {
          author: string | null
          citation: string | null
          id: string
          source_type: string | null
          title: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          author?: string | null
          citation?: string | null
          id?: string
          source_type?: string | null
          title: string
          url?: string | null
        }
        Update: {
          author?: string | null
          citation?: string | null
          id?: string
          source_type?: string | null
          title?: string
          url?: string | null
        }
        Relationships: []
      }
      suggestions: {
        Row: {
          created_at: string
          entity_id: string | null
          id: string
          proposed_data: NonNullable<Json>
          review_note: string | null
          reviewed_by: string | null
          status: string
          submitted_by: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          entity_id?: string | null
          id?: string
          proposed_data: NonNullable<Json>
          review_note?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_by?: string | null
        }
        Update: {
          created_at?: string
          entity_id?: string | null
          id?: string
          proposed_data?: NonNullable<Json>
          review_note?: string | null
          reviewed_by?: string | null
          status?: string
          submitted_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "suggestions_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "suggestions_entity_id_fkey"
            columns: ["entity_id"]
            isOneToOne: false
            referencedRelation: "entities_full"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      entities_full: {
        Row: {
          battle: Json | null
          battle_participants: Json | null
          created_at: string | null
          end_year: number | null
          geopolitical_notes: string | null
          id: string | null
          key_battles: Json | null
          name: string | null
          outgoing_relations: Json | null
          pinnacle_end: number | null
          pinnacle_start: number | null
          preceded_by: Json | null
          regions: Json | null
          reigns: Json | null
          significance: string | null
          slug: string | null
          start_year: number | null
          status: Database["public"]["Enums"]["publish_status"] | null
          summary: string | null
          type: Database["public"]["Enums"]["entity_type"] | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      entity_phase: {
        Args: { p_entity_id: string; p_year: number }
        Returns: string
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_editor: { Args: Record<PropertyKey, never>; Returns: boolean }
      list_active_powers: {
        Args: { region_slug?: string; year: number }
        Returns: {
          end_year: number
          entity_id: string
          name: string
          phase: string
          slug: string
          start_year: number
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "editor" | "contributor"
      entity_type:
        | "power"
        | "ruler"
        | "prophet"
        | "sufi"
        | "jurist"
        | "hadith"
        | "battle"
      publish_status: "draft" | "in_review" | "published" | "archived"
      relation_type:
        | "succeeded_by"
        | "vassal_of"
        | "conquered_by"
        | "allied_with"
        | "rival_of"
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      app_role: ["admin", "editor", "contributor"],
      entity_type: [
        "power",
        "ruler",
        "prophet",
        "sufi",
        "jurist",
        "hadith",
        "battle",
      ],
      publish_status: ["draft", "in_review", "published", "archived"],
      relation_type: [
        "succeeded_by",
        "vassal_of",
        "conquered_by",
        "allied_with",
        "rival_of",
      ],
    },
  },
} as const
