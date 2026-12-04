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
      accounts: {
        Row: {
          archived_at: string | null
          created_at: string
          id: string
          is_default: boolean
          kind: string
          ledger_id: string
          name: string
          opening_balance: number
          opening_date: string
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: string
          is_default?: boolean
          kind: string
          ledger_id: string
          name: string
          opening_balance?: number
          opening_date?: string
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          id?: string
          is_default?: boolean
          kind?: string
          ledger_id?: string
          name?: string
          opening_balance?: number
          opening_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "accounts_ledger_id_fkey"
            columns: ["ledger_id"]
            isOneToOne: false
            referencedRelation: "ledgers"
            referencedColumns: ["id"]
          },
        ]
      }
      budgets: {
        Row: {
          amount: number
          category_id: string
          created_at: string
          id: string
          ledger_id: string
          valid_from: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          category_id: string
          created_at?: string
          id?: string
          ledger_id: string
          valid_from: string
        }
        Update: {
          amount?: number
          category_id?: string
          created_at?: string
          id?: string
          ledger_id?: string
          valid_from?: string
        }
        Relationships: [
          {
            foreignKeyName: "budgets_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "budgets_ledger_id_fkey"
            columns: ["ledger_id"]
            isOneToOne: false
            referencedRelation: "ledgers"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          archived_at: string | null
          created_at: string
          icon: string | null
          id: string
          kind: string
          ledger_id: string
          name: string
          parent_id: string | null
          position: number
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          icon?: string | null
          id?: string
          kind: string
          ledger_id: string
          name: string
          parent_id?: string | null
          position?: number
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          icon?: string | null
          id?: string
          kind?: string
          ledger_id?: string
          name?: string
          parent_id?: string | null
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "categories_ledger_id_fkey"
            columns: ["ledger_id"]
            isOneToOne: false
            referencedRelation: "ledgers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
        ]
      }
      goals: {
        Row: {
          achieved_at: string | null
          archived_at: string | null
          created_at: string
          deadline: string | null
          icon: string | null
          id: string
          kind: string
          ledger_id: string
          monthly_plan: number | null
          name: string
          position: number
          target_amount: number | null
        }
        ComputedFields: never
        Insert: {
          achieved_at?: string | null
          archived_at?: string | null
          created_at?: string
          deadline?: string | null
          icon?: string | null
          id?: string
          kind?: string
          ledger_id: string
          monthly_plan?: number | null
          name: string
          position?: number
          target_amount?: number | null
        }
        Update: {
          achieved_at?: string | null
          archived_at?: string | null
          created_at?: string
          deadline?: string | null
          icon?: string | null
          id?: string
          kind?: string
          ledger_id?: string
          monthly_plan?: number | null
          name?: string
          position?: number
          target_amount?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "goals_ledger_id_fkey"
            columns: ["ledger_id"]
            isOneToOne: false
            referencedRelation: "ledgers"
            referencedColumns: ["id"]
          },
        ]
      }
      house_costs: {
        Row: {
          amount: number
          calc: string
          goal_id: string
          id: string
          label: string
          ledger_id: string
          position: number
          rate_pct: number | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          calc?: string
          goal_id: string
          id?: string
          label: string
          ledger_id: string
          position?: number
          rate_pct?: number | null
        }
        Update: {
          amount?: number
          calc?: string
          goal_id?: string
          id?: string
          label?: string
          ledger_id?: string
          position?: number
          rate_pct?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "house_costs_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "house_costs_ledger_id_fkey"
            columns: ["ledger_id"]
            isOneToOne: false
            referencedRelation: "ledgers"
            referencedColumns: ["id"]
          },
        ]
      }
      house_details: {
        Row: {
          down_payment_pct: number
          goal_id: string
          ledger_id: string
          loan_rate: number
          loan_years: number
          purchase_price: number
        }
        ComputedFields: never
        Insert: {
          down_payment_pct?: number
          goal_id: string
          ledger_id: string
          loan_rate?: number
          loan_years?: number
          purchase_price: number
        }
        Update: {
          down_payment_pct?: number
          goal_id?: string
          ledger_id?: string
          loan_rate?: number
          loan_years?: number
          purchase_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "house_details_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: true
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "house_details_ledger_id_fkey"
            columns: ["ledger_id"]
            isOneToOne: false
            referencedRelation: "ledgers"
            referencedColumns: ["id"]
          },
        ]
      }
      invites: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          expires_at: string
          note: string | null
          used_at: string | null
          used_by: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          note?: string | null
          used_at?: string | null
          used_by?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          expires_at?: string
          note?: string | null
          used_at?: string | null
          used_by?: string | null
        }
        Relationships: []
      }
      ledger_members: {
        Row: {
          created_at: string
          ledger_id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ledger_id: string
          role?: string
          user_id: string
        }
        Update: {
          created_at?: string
          ledger_id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ledger_members_ledger_id_fkey"
            columns: ["ledger_id"]
            isOneToOne: false
            referencedRelation: "ledgers"
            referencedColumns: ["id"]
          },
        ]
      }
      ledgers: {
        Row: {
          created_at: string
          id: string
          month_start_day: number
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          month_start_day?: number
          name?: string
        }
        Update: {
          created_at?: string
          id?: string
          month_start_day?: number
          name?: string
        }
        Relationships: []
      }
      net_worth_snapshots: {
        Row: {
          created_at: string
          free_amount: number
          ledger_id: string
          month: string
          saved_amount: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          free_amount: number
          ledger_id: string
          month: string
          saved_amount: number
        }
        Update: {
          created_at?: string
          free_amount?: number
          ledger_id?: string
          month?: string
          saved_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "net_worth_snapshots_ledger_id_fkey"
            columns: ["ledger_id"]
            isOneToOne: false
            referencedRelation: "ledgers"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_log: {
        Row: {
          key: string
          sent_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          key: string
          sent_at?: string
          user_id: string
        }
        Update: {
          key?: string
          sent_at?: string
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          accent_dark: string
          accent_light: string
          created_at: string
          daily_reminder_time: string
          email: string | null
          full_name: string | null
          id: string
          is_admin: boolean
          notify_budget: boolean
          notify_daily: boolean
          notify_goal_behind: boolean
          notify_goal_milestone: boolean
          notify_monthly_summary: boolean
          theme: string
        }
        ComputedFields: never
        Insert: {
          accent_dark?: string
          accent_light?: string
          created_at?: string
          daily_reminder_time?: string
          email?: string | null
          full_name?: string | null
          id: string
          is_admin?: boolean
          notify_budget?: boolean
          notify_daily?: boolean
          notify_goal_behind?: boolean
          notify_goal_milestone?: boolean
          notify_monthly_summary?: boolean
          theme?: string
        }
        Update: {
          accent_dark?: string
          accent_light?: string
          created_at?: string
          daily_reminder_time?: string
          email?: string | null
          full_name?: string | null
          id?: string
          is_admin?: boolean
          notify_budget?: boolean
          notify_daily?: boolean
          notify_goal_behind?: boolean
          notify_goal_milestone?: boolean
          notify_monthly_summary?: boolean
          theme?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_agent?: string | null
          user_id?: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      recurring_amounts: {
        Row: {
          amount: number
          id: string
          ledger_id: string
          recurring_id: string
          valid_from: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          id?: string
          ledger_id: string
          recurring_id: string
          valid_from: string
        }
        Update: {
          amount?: number
          id?: string
          ledger_id?: string
          recurring_id?: string
          valid_from?: string
        }
        Relationships: [
          {
            foreignKeyName: "recurring_amounts_ledger_id_fkey"
            columns: ["ledger_id"]
            isOneToOne: false
            referencedRelation: "ledgers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_amounts_recurring_id_fkey"
            columns: ["recurring_id"]
            isOneToOne: false
            referencedRelation: "recurring_items"
            referencedColumns: ["id"]
          },
        ]
      }
      recurring_items: {
        Row: {
          account_id: string | null
          category_id: string | null
          created_at: string
          day_of_month: number
          ends_on: string | null
          id: string
          kind: string
          ledger_id: string
          name: string
          starts_on: string
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          category_id?: string | null
          created_at?: string
          day_of_month: number
          ends_on?: string | null
          id?: string
          kind: string
          ledger_id: string
          name: string
          starts_on?: string
        }
        Update: {
          account_id?: string | null
          category_id?: string | null
          created_at?: string
          day_of_month?: number
          ends_on?: string | null
          id?: string
          kind?: string
          ledger_id?: string
          name?: string
          starts_on?: string
        }
        Relationships: [
          {
            foreignKeyName: "recurring_items_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_items_ledger_id_fkey"
            columns: ["ledger_id"]
            isOneToOne: false
            referencedRelation: "ledgers"
            referencedColumns: ["id"]
          },
        ]
      }
      recurring_skips: {
        Row: {
          ledger_id: string
          month: string
          recurring_id: string
        }
        ComputedFields: never
        Insert: {
          ledger_id: string
          month: string
          recurring_id: string
        }
        Update: {
          ledger_id?: string
          month?: string
          recurring_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "recurring_skips_ledger_id_fkey"
            columns: ["ledger_id"]
            isOneToOne: false
            referencedRelation: "ledgers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "recurring_skips_recurring_id_fkey"
            columns: ["recurring_id"]
            isOneToOne: false
            referencedRelation: "recurring_items"
            referencedColumns: ["id"]
          },
        ]
      }
      savings_assets: {
        Row: {
          archived_at: string | null
          created_at: string
          id: string
          kind: string
          ledger_id: string
          maturity_date: string | null
          name: string
          note: string | null
        }
        ComputedFields: never
        Insert: {
          archived_at?: string | null
          created_at?: string
          id?: string
          kind: string
          ledger_id: string
          maturity_date?: string | null
          name: string
          note?: string | null
        }
        Update: {
          archived_at?: string | null
          created_at?: string
          id?: string
          kind?: string
          ledger_id?: string
          maturity_date?: string | null
          name?: string
          note?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "savings_assets_ledger_id_fkey"
            columns: ["ledger_id"]
            isOneToOne: false
            referencedRelation: "ledgers"
            referencedColumns: ["id"]
          },
        ]
      }
      transactions: {
        Row: {
          account_id: string | null
          amount: number
          asset_id: string | null
          category_id: string | null
          created_at: string
          created_by: string | null
          goal_id: string | null
          id: string
          kind: string
          ledger_id: string
          note: string | null
          occurred_on: string
          principal: number | null
          signed_amount: number | null
          to_account_id: string | null
          to_goal_id: string | null
        }
        ComputedFields: never
        Insert: {
          account_id?: string | null
          amount: number
          asset_id?: string | null
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          goal_id?: string | null
          id?: string
          kind: string
          ledger_id: string
          note?: string | null
          occurred_on?: string
          principal?: number | null
          signed_amount?: number | null
          to_account_id?: string | null
          to_goal_id?: string | null
        }
        Update: {
          account_id?: string | null
          amount?: number
          asset_id?: string | null
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          goal_id?: string | null
          id?: string
          kind?: string
          ledger_id?: string
          note?: string | null
          occurred_on?: string
          principal?: number | null
          signed_amount?: number | null
          to_account_id?: string | null
          to_goal_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "transactions_account_id_fkey"
            columns: ["account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "savings_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_goal_id_fkey"
            columns: ["goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_ledger_id_fkey"
            columns: ["ledger_id"]
            isOneToOne: false
            referencedRelation: "ledgers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_to_account_id_fkey"
            columns: ["to_account_id"]
            isOneToOne: false
            referencedRelation: "accounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "transactions_to_goal_id_fkey"
            columns: ["to_goal_id"]
            isOneToOne: false
            referencedRelation: "goals"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      account_balances: {
        Args: { p_ledger_id: string; p_on?: string }
        Returns: {
          account_id: string
          balance: number
          kind: string
          name: string
        }[]
      }
      asset_balances: {
        Args: { p_ledger_id: string; p_on?: string }
        Returns: {
          asset_id: string
          balance: number
          earned: number
          kind: string
          maturity_date: string
          name: string
        }[]
      }
      create_invite: { Args: { p_note?: string }; Returns: string }
      goal_balances: {
        Args: { p_ledger_id: string }
        Returns: {
          balance: number
          goal_id: string
        }[]
      }
      goal_targets: {
        Args: { p_ledger_id: string }
        Returns: {
          goal_id: string
          target: number
        }[]
      }
      invite_is_valid: { Args: { p_code: string }; Returns: boolean }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_ledger_member: { Args: { p_ledger_id: string }; Returns: boolean }
      my_ledgers: {
        Args: Record<PropertyKey, never>
        Returns: {
          ledger_id: string
          month_start_day: number
          name: string
          role: string
        }[]
      }
      new_invite_code: { Args: Record<PropertyKey, never>; Returns: string }
      period_start: {
        Args: { p_day: string; p_start_day: number }
        Returns: string
      }
      recurring_occurrences: {
        Args: { p_from: string; p_ledger_id: string; p_to: string }
        Returns: {
          account_id: string
          amount: number
          category_id: string
          kind: string
          name: string
          occurs_on: string
          recurring_id: string
        }[]
      }
      seed_ledger: { Args: { p_ledger_id: string }; Returns: undefined }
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
