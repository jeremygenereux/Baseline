export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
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
      adherence_log: {
        Row: {
          cardio: boolean | null
          logged_on: string
          main_session: boolean | null
          recovery: boolean | null
          score: number | null
          sleep_target: boolean | null
          steps_target: boolean | null
          supplements: boolean | null
        }
        Insert: {
          cardio?: boolean | null
          logged_on: string
          main_session?: boolean | null
          recovery?: boolean | null
          score?: number | null
          sleep_target?: boolean | null
          steps_target?: boolean | null
          supplements?: boolean | null
        }
        Update: {
          cardio?: boolean | null
          logged_on?: string
          main_session?: boolean | null
          recovery?: boolean | null
          score?: number | null
          sleep_target?: boolean | null
          steps_target?: boolean | null
          supplements?: boolean | null
        }
        Relationships: []
      }
      aerobic_test: {
        Row: {
          bodyweight_kg: number
          hr_max_observed: number | null
          id: string
          is_valid: boolean | null
          notes: string | null
          performed_at: string
          protocol: string
          rq_max: number | null
          stage_reached: number | null
          surface: string | null
          temp_c: number | null
          validity_flags: string[] | null
          vift_kmh: number | null
          vo2max_abs: number | null
          vo2max_abs_measured: number | null
          vo2max_rel: number | null
        }
        Insert: {
          bodyweight_kg: number
          hr_max_observed?: number | null
          id?: string
          is_valid?: boolean | null
          notes?: string | null
          performed_at: string
          protocol: string
          rq_max?: number | null
          stage_reached?: number | null
          surface?: string | null
          temp_c?: number | null
          validity_flags?: string[] | null
          vift_kmh?: number | null
          vo2max_abs?: number | null
          vo2max_abs_measured?: number | null
          vo2max_rel?: number | null
        }
        Update: {
          bodyweight_kg?: number
          hr_max_observed?: number | null
          id?: string
          is_valid?: boolean | null
          notes?: string | null
          performed_at?: string
          protocol?: string
          rq_max?: number | null
          stage_reached?: number | null
          surface?: string | null
          temp_c?: number | null
          validity_flags?: string[] | null
          vift_kmh?: number | null
          vo2max_abs?: number | null
          vo2max_abs_measured?: number | null
          vo2max_rel?: number | null
        }
        Relationships: []
      }
      alert: {
        Row: {
          acknowledged: boolean | null
          body: string | null
          id: string
          metric_value: number | null
          raised_on: string
          rule_id: string
          severity: string
          source_ref: string | null
          threshold: number | null
          title: string
        }
        Insert: {
          acknowledged?: boolean | null
          body?: string | null
          id?: string
          metric_value?: number | null
          raised_on: string
          rule_id: string
          severity: string
          source_ref?: string | null
          threshold?: number | null
          title: string
        }
        Update: {
          acknowledged?: boolean | null
          body?: string | null
          id?: string
          metric_value?: number | null
          raised_on?: string
          rule_id?: string
          severity?: string
          source_ref?: string | null
          threshold?: number | null
          title?: string
        }
        Relationships: []
      }
      athlete_profile: {
        Row: {
          activity_level: string | null
          allergies: string | null
          avatar_path: string | null
          blood_type: string | null
          conditions: string | null
          created_at: string | null
          dob: string
          email: string | null
          emergency_name: string | null
          emergency_phone: string | null
          full_name: string
          habitual_bedtime: string | null
          height_cm: number
          hr_max: number | null
          hr_max_is_default: boolean
          hr_rest_base: number | null
          id: string
          notes: string | null
          phone: string | null
          sex: string | null
          unit_distance: string
          unit_energy: string
          unit_height: string
          unit_mass: string
          unit_speed: string
          unit_temp: string
          unit_volume: string
          updated_at: string | null
          vo2max_lab: number | null
          vo2max_lab_abs: number | null
          vo2max_lab_date: string | null
          vt1_hr: number | null
          z2_ceiling_hr: number | null
        }
        Insert: {
          activity_level?: string | null
          allergies?: string | null
          avatar_path?: string | null
          blood_type?: string | null
          conditions?: string | null
          created_at?: string | null
          dob: string
          email?: string | null
          emergency_name?: string | null
          emergency_phone?: string | null
          full_name: string
          habitual_bedtime?: string | null
          height_cm: number
          hr_max?: number | null
          hr_max_is_default?: boolean
          hr_rest_base?: number | null
          id?: string
          notes?: string | null
          phone?: string | null
          sex?: string | null
          unit_distance?: string
          unit_energy?: string
          unit_height?: string
          unit_mass?: string
          unit_speed?: string
          unit_temp?: string
          unit_volume?: string
          updated_at?: string | null
          vo2max_lab?: number | null
          vo2max_lab_abs?: number | null
          vo2max_lab_date?: string | null
          vt1_hr?: number | null
          z2_ceiling_hr?: number | null
        }
        Update: {
          activity_level?: string | null
          allergies?: string | null
          avatar_path?: string | null
          blood_type?: string | null
          conditions?: string | null
          created_at?: string | null
          dob?: string
          email?: string | null
          emergency_name?: string | null
          emergency_phone?: string | null
          full_name?: string
          habitual_bedtime?: string | null
          height_cm?: number
          hr_max?: number | null
          hr_max_is_default?: boolean
          hr_rest_base?: number | null
          id?: string
          notes?: string | null
          phone?: string | null
          sex?: string | null
          unit_distance?: string
          unit_energy?: string
          unit_height?: string
          unit_mass?: string
          unit_speed?: string
          unit_temp?: string
          unit_volume?: string
          updated_at?: string | null
          vo2max_lab?: number | null
          vo2max_lab_abs?: number | null
          vo2max_lab_date?: string | null
          vt1_hr?: number | null
          z2_ceiling_hr?: number | null
        }
        Relationships: []
      }
      bilan_run: {
        Row: {
          completed_on: string
          created_at: string
          id: string
          period: string
        }
        Insert: {
          completed_on: string
          created_at?: string
          id?: string
          period: string
        }
        Update: {
          completed_on?: string
          created_at?: string
          id?: string
          period?: string
        }
        Relationships: []
      }
      body_mesh: {
        Row: {
          captured_on: string
          created_at: string
          depth_m: number | null
          face_count: number | null
          file_bytes: number | null
          height_m: number | null
          id: string
          notes: string | null
          original_name: string | null
          source: string
          storage_path: string
          vertex_count: number | null
          width_m: number | null
        }
        Insert: {
          captured_on: string
          created_at?: string
          depth_m?: number | null
          face_count?: number | null
          file_bytes?: number | null
          height_m?: number | null
          id?: string
          notes?: string | null
          original_name?: string | null
          source?: string
          storage_path: string
          vertex_count?: number | null
          width_m?: number | null
        }
        Update: {
          captured_on?: string
          created_at?: string
          depth_m?: number | null
          face_count?: number | null
          file_bytes?: number | null
          height_m?: number | null
          id?: string
          notes?: string | null
          original_name?: string | null
          source?: string
          storage_path?: string
          vertex_count?: number | null
          width_m?: number | null
        }
        Relationships: []
      }
      body_scan: {
        Row: {
          bone_mass_kg: number | null
          fat_arm_l_kg: number | null
          fat_arm_r_kg: number | null
          fat_leg_l_kg: number | null
          fat_leg_r_kg: number | null
          fat_mass_kg: number | null
          fat_pct: number | null
          fat_trunk_kg: number | null
          id: string
          measured_at: string
          muscle_arm_l_kg: number | null
          muscle_arm_r_kg: number | null
          muscle_leg_l_kg: number | null
          muscle_leg_r_kg: number | null
          muscle_mass_kg: number | null
          muscle_trunk_kg: number | null
          source: string
          water_pct: number | null
          weight_kg: number
        }
        Insert: {
          bone_mass_kg?: number | null
          fat_arm_l_kg?: number | null
          fat_arm_r_kg?: number | null
          fat_leg_l_kg?: number | null
          fat_leg_r_kg?: number | null
          fat_mass_kg?: number | null
          fat_pct?: number | null
          fat_trunk_kg?: number | null
          id?: string
          measured_at: string
          muscle_arm_l_kg?: number | null
          muscle_arm_r_kg?: number | null
          muscle_leg_l_kg?: number | null
          muscle_leg_r_kg?: number | null
          muscle_mass_kg?: number | null
          muscle_trunk_kg?: number | null
          source?: string
          water_pct?: number | null
          weight_kg: number
        }
        Update: {
          bone_mass_kg?: number | null
          fat_arm_l_kg?: number | null
          fat_arm_r_kg?: number | null
          fat_leg_l_kg?: number | null
          fat_leg_r_kg?: number | null
          fat_mass_kg?: number | null
          fat_pct?: number | null
          fat_trunk_kg?: number | null
          id?: string
          measured_at?: string
          muscle_arm_l_kg?: number | null
          muscle_arm_r_kg?: number | null
          muscle_leg_l_kg?: number | null
          muscle_leg_r_kg?: number | null
          muscle_mass_kg?: number | null
          muscle_trunk_kg?: number | null
          source?: string
          water_pct?: number | null
          weight_kg?: number
        }
        Relationships: []
      }
      circumference: {
        Row: {
          id: string
          measured_on: string
          site: string
          value_cm: number
        }
        Insert: {
          id?: string
          measured_on: string
          site: string
          value_cm: number
        }
        Update: {
          id?: string
          measured_on?: string
          site?: string
          value_cm?: number
        }
        Relationships: []
      }
      exercise_set: {
        Row: {
          equipment: string | null
          exercise: string
          id: string
          reps: number | null
          rir: number | null
          session_id: string | null
          set_no: number
          weight_kg: number | null
        }
        Insert: {
          equipment?: string | null
          exercise: string
          id?: string
          reps?: number | null
          rir?: number | null
          session_id?: string | null
          set_no: number
          weight_kg?: number | null
        }
        Update: {
          equipment?: string | null
          exercise?: string
          id?: string
          reps?: number | null
          rir?: number | null
          session_id?: string | null
          set_no?: number
          weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "exercise_set_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "training_session"
            referencedColumns: ["id"]
          },
        ]
      }
      goal: {
        Row: {
          active: boolean
          id: string
          label: string
          metric: string
          notes: string | null
          suggested_max: number | null
          suggested_min: number | null
          suggestion_basis: string | null
          target_max: number | null
          target_min: number | null
          unit: string | null
          updated_at: string
        }
        Insert: {
          active?: boolean
          id?: string
          label: string
          metric: string
          notes?: string | null
          suggested_max?: number | null
          suggested_min?: number | null
          suggestion_basis?: string | null
          target_max?: number | null
          target_min?: number | null
          unit?: string | null
          updated_at?: string
        }
        Update: {
          active?: boolean
          id?: string
          label?: string
          metric?: string
          notes?: string | null
          suggested_max?: number | null
          suggested_min?: number | null
          suggestion_basis?: string | null
          target_max?: number | null
          target_min?: number | null
          unit?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      health_daily: {
        Row: {
          measured_on: string
          metric: string
          samples: number | null
          sources: string[]
          value: number
        }
        Insert: {
          measured_on: string
          metric: string
          samples?: number | null
          sources?: string[]
          value: number
        }
        Update: {
          measured_on?: string
          metric?: string
          samples?: number | null
          sources?: string[]
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "health_daily_metric_fkey"
            columns: ["metric"]
            isOneToOne: false
            referencedRelation: "health_metric"
            referencedColumns: ["key"]
          },
        ]
      }
      health_metric: {
        Row: {
          agg: string
          category: string
          decimals: number
          key: string
          label: string
          note: string | null
          unit: string
        }
        Insert: {
          agg: string
          category: string
          decimals?: number
          key: string
          label: string
          note?: string | null
          unit?: string
        }
        Update: {
          agg?: string
          category?: string
          decimals?: number
          key?: string
          label?: string
          note?: string | null
          unit?: string
        }
        Relationships: []
      }
      health_workout: {
        Row: {
          activity: string
          avg_hr: number | null
          distance_km: number | null
          duration_min: number
          ended_at: string
          energy_kcal: number | null
          id: string
          max_hr: number | null
          source: string | null
          started_at: string
        }
        Insert: {
          activity: string
          avg_hr?: number | null
          distance_km?: number | null
          duration_min: number
          ended_at: string
          energy_kcal?: number | null
          id?: string
          max_hr?: number | null
          source?: string | null
          started_at: string
        }
        Update: {
          activity?: string
          avg_hr?: number | null
          distance_km?: number | null
          duration_min?: number
          ended_at?: string
          energy_kcal?: number | null
          id?: string
          max_hr?: number | null
          source?: string | null
          started_at?: string
        }
        Relationships: []
      }
      hockey_game: {
        Row: {
          calibre: string | null
          city: string | null
          id: string
          is_home: boolean | null
          league: string | null
          played_on: string
          score_away: number | null
          score_home: number | null
          season: string | null
          start_time: string | null
          surface: string | null
          team_away: string | null
          team_home: string | null
          venue: string | null
          video_url: string | null
          week_no: number | null
        }
        Insert: {
          calibre?: string | null
          city?: string | null
          id: string
          is_home?: boolean | null
          league?: string | null
          played_on: string
          score_away?: number | null
          score_home?: number | null
          season?: string | null
          start_time?: string | null
          surface?: string | null
          team_away?: string | null
          team_home?: string | null
          venue?: string | null
          video_url?: string | null
          week_no?: number | null
        }
        Update: {
          calibre?: string | null
          city?: string | null
          id?: string
          is_home?: boolean | null
          league?: string | null
          played_on?: string
          score_away?: number | null
          score_home?: number | null
          season?: string | null
          start_time?: string | null
          surface?: string | null
          team_away?: string | null
          team_home?: string | null
          venue?: string | null
          video_url?: string | null
          week_no?: number | null
        }
        Relationships: []
      }
      hockey_period: {
        Row: {
          clock_time: string | null
          duration_s: number | null
          game_id: string | null
          id: string
          label: string
          mpp_s: number | null
          score_away: number | null
          score_home: number | null
          seq: number
          yt_end_s: number | null
          yt_start_s: number | null
        }
        Insert: {
          clock_time?: string | null
          duration_s?: number | null
          game_id?: string | null
          id?: string
          label: string
          mpp_s?: number | null
          score_away?: number | null
          score_home?: number | null
          seq: number
          yt_end_s?: number | null
          yt_start_s?: number | null
        }
        Update: {
          clock_time?: string | null
          duration_s?: number | null
          game_id?: string | null
          id?: string
          label?: string
          mpp_s?: number | null
          score_away?: number | null
          score_home?: number | null
          seq?: number
          yt_end_s?: number | null
          yt_start_s?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "hockey_period_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "hockey_game"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hockey_period_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "v_hockey_game_summary"
            referencedColumns: ["id"]
          },
        ]
      }
      hockey_shift: {
        Row: {
          assists: number | null
          avg_speed_kmh: number | null
          blocks: number | null
          bodychecks: number | null
          calories: number | null
          distance_m: number | null
          duration_s: number | null
          end_time: string | null
          explosivity_index: number | null
          game_id: string | null
          giveaways: number | null
          goals: number | null
          highlight: boolean | null
          hits: number | null
          hr_amplitude: number | null
          hr_max: number | null
          hr_min: number | null
          ht_id: number | null
          id: string
          manpower: string | null
          max_speed_kmh: number | null
          observation: string | null
          passes_attempted: number | null
          passes_completed: number | null
          period_label: string | null
          pim_s: number | null
          plus_minus: number | null
          points: number | null
          rest_s: number | null
          shift_no: number | null
          sog: number | null
          start_time: string | null
          team_ga: number | null
          team_gf: number | null
          time_dz_s: number | null
          time_oz_s: number | null
          yt_end_s: number | null
          yt_start_s: number | null
        }
        Insert: {
          assists?: number | null
          avg_speed_kmh?: number | null
          blocks?: number | null
          bodychecks?: number | null
          calories?: number | null
          distance_m?: number | null
          duration_s?: number | null
          end_time?: string | null
          explosivity_index?: number | null
          game_id?: string | null
          giveaways?: number | null
          goals?: number | null
          highlight?: boolean | null
          hits?: number | null
          hr_amplitude?: number | null
          hr_max?: number | null
          hr_min?: number | null
          ht_id?: number | null
          id?: string
          manpower?: string | null
          max_speed_kmh?: number | null
          observation?: string | null
          passes_attempted?: number | null
          passes_completed?: number | null
          period_label?: string | null
          pim_s?: number | null
          plus_minus?: number | null
          points?: number | null
          rest_s?: number | null
          shift_no?: number | null
          sog?: number | null
          start_time?: string | null
          team_ga?: number | null
          team_gf?: number | null
          time_dz_s?: number | null
          time_oz_s?: number | null
          yt_end_s?: number | null
          yt_start_s?: number | null
        }
        Update: {
          assists?: number | null
          avg_speed_kmh?: number | null
          blocks?: number | null
          bodychecks?: number | null
          calories?: number | null
          distance_m?: number | null
          duration_s?: number | null
          end_time?: string | null
          explosivity_index?: number | null
          game_id?: string | null
          giveaways?: number | null
          goals?: number | null
          highlight?: boolean | null
          hits?: number | null
          hr_amplitude?: number | null
          hr_max?: number | null
          hr_min?: number | null
          ht_id?: number | null
          id?: string
          manpower?: string | null
          max_speed_kmh?: number | null
          observation?: string | null
          passes_attempted?: number | null
          passes_completed?: number | null
          period_label?: string | null
          pim_s?: number | null
          plus_minus?: number | null
          points?: number | null
          rest_s?: number | null
          shift_no?: number | null
          sog?: number | null
          start_time?: string | null
          team_ga?: number | null
          team_gf?: number | null
          time_dz_s?: number | null
          time_oz_s?: number | null
          yt_end_s?: number | null
          yt_start_s?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "hockey_shift_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "hockey_game"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hockey_shift_game_id_fkey"
            columns: ["game_id"]
            isOneToOne: false
            referencedRelation: "v_hockey_game_summary"
            referencedColumns: ["id"]
          },
        ]
      }
      hr_zone: {
        Row: {
          hr_max: number
          hr_min: number
          id: number
          purpose: string | null
          zone: string
        }
        Insert: {
          hr_max: number
          hr_min: number
          id?: number
          purpose?: string | null
          zone: string
        }
        Update: {
          hr_max?: number
          hr_min?: number
          id?: number
          purpose?: string | null
          zone?: string
        }
        Relationships: []
      }
      immunization: {
        Row: {
          administered_on: string | null
          antigen: string
          antigen_label: string
          created_at: string
          dose_ml: number | null
          dose_no: number | null
          id: string
          kind: string
          lot: string | null
          notes: string | null
          product: string | null
          provider: string | null
          route: string | null
          site: string | null
          uncertain: boolean
        }
        Insert: {
          administered_on?: string | null
          antigen: string
          antigen_label: string
          created_at?: string
          dose_ml?: number | null
          dose_no?: number | null
          id?: string
          kind?: string
          lot?: string | null
          notes?: string | null
          product?: string | null
          provider?: string | null
          route?: string | null
          site?: string | null
          uncertain?: boolean
        }
        Update: {
          administered_on?: string | null
          antigen?: string
          antigen_label?: string
          created_at?: string
          dose_ml?: number | null
          dose_no?: number | null
          id?: string
          kind?: string
          lot?: string | null
          notes?: string | null
          product?: string | null
          provider?: string | null
          route?: string | null
          site?: string | null
          uncertain?: boolean
        }
        Relationships: []
      }
      import_batch: {
        Row: {
          days_written: number
          export_date: string | null
          first_day: string | null
          id: string
          imported_at: string
          last_day: string | null
          notes: string | null
          provider: string
          records_seen: number
          skipped: Json
          unmapped: Json
        }
        Insert: {
          days_written?: number
          export_date?: string | null
          first_day?: string | null
          id?: string
          imported_at?: string
          last_day?: string | null
          notes?: string | null
          provider: string
          records_seen?: number
          skipped?: Json
          unmapped?: Json
        }
        Update: {
          days_written?: number
          export_date?: string | null
          first_day?: string | null
          id?: string
          imported_at?: string
          last_day?: string | null
          notes?: string | null
          provider?: string
          records_seen?: number
          skipped?: Json
          unmapped?: Json
        }
        Relationships: []
      }
      isometric_test: {
        Row: {
          attempt_no: number
          bodyweight_kg: number | null
          id: string
          impulse_100ms: number | null
          is_valid: boolean | null
          notes: string | null
          peak_force_n: number
          performed_at: string
          relative_force_pct: number | null
          rfd_100ms: number | null
          setup_id: string | null
          side: string
          test_duration_s: number | null
          test_type: string
          time_to_peak_s: number | null
          validity_flags: string[] | null
        }
        Insert: {
          attempt_no: number
          bodyweight_kg?: number | null
          id?: string
          impulse_100ms?: number | null
          is_valid?: boolean | null
          notes?: string | null
          peak_force_n: number
          performed_at: string
          relative_force_pct?: number | null
          rfd_100ms?: number | null
          setup_id?: string | null
          side: string
          test_duration_s?: number | null
          test_type: string
          time_to_peak_s?: number | null
          validity_flags?: string[] | null
        }
        Update: {
          attempt_no?: number
          bodyweight_kg?: number | null
          id?: string
          impulse_100ms?: number | null
          is_valid?: boolean | null
          notes?: string | null
          peak_force_n?: number
          performed_at?: string
          relative_force_pct?: number | null
          rfd_100ms?: number | null
          setup_id?: string | null
          side?: string
          test_duration_s?: number | null
          test_type?: string
          time_to_peak_s?: number | null
          validity_flags?: string[] | null
        }
        Relationships: [
          {
            foreignKeyName: "isometric_test_setup_id_fkey"
            columns: ["setup_id"]
            isOneToOne: false
            referencedRelation: "test_setup"
            referencedColumns: ["id"]
          },
        ]
      }
      jump_test: {
        Row: {
          attempts_cm: number[]
          best_cm: number | null
          id: string
          performed_at: string
          protocol: string
          source: string | null
        }
        Insert: {
          attempts_cm: number[]
          best_cm?: number | null
          id?: string
          performed_at: string
          protocol?: string
          source?: string | null
        }
        Update: {
          attempts_cm?: number[]
          best_cm?: number | null
          id?: string
          performed_at?: string
          protocol?: string
          source?: string | null
        }
        Relationships: []
      }
      lab_panel: {
        Row: {
          aerobic_test_id: string | null
          created_at: string
          drawn_on: string
          fasting: boolean | null
          id: string
          kind: string
          lab: string | null
          notes: string | null
          ordered_by: string | null
          original_name: string | null
          performed_by: string | null
          protocol: string | null
          storage_path: string | null
        }
        Insert: {
          aerobic_test_id?: string | null
          created_at?: string
          drawn_on: string
          fasting?: boolean | null
          id?: string
          kind?: string
          lab?: string | null
          notes?: string | null
          ordered_by?: string | null
          original_name?: string | null
          performed_by?: string | null
          protocol?: string | null
          storage_path?: string | null
        }
        Update: {
          aerobic_test_id?: string | null
          created_at?: string
          drawn_on?: string
          fasting?: boolean | null
          id?: string
          kind?: string
          lab?: string | null
          notes?: string | null
          ordered_by?: string | null
          original_name?: string | null
          performed_by?: string | null
          protocol?: string | null
          storage_path?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lab_panel_aerobic_test_id_fkey"
            columns: ["aerobic_test_id"]
            isOneToOne: false
            referencedRelation: "aerobic_test"
            referencedColumns: ["id"]
          },
        ]
      }
      marker: {
        Row: {
          category: string
          code: string
          description: string | null
          direction: string
          label: string
          optimal_high: number | null
          optimal_low: number | null
          panel_kind: string
          ref_high: number | null
          ref_low: number | null
          sort_order: number
          unit: string | null
        }
        Insert: {
          category: string
          code: string
          description?: string | null
          direction?: string
          label: string
          optimal_high?: number | null
          optimal_low?: number | null
          panel_kind?: string
          ref_high?: number | null
          ref_low?: number | null
          sort_order?: number
          unit?: string | null
        }
        Update: {
          category?: string
          code?: string
          description?: string | null
          direction?: string
          label?: string
          optimal_high?: number | null
          optimal_low?: number | null
          panel_kind?: string
          ref_high?: number | null
          ref_low?: number | null
          sort_order?: number
          unit?: string | null
        }
        Relationships: []
      }
      nutrition_daily: {
        Row: {
          carbs_g: number | null
          fat_g: number | null
          imported_fields: string[]
          kcal: number | null
          measured_on: string
          protein_g: number | null
          source: string | null
        }
        Insert: {
          carbs_g?: number | null
          fat_g?: number | null
          imported_fields?: string[]
          kcal?: number | null
          measured_on: string
          protein_g?: number | null
          source?: string | null
        }
        Update: {
          carbs_g?: number | null
          fat_g?: number | null
          imported_fields?: string[]
          kcal?: number | null
          measured_on?: string
          protein_g?: number | null
          source?: string | null
        }
        Relationships: []
      }
      panel_result: {
        Row: {
          code: string
          id: string
          lab_flag: string | null
          notes: string | null
          panel_id: string
          ref_high: number | null
          ref_low: number | null
          unit: string | null
          value: number
        }
        Insert: {
          code: string
          id?: string
          lab_flag?: string | null
          notes?: string | null
          panel_id: string
          ref_high?: number | null
          ref_low?: number | null
          unit?: string | null
          value: number
        }
        Update: {
          code?: string
          id?: string
          lab_flag?: string | null
          notes?: string | null
          panel_id?: string
          ref_high?: number | null
          ref_low?: number | null
          unit?: string | null
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "biomarker_result_code_fkey"
            columns: ["code"]
            isOneToOne: false
            referencedRelation: "marker"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "biomarker_result_panel_id_fkey"
            columns: ["panel_id"]
            isOneToOne: false
            referencedRelation: "lab_panel"
            referencedColumns: ["id"]
          },
        ]
      }
      prescription: {
        Row: {
          category: string | null
          created_at: string
          drug: string
          form: string | null
          id: string
          indication: string | null
          notes: string | null
          pharmacy: string | null
          prescribed_on: string | null
          prescriber: string | null
          started_on: string | null
          status: string
          stopped_on: string | null
          strength: string | null
        }
        Insert: {
          category?: string | null
          created_at?: string
          drug: string
          form?: string | null
          id?: string
          indication?: string | null
          notes?: string | null
          pharmacy?: string | null
          prescribed_on?: string | null
          prescriber?: string | null
          started_on?: string | null
          status?: string
          stopped_on?: string | null
          strength?: string | null
        }
        Update: {
          category?: string | null
          created_at?: string
          drug?: string
          form?: string | null
          id?: string
          indication?: string | null
          notes?: string | null
          pharmacy?: string | null
          prescribed_on?: string | null
          prescriber?: string | null
          started_on?: string | null
          status?: string
          stopped_on?: string | null
          strength?: string | null
        }
        Relationships: []
      }
      recovery_log: {
        Row: {
          created_at: string
          hypervolt: boolean | null
          hypervolt_at: string | null
          hypervolt_min: number | null
          mobility_min: number | null
          notes: string | null
          pbm_at: string | null
          pbm_distance_cm: number | null
          pbm_min: number | null
          pbm_target: string | null
          performed_on: string
          sauna_at: string | null
          sauna_min: number | null
          sauna_rounds: number | null
          sauna_temp_c: number | null
          spa_at: string | null
          spa_min: number | null
          spa_temp_c: number | null
        }
        Insert: {
          created_at?: string
          hypervolt?: boolean | null
          hypervolt_at?: string | null
          hypervolt_min?: number | null
          mobility_min?: number | null
          notes?: string | null
          pbm_at?: string | null
          pbm_distance_cm?: number | null
          pbm_min?: number | null
          pbm_target?: string | null
          performed_on: string
          sauna_at?: string | null
          sauna_min?: number | null
          sauna_rounds?: number | null
          sauna_temp_c?: number | null
          spa_at?: string | null
          spa_min?: number | null
          spa_temp_c?: number | null
        }
        Update: {
          created_at?: string
          hypervolt?: boolean | null
          hypervolt_at?: string | null
          hypervolt_min?: number | null
          mobility_min?: number | null
          notes?: string | null
          pbm_at?: string | null
          pbm_distance_cm?: number | null
          pbm_min?: number | null
          pbm_target?: string | null
          performed_on?: string
          sauna_at?: string | null
          sauna_min?: number | null
          sauna_rounds?: number | null
          sauna_temp_c?: number | null
          spa_at?: string | null
          spa_min?: number | null
          spa_temp_c?: number | null
        }
        Relationships: []
      }
      recovery_preset: {
        Row: {
          active: boolean
          distance_cm: number | null
          duration_min: number | null
          id: string
          label: string
          modality: string
          target: string | null
          temp_c: number | null
        }
        Insert: {
          active?: boolean
          distance_cm?: number | null
          duration_min?: number | null
          id?: string
          label: string
          modality: string
          target?: string | null
          temp_c?: number | null
        }
        Update: {
          active?: boolean
          distance_cm?: number | null
          duration_min?: number | null
          id?: string
          label?: string
          modality?: string
          target?: string | null
          temp_c?: number | null
        }
        Relationships: []
      }
      sleep_night: {
        Row: {
          awake_min: number
          bedtime_hour: number | null
          core_min: number
          deep_min: number
          in_bed_min: number
          night_on: string
          rem_min: number
          segments: number
          source: string | null
          total_min: number
          wake_hour: number | null
        }
        Insert: {
          awake_min?: number
          bedtime_hour?: number | null
          core_min?: number
          deep_min?: number
          in_bed_min?: number
          night_on: string
          rem_min?: number
          segments?: number
          source?: string | null
          total_min: number
          wake_hour?: number | null
        }
        Update: {
          awake_min?: number
          bedtime_hour?: number | null
          core_min?: number
          deep_min?: number
          in_bed_min?: number
          night_on?: string
          rem_min?: number
          segments?: number
          source?: string | null
          total_min?: number
          wake_hour?: number | null
        }
        Relationships: []
      }
      supplement_log: {
        Row: {
          dose: number | null
          id: string
          item: string
          taken_on: string
          time_of_day: string | null
          unit: string | null
        }
        Insert: {
          dose?: number | null
          id?: string
          item: string
          taken_on: string
          time_of_day?: string | null
          unit?: string | null
        }
        Update: {
          dose?: number | null
          id?: string
          item?: string
          taken_on?: string
          time_of_day?: string | null
          unit?: string | null
        }
        Relationships: []
      }
      test_setup: {
        Row: {
          active: boolean | null
          anchor_height: string | null
          cable_length: string | null
          created_at: string | null
          foot_position: string | null
          id: string
          joint_angles: string | null
          label: string
          photo_url: string | null
          test_type: string
        }
        Insert: {
          active?: boolean | null
          anchor_height?: string | null
          cable_length?: string | null
          created_at?: string | null
          foot_position?: string | null
          id?: string
          joint_angles?: string | null
          label: string
          photo_url?: string | null
          test_type: string
        }
        Update: {
          active?: boolean | null
          anchor_height?: string | null
          cable_length?: string | null
          created_at?: string | null
          foot_position?: string | null
          id?: string
          joint_angles?: string | null
          label?: string
          photo_url?: string | null
          test_type?: string
        }
        Relationships: []
      }
      training_session: {
        Row: {
          calendar_uid: string | null
          completed: boolean | null
          duration_min: number | null
          id: string
          location: string | null
          modality: string
          notes: string | null
          performed_at: string
          rir_target: number | null
          rpe: number | null
          split: string | null
          volume_load: number | null
        }
        Insert: {
          calendar_uid?: string | null
          completed?: boolean | null
          duration_min?: number | null
          id?: string
          location?: string | null
          modality: string
          notes?: string | null
          performed_at: string
          rir_target?: number | null
          rpe?: number | null
          split?: string | null
          volume_load?: number | null
        }
        Update: {
          calendar_uid?: string | null
          completed?: boolean | null
          duration_min?: number | null
          id?: string
          location?: string | null
          modality?: string
          notes?: string | null
          performed_at?: string
          rir_target?: number | null
          rpe?: number | null
          split?: string | null
          volume_load?: number | null
        }
        Relationships: []
      }
      vitals_daily: {
        Row: {
          bp_diastolic: number | null
          bp_systolic: number | null
          deep_sleep_min: number | null
          hrv_rmssd: number | null
          hrv_sdnn: number | null
          hydration_ml: number | null
          illness: boolean
          imported_fields: string[]
          measured_on: string
          recovery_pct: number | null
          rem_sleep_min: number | null
          respiratory_rate: number | null
          rhr: number | null
          sleep_score: number | null
          sleep_total_min: number | null
          source: string | null
          spo2_pct: number | null
          steps: number | null
        }
        Insert: {
          bp_diastolic?: number | null
          bp_systolic?: number | null
          deep_sleep_min?: number | null
          hrv_rmssd?: number | null
          hrv_sdnn?: number | null
          hydration_ml?: number | null
          illness?: boolean
          imported_fields?: string[]
          measured_on: string
          recovery_pct?: number | null
          rem_sleep_min?: number | null
          respiratory_rate?: number | null
          rhr?: number | null
          sleep_score?: number | null
          sleep_total_min?: number | null
          source?: string | null
          spo2_pct?: number | null
          steps?: number | null
        }
        Update: {
          bp_diastolic?: number | null
          bp_systolic?: number | null
          deep_sleep_min?: number | null
          hrv_rmssd?: number | null
          hrv_sdnn?: number | null
          hydration_ml?: number | null
          illness?: boolean
          imported_fields?: string[]
          measured_on?: string
          recovery_pct?: number | null
          rem_sleep_min?: number | null
          respiratory_rate?: number | null
          rhr?: number | null
          sleep_score?: number | null
          sleep_total_min?: number | null
          source?: string | null
          spo2_pct?: number | null
          steps?: number | null
        }
        Relationships: []
      }
      wellbeing_entry: {
        Row: {
          created_at: string
          measured_on: string
          notes: string | null
          who5_q1: number
          who5_q2: number
          who5_q3: number
          who5_q4: number
          who5_q5: number
          who5_score: number
        }
        Insert: {
          created_at?: string
          measured_on: string
          notes?: string | null
          who5_q1: number
          who5_q2: number
          who5_q3: number
          who5_q4: number
          who5_q5: number
          who5_score: number
        }
        Update: {
          created_at?: string
          measured_on?: string
          notes?: string | null
          who5_q1?: number
          who5_q2?: number
          who5_q3?: number
          who5_q4?: number
          who5_q5?: number
          who5_score?: number
        }
        Relationships: []
      }
      withings_connection: {
        Row: {
          access_token: string
          connected_at: string
          expires_at: string
          id: number
          last_measure_on: string | null
          last_sync_at: string | null
          refresh_token: string
          scope: string | null
          unknown_types: Json
          withings_user: string
        }
        Insert: {
          access_token: string
          connected_at?: string
          expires_at: string
          id?: number
          last_measure_on?: string | null
          last_sync_at?: string | null
          refresh_token: string
          scope?: string | null
          unknown_types?: Json
          withings_user: string
        }
        Update: {
          access_token?: string
          connected_at?: string
          expires_at?: string
          id?: number
          last_measure_on?: string | null
          last_sync_at?: string | null
          refresh_token?: string
          scope?: string | null
          unknown_types?: Json
          withings_user?: string
        }
        Relationships: []
      }
      zozo_scan: {
        Row: {
          ankle_l_cm: number | null
          ankle_r_cm: number | null
          bmi: number | null
          body_fat_pct: number | null
          calf_l_cm: number | null
          calf_r_cm: number | null
          chest_cm: number | null
          created_at: string
          forearm_l_cm: number | null
          forearm_r_cm: number | null
          height_cm: number | null
          hips_cm: number | null
          lower_waist_cm: number | null
          measured_at: string
          neck_cm: number | null
          shoulders_cm: number | null
          thigh_l_cm: number | null
          thigh_r_cm: number | null
          upper_arm_l_cm: number | null
          upper_arm_r_cm: number | null
          upper_waist_cm: number | null
          weight_kg: number | null
        }
        Insert: {
          ankle_l_cm?: number | null
          ankle_r_cm?: number | null
          bmi?: number | null
          body_fat_pct?: number | null
          calf_l_cm?: number | null
          calf_r_cm?: number | null
          chest_cm?: number | null
          created_at?: string
          forearm_l_cm?: number | null
          forearm_r_cm?: number | null
          height_cm?: number | null
          hips_cm?: number | null
          lower_waist_cm?: number | null
          measured_at: string
          neck_cm?: number | null
          shoulders_cm?: number | null
          thigh_l_cm?: number | null
          thigh_r_cm?: number | null
          upper_arm_l_cm?: number | null
          upper_arm_r_cm?: number | null
          upper_waist_cm?: number | null
          weight_kg?: number | null
        }
        Update: {
          ankle_l_cm?: number | null
          ankle_r_cm?: number | null
          bmi?: number | null
          body_fat_pct?: number | null
          calf_l_cm?: number | null
          calf_r_cm?: number | null
          chest_cm?: number | null
          created_at?: string
          forearm_l_cm?: number | null
          forearm_r_cm?: number | null
          height_cm?: number | null
          hips_cm?: number | null
          lower_waist_cm?: number | null
          measured_at?: string
          neck_cm?: number | null
          shoulders_cm?: number | null
          thigh_l_cm?: number | null
          thigh_r_cm?: number | null
          upper_arm_l_cm?: number | null
          upper_arm_r_cm?: number | null
          upper_waist_cm?: number | null
          weight_kg?: number | null
        }
        Relationships: []
      }
    }
    Views: {
      v_body_scan_7d: {
        Row: {
          fat_mass_7d_kg: number | null
          fat_pct_7d: number | null
          measured_at: string | null
          muscle_mass_7d_kg: number | null
          weight_7d_kg: number | null
          weight_raw_kg: number | null
        }
        Relationships: []
      }
      v_hockey_game_summary: {
        Row: {
          a_: number | null
          avg_shift_s: number | null
          bs: number | null
          distance_avg_m: number | null
          distance_total_m: number | null
          dz_s: number | null
          explosivity_avg: number | null
          g_: number | null
          gv: number | null
          hits: number | null
          hr_max_avg: number | null
          hr_min_avg: number | null
          ice_share: number | null
          id: string | null
          kcal_per_shift: number | null
          kcal_total: number | null
          longest_shift_s: number | null
          oz_s: number | null
          p_: number | null
          passes: number | null
          pim_s: number | null
          played_on: string | null
          plus_minus: number | null
          psc: number | null
          rest_avg_s: number | null
          rest_total_s: number | null
          shift_count: number | null
          shortest_shift_s: number | null
          sog: number | null
          toi_s: number | null
          vmax_avg: number | null
          week_no: number | null
        }
        Relationships: []
      }
      v_hockey_season_summary: {
        Row: {
          a_: number | null
          avg_shift_s: number | null
          bs: number | null
          calibre: string | null
          distance_avg_m: number | null
          distance_total_m: number | null
          explosivity_avg: number | null
          g_: number | null
          games: number | null
          gv: number | null
          hits: number | null
          kcal_total: number | null
          p_: number | null
          pass_pct: number | null
          passes: number | null
          pim_s: number | null
          plus_minus: number | null
          psc: number | null
          season: string | null
          shift_count: number | null
          sog: number | null
          toi_avg_s: number | null
          toi_s: number | null
          vmax_avg: number | null
        }
        Relationships: []
      }
    }
    Functions: {
      apply_imported_nutrition: {
        Args: { p_rows: Json }
        Returns: {
          skipped: number
          written: number
        }[]
      }
      apply_imported_vital: {
        Args: { p_day: string; p_field: string; p_value: number }
        Returns: boolean
      }
      apply_imported_vitals: {
        Args: { p_rows: Json }
        Returns: {
          skipped: number
          written: number
        }[]
      }
      array_max_numeric: { Args: { arr: number[] }; Returns: number }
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
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {},
  },
} as const

