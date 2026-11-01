export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Sport = 'NFL' | 'NBA' | 'NHL' | 'MLB'

// Score entry from The Odds API
export interface GameScore {
  name: string
  score: string
}
export type TransactionType =
  | 'BUY'
  | 'ALLOCATION'
  | 'SELL'
  | 'DEPOSIT'
  | 'WITHDRAWAL'
  | 'BONUS'
  | 'SEASON_PAYOUT'
  | 'CHAMPIONSHIP'
  | 'EXPIRY'
export type TransactionStatus = 'PENDING' | 'COMPLETED' | 'FAILED' | 'CANCELLED'
export type ReferralStatus = 'PENDING' | 'COMPLETED' | 'EXPIRED'
export type SeasonPayoutStatus = 'PENDING' | 'COMPLETED' | 'FAILED'
export type Theme = 'light' | 'dark' | 'system'

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: '12'
  }
  public: {
    Tables: {
      daily_app_digest_deliveries: {
        Row: {
          report_day: string
          attempt_id: string
          status: 'PENDING' | 'SENT' | 'FAILED'
          lease_expires_at: string
          email_id: string | null
          error: string | null
          payload: Json | null
          created_at: string
          updated_at: string
        }
        Insert: {
          report_day: string
          attempt_id: string
          status: 'PENDING' | 'SENT' | 'FAILED'
          lease_expires_at: string
          email_id?: string | null
          error?: string | null
          payload?: Json | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          report_day?: string
          attempt_id?: string
          status?: 'PENDING' | 'SENT' | 'FAILED'
          lease_expires_at?: string
          email_id?: string | null
          error?: string | null
          payload?: Json | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      feedback: {
        Row: {
          id: string
          user_id: string | null
          message: string
          page: string | null
          created_at: string
        }
        Insert: {
          id?: string
          user_id?: string | null
          message: string
          page?: string | null
          created_at?: string
        }
        Update: {
          id?: string
          user_id?: string | null
          message?: string
          page?: string | null
          created_at?: string
        }
        Relationships: []
      }
      player_reports: {
        Row: {
          id: string
          reporter_id: string | null
          reported_id: string | null
          reported_username: string
          reason: 'username' | 'harassment' | 'cheating' | 'other'
          details: string | null
          status: 'open' | 'actioned' | 'dismissed'
          created_at: string
        }
        Insert: {
          id?: string
          reporter_id?: string | null
          reported_id?: string | null
          reported_username: string
          reason: 'username' | 'harassment' | 'cheating' | 'other'
          details?: string | null
          status?: 'open' | 'actioned' | 'dismissed'
          created_at?: string
        }
        Update: {
          id?: string
          reporter_id?: string | null
          reported_id?: string | null
          reported_username?: string
          reason?: 'username' | 'harassment' | 'cheating' | 'other'
          details?: string | null
          status?: 'open' | 'actioned' | 'dismissed'
          created_at?: string
        }
        Relationships: []
      }
      users: {
        Row: {
          id: string
          email: string
          username: string
          avatar_key: string
          onboarded_at: string | null
          balance: number
          deposits: number
          email_notifications: boolean
          theme: Theme
          last_login_at: string | null
          last_trade_at: string | null
          rank: number | null
          followers: string[]
          following: string[]
          referred_by: string | null
          referral_count: number
          referral_earnings: number
          has_completed_first_trade: boolean
          /** 6-char invite code, unique (20261001070210 migration). */
          referral_code: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          email: string
          username: string
          avatar_key?: string
          onboarded_at?: string | null
          balance?: number
          deposits?: number
          email_notifications?: boolean
          theme?: Theme
          last_login_at?: string | null
          last_trade_at?: string | null
          rank?: number | null
          followers?: string[]
          following?: string[]
          referred_by?: string | null
          referral_count?: number
          referral_earnings?: number
          has_completed_first_trade?: boolean
          referral_code?: string
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          email?: string
          username?: string
          avatar_key?: string
          onboarded_at?: string | null
          balance?: number
          deposits?: number
          email_notifications?: boolean
          theme?: Theme
          last_login_at?: string | null
          last_trade_at?: string | null
          rank?: number | null
          followers?: string[]
          following?: string[]
          referred_by?: string | null
          referral_count?: number
          referral_earnings?: number
          has_completed_first_trade?: boolean
          referral_code?: string
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      teams: {
        Row: {
          id: string
          full_name: string
          city: string
          team_name: string
          team_abbreviation: string
          sport: Sport
          color: string
          secondary_color: string
          is_locked: boolean
          lock_reason: string | null
          locked_until: string | null
        }
        Insert: {
          id?: string
          full_name: string
          city: string
          team_name: string
          team_abbreviation: string
          sport: Sport
          color: string
          secondary_color: string
          is_locked?: boolean
          lock_reason?: string | null
          locked_until?: string | null
        }
        Update: {
          id?: string
          full_name?: string
          city?: string
          team_name?: string
          team_abbreviation?: string
          sport?: Sport
          color?: string
          secondary_color?: string
          is_locked?: boolean
          lock_reason?: string | null
          locked_until?: string | null
        }
        Relationships: []
      }
      holdings: {
        Row: {
          id: string
          user_id: string
          team_id: string
          sport: Sport
          quantity: number
          average_cost: number
          total_cost: number
          first_purchased_at: string
          last_updated_at: string
        }
        Insert: {
          id?: string
          user_id: string
          team_id: string
          sport: Sport
          quantity: number
          average_cost: number
          total_cost: number
          first_purchased_at?: string
          last_updated_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          team_id?: string
          sport?: Sport
          quantity?: number
          average_cost?: number
          total_cost?: number
          first_purchased_at?: string
          last_updated_at?: string
        }
        Relationships: []
      }
      transactions: {
        Row: {
          cost_basis: number | null
          realized_pnl: number | null
          season_payout_id: string | null
          // Basis that left a holding without a sale (gift send, invite hold,
          // trade-up); kept out of realized P&L.
          transferred_cost: number | null
          id: string
          user_id: string
          type: TransactionType
          team_id: string | null
          quantity: number | null
          price_per_share: number | null
          amount: number
          balance_after: number
          fee: number
          description: string | null
          status: TransactionStatus
          created_at: string
        }
        Insert: {
          cost_basis?: number | null
          realized_pnl?: number | null
          season_payout_id?: string | null
          transferred_cost?: number | null
          id?: string
          user_id: string
          type: TransactionType
          team_id?: string | null
          quantity?: number | null
          price_per_share?: number | null
          amount: number
          balance_after: number
          fee?: number
          description?: string | null
          status?: TransactionStatus
          created_at?: string
        }
        Update: {
          cost_basis?: number | null
          realized_pnl?: number | null
          season_payout_id?: string | null
          id?: string
          user_id?: string
          type?: TransactionType
          team_id?: string | null
          quantity?: number | null
          price_per_share?: number | null
          amount?: number
          balance_after?: number
          fee?: number
          description?: string | null
          status?: TransactionStatus
          created_at?: string
        }
        Relationships: []
      }
      games: {
        Row: {
          id: string
          sport_title: string
          commence_time: string
          completed: boolean
          home_team: string
          away_team: string
          scores: GameScore[] | null
          last_update: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          sport_title: string
          commence_time: string
          completed?: boolean
          home_team: string
          away_team: string
          scores?: GameScore[] | null
          last_update?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          sport_title?: string
          commence_time?: string
          completed?: boolean
          home_team?: string
          away_team?: string
          scores?: GameScore[] | null
          last_update?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      team_divisions: {
        Row: {
          team_id: string
          sport: Sport
          division: string
          position: number
          created_at: string
        }
        Insert: {
          team_id: string
          sport: Sport
          division: string
          position: number
          created_at?: string
        }
        Update: {
          team_id?: string
          sport?: Sport
          division?: string
          position?: number
          created_at?: string
        }
        Relationships: []
      }
      team_prices: {
        Row: {
          id: string
          team_id: string
          championship_win_probability: number
          current_price: number
          last_updated: string
        }
        Insert: {
          id?: string
          team_id: string
          championship_win_probability: number
          current_price: number
          last_updated?: string
        }
        Update: {
          id?: string
          team_id?: string
          championship_win_probability?: number
          current_price?: number
          last_updated?: string
        }
        Relationships: []
      }
      team_price_history: {
        Row: {
          id: string
          team_id: string
          championship_win_probability: number
          price: number
          timestamp: string
        }
        Insert: {
          id?: string
          team_id: string
          championship_win_probability: number
          price: number
          timestamp: string
        }
        Update: {
          id?: string
          team_id?: string
          championship_win_probability?: number
          price?: number
          timestamp?: string
        }
        Relationships: []
      }
      portfolio_history: {
        Row: {
          id: string
          user_id: string
          total_value: number
          cash_balance: number
          holdings_value: number
          unrealized_gain_loss: number
          unrealized_gain_loss_percent: number
          breakdown: PortfolioBreakdownItem[]
          snapshot_at: string
          // Generated from snapshot_at (UTC date); unique per user.
          snapshot_day: string
        }
        Insert: {
          id?: string
          user_id: string
          total_value: number
          cash_balance: number
          holdings_value: number
          unrealized_gain_loss: number
          unrealized_gain_loss_percent: number
          breakdown?: PortfolioBreakdownItem[]
          snapshot_at?: string
        }
        Update: {
          id?: string
          user_id?: string
          total_value?: number
          cash_balance?: number
          holdings_value?: number
          unrealized_gain_loss?: number
          unrealized_gain_loss_percent?: number
          breakdown?: PortfolioBreakdownItem[]
          snapshot_at?: string
        }
        Relationships: []
      }
      referral_invitations: {
        Row: {
          id: string
          referrer_id: string
          invited_email: string
          status: ReferralStatus
          referred_user_id: string | null
          bonus_amount: number
          invited_at: string
          completed_at: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          referrer_id: string
          invited_email: string
          status?: ReferralStatus
          referred_user_id?: string | null
          bonus_amount?: number
          invited_at?: string
          completed_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          referrer_id?: string
          invited_email?: string
          status?: ReferralStatus
          referred_user_id?: string | null
          bonus_amount?: number
          invited_at?: string
          completed_at?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
      }
      season_payouts: {
        Row: {
          purchased_before: string | null
          emails_sent_at: string | null
          id: string
          sport: Sport
          season_year: number
          champion_team_id: string
          payout_per_share: number
          total_users_affected: number
          total_winner_users: number
          total_amount_paid: number
          status: SeasonPayoutStatus
          error_message: string | null
          started_at: string
          completed_at: string | null
          triggered_by: string | null
        }
        Insert: {
          purchased_before?: string | null
          emails_sent_at?: string | null
          id?: string
          sport: Sport
          season_year: number
          champion_team_id: string
          payout_per_share?: number
          total_users_affected?: number
          total_winner_users?: number
          total_amount_paid?: number
          status?: SeasonPayoutStatus
          error_message?: string | null
          started_at?: string
          completed_at?: string | null
          triggered_by?: string | null
        }
        Update: {
          purchased_before?: string | null
          emails_sent_at?: string | null
          id?: string
          sport?: Sport
          season_year?: number
          champion_team_id?: string
          payout_per_share?: number
          total_users_affected?: number
          total_winner_users?: number
          total_amount_paid?: number
          status?: SeasonPayoutStatus
          error_message?: string | null
          started_at?: string
          completed_at?: string | null
          triggered_by?: string | null
        }
        Relationships: []
      }
    }
    Views: Record<string, never>
    Functions: {
      get_daily_app_digest: {
        Args: { p_start: string; p_end: string }
        Returns: {
          new_accounts: number
          registrations: number
          buys: number
          sells: number
          traders: number
          shares_traded: number
          trade_volume: number
          referrals_redeemed: number
          referrals_completed: number
          referral_bonus_coins: number
          daily_open_players: number
          daily_shares: number
          share_value: number
          fallback_coin_rewards: number
          total_accounts: number
          total_registered_accounts: number
          total_traders: number
        }
      }
      get_group_invite: {
        Args: { p_code: string }
        Returns: { name: string; members: number } | null
      }
      get_public_leaderboard: {
        Args: Record<string, never>
        Returns: {
          rank: number
          username: string
          total_value: number
          gain_pct: number
        }[]
      }
      get_market: {
        Args: Record<string, never>
        Returns: {
          id: string
          full_name: string
          team_name: string
          abbreviation: string
          sport: Sport
          color: string
          secondary_color: string
          price: number
          prev_price: number | null
          probability: number
          is_locked: boolean
          lock_reason: string | null
          sparkline: number[]
          locks_at: string | null
        }[]
      }
      get_account_profile: { Args: Record<string, never>; Returns: Json }
      update_player_account: {
        Args: { p_username: string; p_avatar_key?: string }
        Returns: Json
      }
      get_player_avatars: { Args: { p_user_ids: string[] }; Returns: Json }

      get_investing_summary: {
        Args: { p_user_id?: string }
        Returns: Json
      }
      get_player_activity: {
        Args: {
          p_user_id?: string
          p_kind?: string
          p_before?: string | null
          p_before_id?: string | null
          p_limit?: number
          p_team_id?: string | null
        }
        Returns: Json
      }
      get_season_results: {
        Args: { p_limit?: number }
        Returns: Json
      }
      get_champions: {
        Args: Record<string, never>
        Returns: {
          sport: Sport
          season_year: number
          champion_team_id: string
          decided_at: string | null
          winner_players: number
          players: number
          amount_paid: number
          payout_per_share: number
        }[]
      }
      get_champion_prices: {
        Args: { p_sport: Sport; p_year: number }
        Returns: { day: string; price: number }[]
      }
      get_team_game: {
        Args: { p_team_id: string }
        Returns: Json
      }
      settle_season_player: {
        Args: {
          p_payout_id: string
          p_user_id: string
          p_purchased_before?: string | null
        }
        Returns: Json
      }
      reserve_invite_email: {
        Args: { p_inviter: string; p_email: string }
        Returns: string
      }
      // Opt an invite recipient out of invite emails (service role only).
      suppress_invite_email: {
        Args: { p_attempt: string }
        Returns: boolean
      }
      // supabase/migrations/20260914214243_latest_portfolio_snapshot_functions.sql
      get_latest_snapshots: {
        Args: { p_user_ids: string[] }
        Returns: PortfolioHistory[]
      }
      get_snapshots_at_date: {
        Args: { p_user_ids: string[]; p_before: string }
        Returns: { user_id: string; total_value: number }[]
      }
      // supabase/migrations/20260914213617_recalculate_user_rankings_function.sql
      recalculate_user_rankings: {
        Args: Record<string, never>
        Returns: number
      }
      // supabase/migrations/20261001050527_create_trade_functions.sql
      get_game_layer: {
        Args: Record<string, never>
        Returns: Json
      }
      sync_game_layer: {
        Args: { p_timezone?: string; p_record_open?: boolean }
        Returns: Json
      }
      ack_game_events: {
        Args: { p_ids: string[] }
        Returns: undefined
      }
      execute_buy: {
        Args: { p_team_id: string; p_quantity: number }
        Returns: Json
      }
      execute_sell: {
        Args: { p_team_id: string; p_quantity: number }
        Returns: Json
      }
      // supabase/migrations/20261001055502_create_delete_user_account_function.sql (service role only)
      delete_user_account: {
        Args: { p_user_id: string }
        Returns: undefined
      }
    }
    Enums: {
      sport: Sport
      transaction_type: TransactionType
      transaction_status: TransactionStatus
      referral_status: ReferralStatus
      theme: Theme
      season_payout_status: SeasonPayoutStatus
    }
    CompositeTypes: Record<string, never>
  }
}

export interface PortfolioBreakdownItem {
  team_id: string
  team_name: string
  value: number
  gain_loss: number
}

// Convenience type aliases
export type User = Database['public']['Tables']['users']['Row']
export type UserInsert = Database['public']['Tables']['users']['Insert']
export type UserUpdate = Database['public']['Tables']['users']['Update']

export type Team = Database['public']['Tables']['teams']['Row']
export type TeamInsert = Database['public']['Tables']['teams']['Insert']
export type TeamUpdate = Database['public']['Tables']['teams']['Update']

export type Holding = Database['public']['Tables']['holdings']['Row']
export type HoldingInsert = Database['public']['Tables']['holdings']['Insert']
export type HoldingUpdate = Database['public']['Tables']['holdings']['Update']

export type Transaction = Database['public']['Tables']['transactions']['Row']
export type TransactionInsert =
  Database['public']['Tables']['transactions']['Insert']
export type TransactionUpdate =
  Database['public']['Tables']['transactions']['Update']

export type Game = Database['public']['Tables']['games']['Row']
export type GameInsert = Database['public']['Tables']['games']['Insert']
export type GameUpdate = Database['public']['Tables']['games']['Update']

export type TeamPrice = Database['public']['Tables']['team_prices']['Row']
export type TeamPriceInsert =
  Database['public']['Tables']['team_prices']['Insert']
export type TeamPriceUpdate =
  Database['public']['Tables']['team_prices']['Update']

export type TeamPriceHistory =
  Database['public']['Tables']['team_price_history']['Row']
export type TeamPriceHistoryInsert =
  Database['public']['Tables']['team_price_history']['Insert']
export type TeamPriceHistoryUpdate =
  Database['public']['Tables']['team_price_history']['Update']

export type PortfolioHistory =
  Database['public']['Tables']['portfolio_history']['Row']
export type PortfolioHistoryInsert =
  Database['public']['Tables']['portfolio_history']['Insert']
export type PortfolioHistoryUpdate =
  Database['public']['Tables']['portfolio_history']['Update']

export type ReferralInvitation =
  Database['public']['Tables']['referral_invitations']['Row']
export type ReferralInvitationInsert =
  Database['public']['Tables']['referral_invitations']['Insert']
export type ReferralInvitationUpdate =
  Database['public']['Tables']['referral_invitations']['Update']

export type SeasonPayout = Database['public']['Tables']['season_payouts']['Row']
export type SeasonPayoutInsert =
  Database['public']['Tables']['season_payouts']['Insert']
export type SeasonPayoutUpdate =
  Database['public']['Tables']['season_payouts']['Update']
