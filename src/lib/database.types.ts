// IDEIGLENES, kézzel írt típusok a 0001_alapok.sql alapján.
// Amint a Garas adatbázis elérhető, az `npm run db:types` felülírja ezt a fájlt.
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          full_name: string | null
          email: string | null
          is_admin: boolean
          theme: string
          accent_light: string
          accent_dark: string
          notify_daily: boolean
          daily_reminder_time: string
          notify_budget: boolean
          notify_monthly_summary: boolean
          notify_goal_milestone: boolean
          notify_goal_behind: boolean
          created_at: string
        }
        Insert: {
          id: string
          full_name?: string | null
          email?: string | null
          is_admin?: boolean
          theme?: string
          accent_light?: string
          accent_dark?: string
          notify_daily?: boolean
          daily_reminder_time?: string
          notify_budget?: boolean
          notify_monthly_summary?: boolean
          notify_goal_milestone?: boolean
          notify_goal_behind?: boolean
          created_at?: string
        }
        Update: {
          id?: string
          full_name?: string | null
          email?: string | null
          is_admin?: boolean
          theme?: string
          accent_light?: string
          accent_dark?: string
          notify_daily?: boolean
          daily_reminder_time?: string
          notify_budget?: boolean
          notify_monthly_summary?: boolean
          notify_goal_milestone?: boolean
          notify_goal_behind?: boolean
          created_at?: string
        }
        Relationships: []
      }
      invites: {
        Row: {
          code: string
          created_by: string | null
          note: string | null
          created_at: string
          expires_at: string
          used_by: string | null
          used_at: string | null
        }
        Insert: {
          code: string
          created_by?: string | null
          note?: string | null
          created_at?: string
          expires_at?: string
          used_by?: string | null
          used_at?: string | null
        }
        Update: {
          code?: string
          created_by?: string | null
          note?: string | null
          created_at?: string
          expires_at?: string
          used_by?: string | null
          used_at?: string | null
        }
        Relationships: []
      }
      ledgers: {
        Row: {
          id: string
          name: string
          month_start_day: number
          created_at: string
        }
        Insert: {
          id?: string
          name?: string
          month_start_day?: number
          created_at?: string
        }
        Update: {
          id?: string
          name?: string
          month_start_day?: number
          created_at?: string
        }
        Relationships: []
      }
      ledger_members: {
        Row: {
          ledger_id: string
          user_id: string
          role: string
          created_at: string
        }
        Insert: {
          ledger_id: string
          user_id: string
          role?: string
          created_at?: string
        }
        Update: {
          ledger_id?: string
          user_id?: string
          role?: string
          created_at?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          id: string
          ledger_id: string
          parent_id: string | null
          kind: string
          name: string
          icon: string | null
          position: number
          archived_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          ledger_id: string
          parent_id?: string | null
          kind: string
          name: string
          icon?: string | null
          position?: number
          archived_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          ledger_id?: string
          parent_id?: string | null
          kind?: string
          name?: string
          icon?: string | null
          position?: number
          archived_at?: string | null
          created_at?: string
        }
        Relationships: []
      }
      budgets: {
        Row: {
          id: string
          ledger_id: string
          category_id: string
          amount: number
          valid_from: string
          created_at: string
        }
        Insert: {
          id?: string
          ledger_id: string
          category_id: string
          amount: number
          valid_from: string
          created_at?: string
        }
        Update: {
          id?: string
          ledger_id?: string
          category_id?: string
          amount?: number
          valid_from?: string
          created_at?: string
        }
        Relationships: []
      }
      accounts: {
        Row: {
          id: string
          ledger_id: string
          kind: string
          name: string
          opening_balance: number
          opening_date: string
          is_default: boolean
          archived_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          ledger_id: string
          kind: string
          name: string
          opening_balance?: number
          opening_date?: string
          is_default?: boolean
          archived_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          ledger_id?: string
          kind?: string
          name?: string
          opening_balance?: number
          opening_date?: string
          is_default?: boolean
          archived_at?: string | null
          created_at?: string
        }
        Relationships: []
      }
      savings_assets: {
        Row: {
          id: string
          ledger_id: string
          kind: string
          name: string
          maturity_date: string | null
          note: string | null
          archived_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          ledger_id: string
          kind: string
          name: string
          maturity_date?: string | null
          note?: string | null
          archived_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          ledger_id?: string
          kind?: string
          name?: string
          maturity_date?: string | null
          note?: string | null
          archived_at?: string | null
          created_at?: string
        }
        Relationships: []
      }
      goals: {
        Row: {
          id: string
          ledger_id: string
          kind: string
          name: string
          icon: string | null
          target_amount: number | null
          deadline: string | null
          monthly_plan: number | null
          position: number
          achieved_at: string | null
          archived_at: string | null
          created_at: string
        }
        Insert: {
          id?: string
          ledger_id: string
          kind?: string
          name: string
          icon?: string | null
          target_amount?: number | null
          deadline?: string | null
          monthly_plan?: number | null
          position?: number
          achieved_at?: string | null
          archived_at?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          ledger_id?: string
          kind?: string
          name?: string
          icon?: string | null
          target_amount?: number | null
          deadline?: string | null
          monthly_plan?: number | null
          position?: number
          achieved_at?: string | null
          archived_at?: string | null
          created_at?: string
        }
        Relationships: []
      }
      house_details: {
        Row: {
          goal_id: string
          ledger_id: string
          purchase_price: number
          down_payment_pct: number
          loan_years: number
          loan_rate: number
        }
        Insert: {
          goal_id: string
          ledger_id: string
          purchase_price: number
          down_payment_pct?: number
          loan_years?: number
          loan_rate?: number
        }
        Update: {
          goal_id?: string
          ledger_id?: string
          purchase_price?: number
          down_payment_pct?: number
          loan_years?: number
          loan_rate?: number
        }
        Relationships: []
      }
      house_costs: {
        Row: {
          id: string
          goal_id: string
          ledger_id: string
          label: string
          amount: number
          calc: string
          rate_pct: number | null
          position: number
        }
        Insert: {
          id?: string
          goal_id: string
          ledger_id: string
          label: string
          amount: number
          calc?: string
          rate_pct?: number | null
          position?: number
        }
        Update: {
          id?: string
          goal_id?: string
          ledger_id?: string
          label?: string
          amount?: number
          calc?: string
          rate_pct?: number | null
          position?: number
        }
        Relationships: []
      }
      recurring_items: {
        Row: {
          id: string
          ledger_id: string
          kind: string
          name: string
          category_id: string | null
          account_id: string | null
          day_of_month: number
          starts_on: string
          ends_on: string | null
          created_at: string
        }
        Insert: {
          id?: string
          ledger_id: string
          kind: string
          name: string
          category_id?: string | null
          account_id?: string | null
          day_of_month: number
          starts_on?: string
          ends_on?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          ledger_id?: string
          kind?: string
          name?: string
          category_id?: string | null
          account_id?: string | null
          day_of_month?: number
          starts_on?: string
          ends_on?: string | null
          created_at?: string
        }
        Relationships: []
      }
      recurring_amounts: {
        Row: {
          id: string
          recurring_id: string
          ledger_id: string
          amount: number
          valid_from: string
        }
        Insert: {
          id?: string
          recurring_id: string
          ledger_id: string
          amount: number
          valid_from: string
        }
        Update: {
          id?: string
          recurring_id?: string
          ledger_id?: string
          amount?: number
          valid_from?: string
        }
        Relationships: []
      }
      recurring_skips: {
        Row: {
          recurring_id: string
          ledger_id: string
          month: string
        }
        Insert: {
          recurring_id: string
          ledger_id: string
          month: string
        }
        Update: {
          recurring_id?: string
          ledger_id?: string
          month?: string
        }
        Relationships: []
      }
      transactions: {
        Row: {
          id: string
          ledger_id: string
          kind: string
          occurred_on: string
          amount: number
          principal: number | null
          signed_amount: number | null
          category_id: string | null
          account_id: string | null
          asset_id: string | null
          goal_id: string | null
          to_goal_id: string | null
          note: string | null
          created_by: string | null
          created_at: string
        }
        Insert: {
          id?: string
          ledger_id: string
          kind: string
          occurred_on?: string
          amount: number
          principal?: number | null
          signed_amount?: number | null
          category_id?: string | null
          account_id?: string | null
          asset_id?: string | null
          goal_id?: string | null
          to_goal_id?: string | null
          note?: string | null
          created_by?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          ledger_id?: string
          kind?: string
          occurred_on?: string
          amount?: number
          principal?: number | null
          signed_amount?: number | null
          category_id?: string | null
          account_id?: string | null
          asset_id?: string | null
          goal_id?: string | null
          to_goal_id?: string | null
          note?: string | null
          created_by?: string | null
          created_at?: string
        }
        Relationships: []
      }
      net_worth_snapshots: {
        Row: {
          ledger_id: string
          month: string
          free_amount: number
          saved_amount: number
          created_at: string
        }
        Insert: {
          ledger_id: string
          month: string
          free_amount: number
          saved_amount: number
          created_at?: string
        }
        Update: {
          ledger_id?: string
          month?: string
          free_amount?: number
          saved_amount?: number
          created_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      account_balances: {
        Args: { p_ledger_id: string; p_on?: string }
        Returns: { account_id: string; name: string; kind: string; balance: number }[]
      }
      asset_balances: {
        Args: { p_ledger_id: string; p_on?: string }
        Returns: {
          asset_id: string
          name: string
          kind: string
          maturity_date: string
          balance: number
          earned: number
        }[]
      }
      create_invite: { Args: { p_note?: string }; Returns: string }
      goal_balances: {
        Args: { p_ledger_id: string }
        Returns: { goal_id: string; balance: number }[]
      }
      goal_targets: {
        Args: { p_ledger_id: string }
        Returns: { goal_id: string; target: number }[]
      }
      invite_is_valid: { Args: { p_code: string }; Returns: boolean }
      is_admin: { Args: never; Returns: boolean }
      is_ledger_member: { Args: { p_ledger_id: string }; Returns: boolean }
      my_ledgers: {
        Args: never
        Returns: { ledger_id: string; name: string; role: string; month_start_day: number }[]
      }
      period_start: { Args: { p_day: string; p_start_day: number }; Returns: string }
      recurring_occurrences: {
        Args: { p_ledger_id: string; p_from: string; p_to: string }
        Returns: {
          recurring_id: string
          kind: string
          name: string
          category_id: string
          account_id: string
          occurs_on: string
          amount: number
        }[]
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
