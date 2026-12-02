// Generated from the Supabase project schema (regenerate after every migration).
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

type E = Database["public"]["Enums"];

export type Database = {
  __InternalSupabase: { PostgrestVersion: "14.18" };
  public: {
    Tables: {
      audit_log: {
        Row: {
          action: string;
          actor: string | null;
          after: Json | null;
          at: string;
          before: Json | null;
          id: number;
          row_id: string;
          table_name: string;
        };
        Insert: {
          action: string;
          actor?: string | null;
          after?: Json | null;
          at?: string;
          before?: Json | null;
          id?: never;
          row_id: string;
          table_name: string;
        };
        Update: {
          action?: string;
          actor?: string | null;
          after?: Json | null;
          at?: string;
          before?: Json | null;
          id?: never;
          row_id?: string;
          table_name?: string;
        };
        Relationships: [];
      };
      machines: {
        Row: {
          active: boolean;
          capacity_kg: number;
          created_at: string;
          element_kw: number | null;
          id: string;
          label: string;
          motor_kw: number;
          status: E["machine_status"];
          type: E["machine_type"];
          water_l_per_cycle: number | null;
        };
        Insert: {
          active?: boolean;
          capacity_kg: number;
          created_at?: string;
          element_kw?: number | null;
          id?: string;
          label: string;
          motor_kw: number;
          status?: E["machine_status"];
          type: E["machine_type"];
          water_l_per_cycle?: number | null;
        };
        Update: {
          active?: boolean;
          capacity_kg?: number;
          created_at?: string;
          element_kw?: number | null;
          id?: string;
          label?: string;
          motor_kw?: number;
          status?: E["machine_status"];
          type?: E["machine_type"];
          water_l_per_cycle?: number | null;
        };
        Relationships: [];
      };
      machine_outages: {
        Row: {
          ended_at: string | null;
          ended_by: string | null;
          end_note: string | null;
          id: string;
          machine_id: string;
          note: string | null;
          reason: E["outage_reason"];
          started_at: string;
          started_by: string | null;
        };
        Insert: {
          ended_at?: string | null;
          ended_by?: string | null;
          end_note?: string | null;
          id?: string;
          machine_id: string;
          note?: string | null;
          reason: E["outage_reason"];
          started_at?: string;
          started_by?: string | null;
        };
        Update: {
          ended_at?: string | null;
          ended_by?: string | null;
          end_note?: string | null;
          id?: string;
          machine_id?: string;
          note?: string | null;
          reason?: E["outage_reason"];
          started_at?: string;
          started_by?: string | null;
        };
        Relationships: [];
      };
      orders: {
        Row: {
          closed_at: string | null;
          customer_name: string;
          id: number;
          opened_at: string;
          opened_by: string;
          phone: string;
          status: E["order_status"];
        };
        // Orders are written only through business functions, never directly.
        Insert: never;
        Update: never;
        Relationships: [];
      };
      price_list: {
        Row: {
          code: E["price_code"] | null;
          created_at: string;
          default_minutes: number | null;
          effective_from: string;
          id: string;
          kind: E["price_kind"];
          level: E["service_level"] | null;
          machine_type: E["machine_type"] | null;
          price: number;
          size_kg: number | null;
        };
        Insert: {
          code?: E["price_code"] | null;
          created_at?: string;
          default_minutes?: number | null;
          effective_from: string;
          id?: string;
          kind: E["price_kind"];
          level?: E["service_level"] | null;
          machine_type?: E["machine_type"] | null;
          price: number;
          size_kg?: number | null;
        };
        Update: {
          code?: E["price_code"] | null;
          created_at?: string;
          default_minutes?: number | null;
          effective_from?: string;
          id?: string;
          kind?: E["price_kind"];
          level?: E["service_level"] | null;
          machine_type?: E["machine_type"] | null;
          price?: number;
          size_kg?: number | null;
        };
        Relationships: [];
      };
      profiles: {
        Row: {
          active: boolean;
          created_at: string;
          display_name: string;
          id: string;
          role: E["user_role"];
        };
        Insert: {
          active?: boolean;
          created_at?: string;
          display_name: string;
          id: string;
          role?: E["user_role"];
        };
        Update: {
          active?: boolean;
          created_at?: string;
          display_name?: string;
          id?: string;
          role?: E["user_role"];
        };
        Relationships: [];
      };
      restocks: {
        Row: {
          created_by: string;
          doses: number;
          id: string;
          item: E["stock_item"];
          restocked_at: string;
          unit_cost: number;
        };
        Insert: {
          created_by: string;
          doses: number;
          id?: string;
          item: E["stock_item"];
          restocked_at?: string;
          unit_cost: number;
        };
        Update: {
          created_by?: string;
          doses?: number;
          id?: string;
          item?: E["stock_item"];
          restocked_at?: string;
          unit_cost?: number;
        };
        Relationships: [];
      };
      settings: {
        Row: {
          closing_time: string;
          currency: string;
          dryer_duty_drier: number;
          dryer_duty_driest: number;
          dryer_duty_dry: number;
          id: boolean;
          opening_time: string;
          test_mode: boolean;
          timezone: string;
          washer_load_factor: number;
          water_factor_clean: number;
          water_factor_cleaner: number;
          water_factor_cleanest: number;
        };
        Insert: {
          closing_time?: string;
          currency?: string;
          dryer_duty_drier?: number;
          dryer_duty_driest?: number;
          dryer_duty_dry?: number;
          id?: boolean;
          opening_time?: string;
          test_mode?: boolean;
          timezone?: string;
          washer_load_factor?: number;
          water_factor_clean?: number;
          water_factor_cleaner?: number;
          water_factor_cleanest?: number;
        };
        Update: {
          closing_time?: string;
          currency?: string;
          dryer_duty_drier?: number;
          dryer_duty_driest?: number;
          dryer_duty_dry?: number;
          id?: boolean;
          opening_time?: string;
          test_mode?: boolean;
          timezone?: string;
          washer_load_factor?: number;
          water_factor_clean?: number;
          water_factor_cleaner?: number;
          water_factor_cleanest?: number;
        };
        Relationships: [];
      };
      tickets: {
        Row: {
          amount_paid: number | null;
          base_minutes: number | null;
          completed_at: string | null;
          completed_by: string | null;
          created_by: string;
          detergent_qty: number;
          detergent_unit_price: number;
          dry_ext_unit_price: number;
          ends_at: string;
          ends_at_override: string | null;
          cleared_at: string | null;
          cleared_by: string | null;
          test_skipped: boolean;
          extra_dry_minutes: number;
          extra_spin_count: number;
          fabcon_qty: number;
          fabcon_unit_price: number;
          halt_reason: E["halt_reason"] | null;
          id: string;
          kind: E["ticket_kind"];
          level: E["service_level"] | null;
          machine_id: string | null;
          order_id: number | null;
          payment_method: E["payment_method"] | null;
          reference_no: string | null;
          service_price: number | null;
          spin_minutes: number;
          spin_unit_price: number;
          started_at: string;
          status: E["ticket_status"];
          total: number | null;
          void_reason: string | null;
          voided_at: string | null;
          voided_by: string | null;
        };
        // Tickets are written only through business functions, never directly.
        Insert: never;
        Update: never;
        Relationships: [];
      };
      utility_rates: {
        Row: {
          effective_from: string;
          id: string;
          kind: E["utility_kind"];
          rate: number;
        };
        Insert: {
          effective_from: string;
          id?: string;
          kind: E["utility_kind"];
          rate: number;
        };
        Update: {
          effective_from?: string;
          id?: string;
          kind?: E["utility_kind"];
          rate?: number;
        };
        Relationships: [];
      };
    };
    Views: {
      mart_eod: {
        Row: {
          business_date: string | null;
          wash_jobs: number | null;
          dry_jobs: number | null;
          machine_jobs: number | null;
          counter_sales: number | null;
          machine_hours: number | null;
          fleet_utilization: number | null;
          kwh_est: number | null;
          litres_est: number | null;
          utility_cost_est: number | null;
          runs_missing_rates: number | null;
          pending_at_close_count: number | null;
          pending_at_close_value: number | null;
          gross_revenue: number | null;
          service_revenue: number | null;
          item_revenue: number | null;
          cash: number | null;
          gcash: number | null;
          maya: number | null;
          bank_transfer: number | null;
          card: number | null;
          collected: number | null;
          payment_variance: number | null;
          supplies_cost: number | null;
          operating_expenses: number | null;
          operating_margin: number | null;
          operating_margin_pct: number | null;
        };
        Relationships: [];
      };
      mart_machine_daily: {
        Row: {
          machine_id: string | null;
          machine_label: string | null;
          machine_type: E["machine_type"] | null;
          business_date: string | null;
          jobs: number | null;
          machine_hours: number | null;
          utilization: number | null;
        };
        Relationships: [];
      };
      eod_voids: {
        Row: {
          ticket_id: string | null;
          business_date: string | null;
          kind: E["ticket_kind"] | null;
          machine_label: string | null;
          total: number | null;
          void_reason: string | null;
          halt_reason: E["halt_reason"] | null;
          started_at: string | null;
          voided_at: string | null;
          voided_by_name: string | null;
          created_by_name: string | null;
        };
        Relationships: [];
      };
      mart_outage_days: {
        Row: {
          outage_id: string | null;
          machine_id: string | null;
          machine_label: string | null;
          reason: E["outage_reason"] | null;
          note: string | null;
          business_date: string | null;
          started_at: string | null;
          ended_at: string | null;
        };
        Relationships: [];
      };
      dq_issues: {
        Row: {
          issue: string | null;
          business_date: string | null;
          ticket_id: string | null;
          machine_id: string | null;
          detail: string | null;
          amount: number | null;
        };
        Relationships: [];
      };
    };
    Functions: {
      app_role: { Args: never; Returns: E["user_role"] };
      create_ticket: {
        Args: {
          p_machine_id: string;
          p_level: E["service_level"];
          p_detergent_qty?: number;
          p_fabcon_qty?: number;
          p_order_id?: number;
          p_customer_name?: string;
          p_phone?: string;
        };
        Returns: string;
      };
      pay_order: {
        Args: {
          p_order_id: number;
          p_amount_paid: number;
          p_payment_method: E["payment_method"];
          p_reference_no?: string;
        };
        Returns: undefined;
      };
      todays_orders: { Args: never; Returns: Database["public"]["Tables"]["orders"]["Row"][] };
      add_to_ticket: {
        Args: {
          p_ticket_id: string;
          p_extra_dry_minutes?: number;
          p_extra_spins?: number;
          p_detergent_qty?: number;
          p_fabcon_qty?: number;
        };
        Returns: undefined;
      };
      complete_ticket: {
        Args: {
          p_ticket_id: string;
          p_amount_paid: number;
          p_payment_method: E["payment_method"];
          p_reference_no?: string;
        };
        Returns: undefined;
      };
      counter_sale: {
        Args: {
          p_detergent_qty: number;
          p_fabcon_qty: number;
          p_amount_paid: number;
          p_payment_method: E["payment_method"];
          p_reference_no?: string;
        };
        Returns: string;
      };
      halt_ticket: {
        Args: { p_ticket_id: string; p_reason: E["halt_reason"]; p_note?: string };
        Returns: undefined;
      };
      trend_hours: {
        Args: { p_from: string; p_to: string };
        Returns: { dow: number; hour: number; jobs: number }[];
      };
      clear_machine: { Args: { p_ticket_id: string }; Returns: undefined };
      test_skip_machine: { Args: { p_machine_id: string }; Returns: undefined };
      take_machine_down: {
        Args: { p_machine_id: string; p_reason: E["outage_reason"]; p_note?: string };
        Returns: undefined;
      };
      bring_machine_up: { Args: { p_machine_id: string; p_note?: string }; Returns: undefined };
      void_ticket: { Args: { p_ticket_id: string; p_reason: string }; Returns: undefined };
      restock: {
        Args: { p_doses: number; p_item: E["stock_item"]; p_unit_cost: number };
        Returns: string;
      };
      todays_tickets: { Args: never; Returns: Database["public"]["Tables"]["tickets"]["Row"][] };
      stock_levels: {
        Args: never;
        Returns: { doses: number; item: E["stock_item"] }[];
      };
    };
    Enums: {
      halt_reason:
        "machine_error" | "door_problem" | "wrong_cycle" | "customer_changed_mind" | "other";
      machine_status: "available" | "out_of_service";
      machine_type: "wash" | "dry";
      order_status: "open" | "closed";
      outage_reason: "broken" | "maintenance" | "out_of_service" | "waiting_for_parts" | "other";
      payment_method: "cash" | "gcash" | "maya" | "bank_transfer" | "card";
      price_code: "extra_spin" | "dry_extension" | "detergent" | "fabcon";
      price_kind: "service" | "add_on" | "item";
      service_level: "clean" | "cleaner" | "cleanest" | "dry" | "drier" | "driest";
      stock_item: "detergent" | "fabcon";
      ticket_kind: "machine" | "counter";
      ticket_status: "pending" | "completed";
      user_role: "admin" | "staff";
      utility_kind: "electricity" | "water";
    };
    CompositeTypes: { [_ in never]: never };
  };
};

export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];
export type Enums<T extends keyof Database["public"]["Enums"]> = Database["public"]["Enums"][T];
