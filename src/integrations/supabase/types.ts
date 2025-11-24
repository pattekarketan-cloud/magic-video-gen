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
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      beta_users_1min: {
        Row: {
          created_at: string
          email: string
          id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      beta_users_32sec: {
        Row: {
          created_at: string
          email: string
          id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      coupon_redemptions: {
        Row: {
          coupon_code: string
          credits_awarded: number
          email: string
          id: string
          redeemed_at: string
          user_id: string | null
        }
        Insert: {
          coupon_code: string
          credits_awarded: number
          email: string
          id?: string
          redeemed_at?: string
          user_id?: string | null
        }
        Update: {
          coupon_code?: string
          credits_awarded?: number
          email?: string
          id?: string
          redeemed_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      credit_transactions: {
        Row: {
          amount: number
          created_at: string
          description: string
          id: string
          package_type: string | null
          razorpay_payment_id: string | null
          type: string
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          description: string
          id?: string
          package_type?: string | null
          razorpay_payment_id?: string | null
          type: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          description?: string
          id?: string
          package_type?: string | null
          razorpay_payment_id?: string | null
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      generations: {
        Row: {
          audio_url: string | null
          avatar_url: string | null
          cost: number | null
          created_at: string | null
          duration: number | null
          error_message: string | null
          id: string
          model: string
          prompt: string
          result_url: string | null
          status: string | null
          task_id: string | null
          type: string
          user_id: string
        }
        Insert: {
          audio_url?: string | null
          avatar_url?: string | null
          cost?: number | null
          created_at?: string | null
          duration?: number | null
          error_message?: string | null
          id?: string
          model: string
          prompt: string
          result_url?: string | null
          status?: string | null
          task_id?: string | null
          type: string
          user_id: string
        }
        Update: {
          audio_url?: string | null
          avatar_url?: string | null
          cost?: number | null
          created_at?: string | null
          duration?: number | null
          error_message?: string | null
          id?: string
          model?: string
          prompt?: string
          result_url?: string | null
          status?: string | null
          task_id?: string | null
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      image_generations: {
        Row: {
          aspect_ratio: string
          created_at: string | null
          error_message: string | null
          generation_type: string
          id: string
          image_url: string | null
          input_image_url: string | null
          mode: string
          prompt: string
          status: string
          updated_at: string | null
          user_id: string
          webhook_response: Json | null
        }
        Insert: {
          aspect_ratio: string
          created_at?: string | null
          error_message?: string | null
          generation_type: string
          id?: string
          image_url?: string | null
          input_image_url?: string | null
          mode: string
          prompt: string
          status?: string
          updated_at?: string | null
          user_id: string
          webhook_response?: Json | null
        }
        Update: {
          aspect_ratio?: string
          created_at?: string | null
          error_message?: string | null
          generation_type?: string
          id?: string
          image_url?: string | null
          input_image_url?: string | null
          mode?: string
          prompt?: string
          status?: string
          updated_at?: string | null
          user_id?: string
          webhook_response?: Json | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          credits: number | null
          email: string
          full_name: string | null
          id: string
          referral_balance: number | null
          referral_code: string
          updated_at: string
          user_id: string
          whatsapp_number: string | null
        }
        Insert: {
          created_at?: string
          credits?: number | null
          email: string
          full_name?: string | null
          id?: string
          referral_balance?: number | null
          referral_code: string
          updated_at?: string
          user_id: string
          whatsapp_number?: string | null
        }
        Update: {
          created_at?: string
          credits?: number | null
          email?: string
          full_name?: string | null
          id?: string
          referral_balance?: number | null
          referral_code?: string
          updated_at?: string
          user_id?: string
          whatsapp_number?: string | null
        }
        Relationships: []
      }
      referral_credits: {
        Row: {
          amount: number
          created_at: string
          description: string
          earned_from_generation_id: string | null
          earned_from_user_id: string | null
          expires_at: string
          id: string
          is_expired: boolean | null
          transaction_type: string
          user_id: string
        }
        Insert: {
          amount?: number
          created_at?: string
          description: string
          earned_from_generation_id?: string | null
          earned_from_user_id?: string | null
          expires_at?: string
          id?: string
          is_expired?: boolean | null
          transaction_type: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          description?: string
          earned_from_generation_id?: string | null
          earned_from_user_id?: string | null
          expires_at?: string
          id?: string
          is_expired?: boolean | null
          transaction_type?: string
          user_id?: string
        }
        Relationships: []
      }
      social_media_connections: {
        Row: {
          access_token: string
          connected_at: string | null
          id: string
          platform: string
          platform_user_id: string
          platform_username: string | null
          refresh_token: string | null
          token_expires_at: string | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          access_token: string
          connected_at?: string | null
          id?: string
          platform: string
          platform_user_id: string
          platform_username?: string | null
          refresh_token?: string | null
          token_expires_at?: string | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          access_token?: string
          connected_at?: string | null
          id?: string
          platform?: string
          platform_user_id?: string
          platform_username?: string | null
          refresh_token?: string | null
          token_expires_at?: string | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      transactions: {
        Row: {
          amount: number
          created_at: string | null
          description: string
          generation_id: string | null
          id: string
          type: string
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string | null
          description: string
          generation_id?: string | null
          id?: string
          type: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string | null
          description?: string
          generation_id?: string | null
          id?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      user_referrals: {
        Row: {
          created_at: string
          id: string
          referral_code: string
          referred_user_id: string
          referrer_user_id: string
          signup_bonus_paid: boolean | null
        }
        Insert: {
          created_at?: string
          id?: string
          referral_code: string
          referred_user_id: string
          referrer_user_id: string
          signup_bonus_paid?: boolean | null
        }
        Update: {
          created_at?: string
          id?: string
          referral_code?: string
          referred_user_id?: string
          referrer_user_id?: string
          signup_bonus_paid?: boolean | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string | null
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string | null
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_wallets: {
        Row: {
          balance: number | null
          created_at: string | null
          email: string | null
          id: string
          updated_at: string | null
          user_id: string
        }
        Insert: {
          balance?: number | null
          created_at?: string | null
          email?: string | null
          id?: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          balance?: number | null
          created_at?: string | null
          email?: string | null
          id?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: []
      }
      video_generations: {
        Row: {
          caption: string
          created_at: string
          description: string | null
          generated_image_url: string | null
          id: string
          image_url: string
          payment_id: string | null
          post_immediately: boolean | null
          post_to_social: boolean | null
          posted_to_platforms: Json | null
          razorpay_payment_id: string | null
          status: string
          tags: string[] | null
          title: string | null
          updated_at: string
          user_id: string
          video_url: string | null
          webhook_response: Json | null
        }
        Insert: {
          caption: string
          created_at?: string
          description?: string | null
          generated_image_url?: string | null
          id?: string
          image_url: string
          payment_id?: string | null
          post_immediately?: boolean | null
          post_to_social?: boolean | null
          posted_to_platforms?: Json | null
          razorpay_payment_id?: string | null
          status?: string
          tags?: string[] | null
          title?: string | null
          updated_at?: string
          user_id: string
          video_url?: string | null
          webhook_response?: Json | null
        }
        Update: {
          caption?: string
          created_at?: string
          description?: string | null
          generated_image_url?: string | null
          id?: string
          image_url?: string
          payment_id?: string | null
          post_immediately?: boolean | null
          post_to_social?: boolean | null
          posted_to_platforms?: Json | null
          razorpay_payment_id?: string | null
          status?: string
          tags?: string[] | null
          title?: string | null
          updated_at?: string
          user_id?: string
          video_url?: string | null
          webhook_response?: Json | null
        }
        Relationships: []
      }
      withdrawal_requests: {
        Row: {
          amount: number
          created_at: string
          id: string
          processed_at: string | null
          status: string
          upi_id: string
          user_id: string
        }
        Insert: {
          amount: number
          created_at?: string
          id?: string
          processed_at?: string | null
          status?: string
          upi_id: string
          user_id: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          processed_at?: string | null
          status?: string
          upi_id?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      deduct_user_balance: {
        Args: { p_amount: number; p_user_id: string }
        Returns: number
      }
      expire_old_referral_credits: { Args: never; Returns: undefined }
      fix_signup_bonus_balance: {
        Args: { p_amount: number; p_user_id: string }
        Returns: Json
      }
      generate_referral_code: { Args: never; Returns: string }
      get_current_user_email: { Args: never; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      redeem_coupon: {
        Args: { p_coupon_code: string; p_email: string; p_user_id?: string }
        Returns: Json
      }
      update_user_credits: {
        Args: {
          p_amount: number
          p_description: string
          p_package_type?: string
          p_razorpay_payment_id?: string
          p_type: string
          p_user_id: string
        }
        Returns: boolean
      }
      update_user_credits_debug: {
        Args: {
          p_amount: number
          p_description: string
          p_package_type?: string
          p_razorpay_payment_id?: string
          p_type: string
          p_user_id: string
        }
        Returns: Json
      }
    }
    Enums: {
      app_role: "admin" | "user"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      app_role: ["admin", "user"],
    },
  },
} as const
