
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "calendar_links": {
                  Row: {
                    "colour": string,"created_at": string,"hidden": boolean,"id": string,"last_attempt_at": string | null,"last_error": string | null,"last_success_at": string | null,"name": string,"url_encrypted": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "colour": string,"created_at"?: string,"hidden"?: boolean,"id"?: string,"last_attempt_at"?: string | null,"last_error"?: string | null,"last_success_at"?: string | null,"name": string,"url_encrypted": string,"user_id"?: string
                  }
                  Update: {
                    "colour"?: string,"created_at"?: string,"hidden"?: boolean,"id"?: string,"last_attempt_at"?: string | null,"last_error"?: string | null,"last_success_at"?: string | null,"name"?: string,"url_encrypted"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"categories": {
                  Row: {
                    "colour": string,"created_at": string,"id": string,"name": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "colour": string,"created_at"?: string,"id"?: string,"name": string,"user_id"?: string
                  }
                  Update: {
                    "colour"?: string,"created_at"?: string,"id"?: string,"name"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"events": {
                  Row: {
                    "all_day": boolean,"created_at": string,"ends_at": string,"id": string,"location": string,"notes": string,"repeat": string,"repeat_until": string | null,"skipped_dates": (string)[],"starts_at": string,"time_zone": string,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "all_day"?: boolean,"created_at"?: string,"ends_at": string,"id"?: string,"location"?: string,"notes"?: string,"repeat"?: string,"repeat_until"?: string | null,"skipped_dates"?: (string)[],"starts_at": string,"time_zone"?: string,"title": string,"user_id"?: string
                  }
                  Update: {
                    "all_day"?: boolean,"created_at"?: string,"ends_at"?: string,"id"?: string,"location"?: string,"notes"?: string,"repeat"?: string,"repeat_until"?: string | null,"skipped_dates"?: (string)[],"starts_at"?: string,"time_zone"?: string,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"external_events": {
                  Row: {
                    "calendar_link_id": string,"end_date": string,"ends_at": string | null,"id": string,"location": string,"start_date": string,"starts_at": string | null,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "calendar_link_id": string,"end_date": string,"ends_at"?: string | null,"id"?: string,"location"?: string,"start_date": string,"starts_at"?: string | null,"title": string,"user_id"?: string
                  }
                  Update: {
                    "calendar_link_id"?: string,"end_date"?: string,"ends_at"?: string | null,"id"?: string,"location"?: string,"start_date"?: string,"starts_at"?: string | null,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "external_events_user_id_calendar_link_id_fkey"
      columns: ["user_id","calendar_link_id"]
isOneToOne: false
      referencedRelation: "calendar_links"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"feed_tokens": {
                  Row: {
                    "created_at": string,"token_encrypted": string,"token_hash": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"token_encrypted": string,"token_hash": string,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"token_encrypted"?: string,"token_hash"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"goal_transactions": {
                  Row: {
                    "amount_pence": number,"completion_id": string | null,"created_at": string,"date": string,"goal_id": string,"id": string,"note": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_pence": number,"completion_id"?: string | null,"created_at"?: string,"date": string,"goal_id": string,"id"?: string,"note"?: string,"user_id"?: string
                  }
                  Update: {
                    "amount_pence"?: number,"completion_id"?: string | null,"created_at"?: string,"date"?: string,"goal_id"?: string,"id"?: string,"note"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "goal_transactions_user_id_completion_id_fkey"
      columns: ["user_id","completion_id"]
isOneToOne: false
      referencedRelation: "task_completions"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "goal_transactions_user_id_goal_id_fkey"
      columns: ["user_id","goal_id"]
isOneToOne: false
      referencedRelation: "goal_balances"
      referencedColumns: ["user_id","goal_id"]
    },{
      foreignKeyName: "goal_transactions_user_id_goal_id_fkey"
      columns: ["user_id","goal_id"]
isOneToOne: false
      referencedRelation: "goals"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"goals": {
                  Row: {
                    "created_at": string,"id": string,"name": string,"target_date": string | null,"target_pence": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"id"?: string,"name": string,"target_date"?: string | null,"target_pence": number,"user_id"?: string
                  }
                  Update: {
                    "created_at"?: string,"id"?: string,"name"?: string,"target_date"?: string | null,"target_pence"?: number,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"task_completions": {
                  Row: {
                    "completed_at": string,"id": string,"occurrence_date": string | null,"task_id": string | null,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "completed_at"?: string,"id"?: string,"occurrence_date"?: string | null,"task_id"?: string | null,"title": string,"user_id"?: string
                  }
                  Update: {
                    "completed_at"?: string,"id"?: string,"occurrence_date"?: string | null,"task_id"?: string | null,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "task_completions_user_id_task_id_fkey"
      columns: ["user_id","task_id"]
isOneToOne: false
      referencedRelation: "tasks"
      referencedColumns: ["user_id","id"]
    }
                  ]
                },"tasks": {
                  Row: {
                    "amount_pence": number | null,"category_id": string | null,"completed_at": string | null,"created_at": string,"due_date": string | null,"due_time": string | null,"goal_id": string | null,"id": string,"notes": string,"priority": number,"repeat": string,"repeat_day": number | null,"title": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount_pence"?: number | null,"category_id"?: string | null,"completed_at"?: string | null,"created_at"?: string,"due_date"?: string | null,"due_time"?: string | null,"goal_id"?: string | null,"id"?: string,"notes"?: string,"priority"?: number,"repeat"?: string,"repeat_day"?: number | null,"title": string,"user_id"?: string
                  }
                  Update: {
                    "amount_pence"?: number | null,"category_id"?: string | null,"completed_at"?: string | null,"created_at"?: string,"due_date"?: string | null,"due_time"?: string | null,"goal_id"?: string | null,"id"?: string,"notes"?: string,"priority"?: number,"repeat"?: string,"repeat_day"?: number | null,"title"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "tasks_user_id_category_id_fkey"
      columns: ["user_id","category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["user_id","id"]
    },{
      foreignKeyName: "tasks_user_id_goal_id_fkey"
      columns: ["user_id","goal_id"]
isOneToOne: false
      referencedRelation: "goal_balances"
      referencedColumns: ["user_id","goal_id"]
    },{
      foreignKeyName: "tasks_user_id_goal_id_fkey"
      columns: ["user_id","goal_id"]
isOneToOne: false
      referencedRelation: "goals"
      referencedColumns: ["user_id","id"]
    }
                  ]
                }
          }
          Views: {
            "goal_balances": {
                  Row: {
                    "balance_pence": number,"goal_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "complete_task":
{ Args: { "p_next": string,"p_occurrence": string,"p_task": string }; Returns: string
                           },
"feed_items":
{ Args: { "p_token": string }; Returns: Json
                           },
"replace_external_events":
{ Args: { "p_events": Json,"p_link": string }; Returns: undefined
                           },
"undo_completion":
{ Args: { "p_completion": string,"p_remove_deposit": boolean }; Returns: undefined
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

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            
          }
        }
} as const
