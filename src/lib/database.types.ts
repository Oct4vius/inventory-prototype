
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
            "ai_questions": {
                  Row: {
                    "asked_at": string,"id": string,"question": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "asked_at"?: string,"id"?: string,"question": string,"user_id"?: string
                  }
                  Update: {
                    "asked_at"?: string,"id"?: string,"question"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"inventory": {
                  Row: {
                    "as_of": string,"on_hand": number,"sku": string
                  }
                  ComputedFields: never
                  Insert: {
                    "as_of": string,"on_hand": number,"sku": string
                  }
                  Update: {
                    "as_of"?: string,"on_hand"?: number,"sku"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "inventory_sku_fkey"
      columns: ["sku"]
isOneToOne: true
      referencedRelation: "products"
      referencedColumns: ["sku"]
    },{
      foreignKeyName: "inventory_sku_fkey"
      columns: ["sku"]
isOneToOne: true
      referencedRelation: "v_product_demand"
      referencedColumns: ["sku"]
    }
                  ]
                },"product_suppliers": {
                  Row: {
                    "lead_time_days": number,"moq": number,"sku": string,"supplier_code": string,"unit_cost": number
                  }
                  ComputedFields: never
                  Insert: {
                    "lead_time_days": number,"moq": number,"sku": string,"supplier_code": string,"unit_cost": number
                  }
                  Update: {
                    "lead_time_days"?: number,"moq"?: number,"sku"?: string,"supplier_code"?: string,"unit_cost"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "product_suppliers_sku_fkey"
      columns: ["sku"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["sku"]
    },{
      foreignKeyName: "product_suppliers_sku_fkey"
      columns: ["sku"]
isOneToOne: false
      referencedRelation: "v_product_demand"
      referencedColumns: ["sku"]
    },{
      foreignKeyName: "product_suppliers_supplier_code_fkey"
      columns: ["supplier_code"]
isOneToOne: false
      referencedRelation: "suppliers"
      referencedColumns: ["code"]
    },{
      foreignKeyName: "product_suppliers_supplier_code_fkey"
      columns: ["supplier_code"]
isOneToOne: false
      referencedRelation: "v_supplier_po_stats"
      referencedColumns: ["supplier_code"]
    }
                  ]
                },"products": {
                  Row: {
                    "category": string,"name": string,"sku": string,"unit_cost": number,"unit_price": number
                  }
                  ComputedFields: never
                  Insert: {
                    "category": string,"name": string,"sku": string,"unit_cost": number,"unit_price": number
                  }
                  Update: {
                    "category"?: string,"name"?: string,"sku"?: string,"unit_cost"?: number,"unit_price"?: number
                  }
                  Relationships: [
                    
                  ]
                },"purchase_orders": {
                  Row: {
                    "expected_at": string,"ordered_at": string,"po_number": string,"qty": number,"received_at": string | null,"sku": string,"status": Database["public"]['Enums']["po_status"],"supplier_code": string,"unit_cost": number
                  }
                  ComputedFields: never
                  Insert: {
                    "expected_at": string,"ordered_at": string,"po_number": string,"qty": number,"received_at"?: string | null,"sku": string,"status": Database["public"]['Enums']["po_status"],"supplier_code": string,"unit_cost": number
                  }
                  Update: {
                    "expected_at"?: string,"ordered_at"?: string,"po_number"?: string,"qty"?: number,"received_at"?: string | null,"sku"?: string,"status"?: Database["public"]['Enums']["po_status"],"supplier_code"?: string,"unit_cost"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "purchase_orders_sku_supplier_code_fkey"
      columns: ["sku","supplier_code"]
isOneToOne: false
      referencedRelation: "product_suppliers"
      referencedColumns: ["sku","supplier_code"]
    }
                  ]
                },"sales_daily": {
                  Row: {
                    "channel": Database["public"]['Enums']["sales_channel"],"sale_date": string,"sku": string,"units": number
                  }
                  ComputedFields: never
                  Insert: {
                    "channel": Database["public"]['Enums']["sales_channel"],"sale_date": string,"sku": string,"units": number
                  }
                  Update: {
                    "channel"?: Database["public"]['Enums']["sales_channel"],"sale_date"?: string,"sku"?: string,"units"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "sales_daily_sku_fkey"
      columns: ["sku"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["sku"]
    },{
      foreignKeyName: "sales_daily_sku_fkey"
      columns: ["sku"]
isOneToOne: false
      referencedRelation: "v_product_demand"
      referencedColumns: ["sku"]
    }
                  ]
                },"suppliers": {
                  Row: {
                    "code": string,"country": string,"name": string,"payment_terms_days": number
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"country": string,"name": string,"payment_terms_days": number
                  }
                  Update: {
                    "code"?: string,"country"?: string,"name"?: string,"payment_terms_days"?: number
                  }
                  Relationships: [
                    
                  ]
                }
          }
          Views: {
            "v_as_of": {
                  Row: {
                    "as_of": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"v_product_demand": {
                  Row: {
                    "daily_sd_90d": number | null,"first_sale_date": string | null,"sku": string,"units_28d": number | null,"units_365d": number | null,"units_90d": number | null,"units_90d_year_ago": number | null,"web_units_365d": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"v_sales_weekly": {
                  Row: {
                    "retail_units": number | null,"sku": string,"web_units": number | null,"week_start": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "sales_daily_sku_fkey"
      columns: ["sku"]
isOneToOne: false
      referencedRelation: "products"
      referencedColumns: ["sku"]
    },{
      foreignKeyName: "sales_daily_sku_fkey"
      columns: ["sku"]
isOneToOne: false
      referencedRelation: "v_product_demand"
      referencedColumns: ["sku"]
    }
                  ]
                },"v_supplier_po_stats": {
                  Row: {
                    "avg_days_late": number | null,"country": string,"delay_sd_days": number | null,"name": string,"on_time_count": number | null,"open_count": number | null,"open_late_count": number | null,"payment_terms_days": number,"received_count": number | null,"supplier_code": string
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "reserve_question":
{ Args: { "max_questions": number,"question": string,"window_minutes": number }; Returns: (string)[]
                           }
          }
          Enums: {
            "po_status": "open"|"received"|"cancelled","sales_channel": "retail"|"web"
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
            "po_status": ["open", "received", "cancelled"],"sales_channel": ["retail", "web"]
          }
        }
} as const
