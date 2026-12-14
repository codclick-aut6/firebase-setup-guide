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
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      campanhas_investimentos: {
        Row: {
          created_at: string
          custo_brindes: number
          data_fim: string
          data_inicio: string
          id: string
          updated_at: string
          utm_campaign: string
          valor_investido: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          custo_brindes?: number
          data_fim: string
          data_inicio: string
          id?: string
          updated_at?: string
          utm_campaign: string
          valor_investido?: number
        }
        Update: {
          created_at?: string
          custo_brindes?: number
          data_fim?: string
          data_inicio?: string
          id?: string
          updated_at?: string
          utm_campaign?: string
          valor_investido?: number
        }
        Relationships: []
      }
      categories: {
        Row: {
          columns_mobile: number | null
          created_at: string
          id: string
          is_popular_category: boolean
          name: string
          order: number
          paused: boolean
          show_in_category_nav: boolean
          size_template_id: string | null
          updated_at: string
          visible: boolean
        }
        ComputedFields: never
        Insert: {
          columns_mobile?: number | null
          created_at?: string
          id: string
          is_popular_category?: boolean
          name: string
          order?: number
          paused?: boolean
          show_in_category_nav?: boolean
          size_template_id?: string | null
          updated_at?: string
          visible?: boolean
        }
        Update: {
          columns_mobile?: number | null
          created_at?: string
          id?: string
          is_popular_category?: boolean
          name?: string
          order?: number
          paused?: boolean
          show_in_category_nav?: boolean
          size_template_id?: string | null
          updated_at?: string
          visible?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "categories_size_template_id_fkey"
            columns: ["size_template_id"]
            isOneToOne: false
            referencedRelation: "size_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      ceps_especiais: {
        Row: {
          cep: string | null
          created_at: string
          id: number
          valor: number | null
        }
        ComputedFields: never
        Insert: {
          cep?: string | null
          created_at?: string
          id?: number
          valor?: number | null
        }
        Update: {
          cep?: string | null
          created_at?: string
          id?: number
          valor?: number | null
        }
        Relationships: []
      }
      checkout_events: {
        Row: {
          cart_total: number | null
          cidade: string | null
          created_at: string
          cupom_id: string | null
          cupom_name: string | null
          discount_value: number | null
          event_type: string
          id: string
          session_id: string | null
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
          visitor_id: string | null
        }
        ComputedFields: never
        Insert: {
          cart_total?: number | null
          cidade?: string | null
          created_at?: string
          cupom_id?: string | null
          cupom_name?: string | null
          discount_value?: number | null
          event_type: string
          id?: string
          session_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          visitor_id?: string | null
        }
        Update: {
          cart_total?: number | null
          cidade?: string | null
          created_at?: string
          cupom_id?: string | null
          cupom_name?: string | null
          discount_value?: number | null
          event_type?: string
          id?: string
          session_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          visitor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fk_checkout_events_cupom"
            columns: ["cupom_id"]
            isOneToOne: false
            referencedRelation: "cupons"
            referencedColumns: ["id"]
          },
        ]
      }
      configuracoes: {
        Row: {
          chave: string
          created_at: string | null
          empresa_id: string | null
          id: string
          updated_at: string | null
          valor: string | null
        }
        ComputedFields: never
        Insert: {
          chave: string
          created_at?: string | null
          empresa_id?: string | null
          id?: string
          updated_at?: string | null
          valor?: string | null
        }
        Update: {
          chave?: string
          created_at?: string | null
          empresa_id?: string | null
          id?: string
          updated_at?: string | null
          valor?: string | null
        }
        Relationships: []
      }
      coupon_lifetime_redemptions: {
        Row: {
          coupon_code: string
          created_at: string
          order_id: string
          phone_key: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          coupon_code: string
          created_at?: string
          order_id: string
          phone_key: string
          user_id: string
        }
        Update: {
          coupon_code?: string
          created_at?: string
          order_id?: string
          phone_key?: string
          user_id?: string
        }
        Relationships: []
      }
      cupons: {
        Row: {
          ativo: boolean | null
          criado_em: string | null
          data_fim: string
          data_inicio: string
          descricao: string | null
          id: string
          limite_uso: number | null
          nome: string
          origem: string | null
          primeira_compra_apenas: boolean | null
          produto_brinde: Json | null
          produtos_requeridos: Json | null
          tipo: string
          usos: number | null
          usos_por_usuario: number | null
          utm_campaign: string | null
          validade_apos_ultima_compra_dias: number | null
          valor: number
          valor_minimo_pedido: number | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean | null
          criado_em?: string | null
          data_fim: string
          data_inicio: string
          descricao?: string | null
          id?: string
          limite_uso?: number | null
          nome: string
          origem?: string | null
          primeira_compra_apenas?: boolean | null
          produto_brinde?: Json | null
          produtos_requeridos?: Json | null
          tipo: string
          usos?: number | null
          usos_por_usuario?: number | null
          utm_campaign?: string | null
          validade_apos_ultima_compra_dias?: number | null
          valor: number
          valor_minimo_pedido?: number | null
        }
        Update: {
          ativo?: boolean | null
          criado_em?: string | null
          data_fim?: string
          data_inicio?: string
          descricao?: string | null
          id?: string
          limite_uso?: number | null
          nome?: string
          origem?: string | null
          primeira_compra_apenas?: boolean | null
          produto_brinde?: Json | null
          produtos_requeridos?: Json | null
          tipo?: string
          usos?: number | null
          usos_por_usuario?: number | null
          utm_campaign?: string | null
          validade_apos_ultima_compra_dias?: number | null
          valor?: number
          valor_minimo_pedido?: number | null
        }
        Relationships: []
      }
      cupons_usos: {
        Row: {
          cupom_id: string | null
          data_uso: string | null
          id: string
          pedido_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          cupom_id?: string | null
          data_uso?: string | null
          id?: string
          pedido_id?: string | null
          user_id?: string | null
        }
        Update: {
          cupom_id?: string | null
          data_uso?: string | null
          id?: string
          pedido_id?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "cupons_usos_cupom_id_fkey"
            columns: ["cupom_id"]
            isOneToOne: false
            referencedRelation: "cupons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cupons_usos_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "users"
            referencedColumns: ["id"]
          },
        ]
      }
      customer_data: {
        Row: {
          cep: string | null
          city: string | null
          complement: string | null
          created_at: string
          id: string
          name: string
          neighborhood: string | null
          number: string | null
          phone: string
          state: string | null
          street: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          cep?: string | null
          city?: string | null
          complement?: string | null
          created_at?: string
          id?: string
          name: string
          neighborhood?: string | null
          number?: string | null
          phone: string
          state?: string | null
          street?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          cep?: string | null
          city?: string | null
          complement?: string | null
          created_at?: string
          id?: string
          name?: string
          neighborhood?: string | null
          number?: string | null
          phone?: string
          state?: string | null
          street?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      empresa_credenciais: {
        Row: {
          created_at: string
          empresa_id: string
          id: string
          superfrete_token: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          empresa_id: string
          id?: string
          superfrete_token?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          empresa_id?: string
          id?: string
          superfrete_token?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "empresa_credenciais_empresa_id_fkey"
            columns: ["empresa_id"]
            isOneToOne: true
            referencedRelation: "empresa_info"
            referencedColumns: ["id"]
          },
        ]
      }
      empresa_info: {
        Row: {
          bairro: string | null
          cep: string
          cidade: string | null
          cnpj: string | null
          complemento: string | null
          created_at: string | null
          default_altura_cm: number | null
          default_comprimento_cm: number | null
          default_largura_cm: number | null
          default_peso_g: number | null
          endereco: string | null
          estado: string | null
          horarios_funcionamento: NonNullable<Json>
          id: string
          modelo_frete: string | null
          nome: string
          numero: string | null
          pais: string | null
          pix_chave: string | null
          pix_cidade: string | null
          pix_nome_recebedor: string | null
          rua: string | null
          sobre: string | null
          superfrete_sandbox: boolean
          superfrete_servicos: NonNullable<Json>
          telefone: string | null
          updated_at: string | null
          user_id: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          bairro?: string | null
          cep: string
          cidade?: string | null
          cnpj?: string | null
          complemento?: string | null
          created_at?: string | null
          default_altura_cm?: number | null
          default_comprimento_cm?: number | null
          default_largura_cm?: number | null
          default_peso_g?: number | null
          endereco?: string | null
          estado?: string | null
          horarios_funcionamento?: NonNullable<Json>
          id?: string
          modelo_frete?: string | null
          nome: string
          numero?: string | null
          pais?: string | null
          pix_chave?: string | null
          pix_cidade?: string | null
          pix_nome_recebedor?: string | null
          rua?: string | null
          sobre?: string | null
          superfrete_sandbox?: boolean
          superfrete_servicos?: NonNullable<Json>
          telefone?: string | null
          updated_at?: string | null
          user_id: string
          whatsapp?: string | null
        }
        Update: {
          bairro?: string | null
          cep?: string
          cidade?: string | null
          cnpj?: string | null
          complemento?: string | null
          created_at?: string | null
          default_altura_cm?: number | null
          default_comprimento_cm?: number | null
          default_largura_cm?: number | null
          default_peso_g?: number | null
          endereco?: string | null
          estado?: string | null
          horarios_funcionamento?: NonNullable<Json>
          id?: string
          modelo_frete?: string | null
          nome?: string
          numero?: string | null
          pais?: string | null
          pix_chave?: string | null
          pix_cidade?: string | null
          pix_nome_recebedor?: string | null
          rua?: string | null
          sobre?: string | null
          superfrete_sandbox?: boolean
          superfrete_servicos?: NonNullable<Json>
          telefone?: string | null
          updated_at?: string | null
          user_id?: string
          whatsapp?: string | null
        }
        Relationships: []
      }
      faixas_frete: {
        Row: {
          created_at: string | null
          id: string
          km_final: number
          km_inicial: number
          user_id: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          id?: string
          km_final: number
          km_inicial: number
          user_id: string
          valor: number
        }
        Update: {
          created_at?: string | null
          id?: string
          km_final?: number
          km_inicial?: number
          user_id?: string
          valor?: number
        }
        Relationships: []
      }
      fidelidade_historico: {
        Row: {
          cupom_codigo: string | null
          data: string | null
          id: string
          nome_cliente: string | null
          observacao: string | null
          premio_concedido: boolean | null
          premio_descricao: string | null
          regra_id: string | null
          resgatado: boolean
          telefone_cliente: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          cupom_codigo?: string | null
          data?: string | null
          id?: string
          nome_cliente?: string | null
          observacao?: string | null
          premio_concedido?: boolean | null
          premio_descricao?: string | null
          regra_id?: string | null
          resgatado?: boolean
          telefone_cliente?: string | null
          user_id?: string | null
        }
        Update: {
          cupom_codigo?: string | null
          data?: string | null
          id?: string
          nome_cliente?: string | null
          observacao?: string | null
          premio_concedido?: boolean | null
          premio_descricao?: string | null
          regra_id?: string | null
          resgatado?: boolean
          telefone_cliente?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "fidelidade_historico_regra_id_fkey"
            columns: ["regra_id"]
            isOneToOne: false
            referencedRelation: "fidelidade_regras"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fidelidade_historico_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "usuarios"
            referencedColumns: ["id"]
          },
        ]
      }
      fidelidade_progresso: {
        Row: {
          contagem_pizzas: number
          criado_em: string | null
          eventos: NonNullable<Json>
          id: string
          nome_cliente: string | null
          regra_id: string | null
          telefone_cliente: string
          ultima_atualizacao: string | null
          user_id: string | null
          valor_gasto_pizzas: number
        }
        ComputedFields: never
        Insert: {
          contagem_pizzas?: number
          criado_em?: string | null
          eventos?: NonNullable<Json>
          id?: string
          nome_cliente?: string | null
          regra_id?: string | null
          telefone_cliente: string
          ultima_atualizacao?: string | null
          user_id?: string | null
          valor_gasto_pizzas?: number
        }
        Update: {
          contagem_pizzas?: number
          criado_em?: string | null
          eventos?: NonNullable<Json>
          id?: string
          nome_cliente?: string | null
          regra_id?: string | null
          telefone_cliente?: string
          ultima_atualizacao?: string | null
          user_id?: string | null
          valor_gasto_pizzas?: number
        }
        Relationships: []
      }
      fidelidade_regras: {
        Row: {
          ativo: boolean | null
          criado_em: string | null
          criterio: string | null
          descricao: string | null
          id: string
          meta: number | null
          nome: string
          premio_cupom_tipo: string | null
          premio_cupom_valor: number | null
          premio_id: string | null
          premio_produto: Json | null
          premio_tipo: string
          premio_validade_dias: number
          produto_requerido: Json | null
          quantidade_necessaria: number
          validade_dias: number
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean | null
          criado_em?: string | null
          criterio?: string | null
          descricao?: string | null
          id?: string
          meta?: number | null
          nome: string
          premio_cupom_tipo?: string | null
          premio_cupom_valor?: number | null
          premio_id?: string | null
          premio_produto?: Json | null
          premio_tipo: string
          premio_validade_dias?: number
          produto_requerido?: Json | null
          quantidade_necessaria?: number
          validade_dias?: number
        }
        Update: {
          ativo?: boolean | null
          criado_em?: string | null
          criterio?: string | null
          descricao?: string | null
          id?: string
          meta?: number | null
          nome?: string
          premio_cupom_tipo?: string | null
          premio_cupom_valor?: number | null
          premio_id?: string | null
          premio_produto?: Json | null
          premio_tipo?: string
          premio_validade_dias?: number
          produto_requerido?: Json | null
          quantidade_necessaria?: number
          validade_dias?: number
        }
        Relationships: []
      }
      ga4_snapshots: {
        Row: {
          created_at: string | null
          data: NonNullable<Json>
          id: string
          report_type: string
          snapshot_date: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          data?: NonNullable<Json>
          id?: string
          report_type: string
          snapshot_date: string
        }
        Update: {
          created_at?: string | null
          data?: NonNullable<Json>
          id?: string
          report_type?: string
          snapshot_date?: string
        }
        Relationships: []
      }
      keep_alive: {
        Row: {
          check: string | null
          created_at: string
          id: number
        }
        ComputedFields: never
        Insert: {
          check?: string | null
          created_at?: string
          id?: number
        }
        Update: {
          check?: string | null
          created_at?: string
          id?: number
        }
        Relationships: []
      }
      menu_items: {
        Row: {
          additional_categories: string[] | null
          available: boolean | null
          borders_position: number | null
          category: string
          combination: Json | null
          cost: number | null
          created_at: string
          deeplink: string | null
          description: string
          display_order: number
          frete_gratis: boolean | null
          has_variations: boolean | null
          height_cm: number | null
          hidden_in_menu: boolean
          id: string
          ignore_size_template: boolean
          image: string
          is_half_pizza: boolean | null
          length_cm: number | null
          max_sabores: number | null
          name: string
          permite_combinacao: boolean | null
          pizza_borders: Json | null
          pizza_sizes: NonNullable<Json>
          popular: boolean | null
          price: number
          price_from: boolean | null
          sku: string | null
          stock: number | null
          submenu_description: string | null
          submenu_item_ids: string[]
          submenu_name: string | null
          tipo: string | null
          updated_at: string
          variation_groups: Json | null
          weight_g: number | null
          width_cm: number | null
        }
        ComputedFields: never
        Insert: {
          additional_categories?: string[] | null
          available?: boolean | null
          borders_position?: number | null
          category: string
          combination?: Json | null
          cost?: number | null
          created_at?: string
          deeplink?: string | null
          description?: string
          display_order?: number
          frete_gratis?: boolean | null
          has_variations?: boolean | null
          height_cm?: number | null
          hidden_in_menu?: boolean
          id: string
          ignore_size_template?: boolean
          image?: string
          is_half_pizza?: boolean | null
          length_cm?: number | null
          max_sabores?: number | null
          name: string
          permite_combinacao?: boolean | null
          pizza_borders?: Json | null
          pizza_sizes?: NonNullable<Json>
          popular?: boolean | null
          price?: number
          price_from?: boolean | null
          sku?: string | null
          stock?: number | null
          submenu_description?: string | null
          submenu_item_ids?: string[]
          submenu_name?: string | null
          tipo?: string | null
          updated_at?: string
          variation_groups?: Json | null
          weight_g?: number | null
          width_cm?: number | null
        }
        Update: {
          additional_categories?: string[] | null
          available?: boolean | null
          borders_position?: number | null
          category?: string
          combination?: Json | null
          cost?: number | null
          created_at?: string
          deeplink?: string | null
          description?: string
          display_order?: number
          frete_gratis?: boolean | null
          has_variations?: boolean | null
          height_cm?: number | null
          hidden_in_menu?: boolean
          id?: string
          ignore_size_template?: boolean
          image?: string
          is_half_pizza?: boolean | null
          length_cm?: number | null
          max_sabores?: number | null
          name?: string
          permite_combinacao?: boolean | null
          pizza_borders?: Json | null
          pizza_sizes?: NonNullable<Json>
          popular?: boolean | null
          price?: number
          price_from?: boolean | null
          sku?: string | null
          stock?: number | null
          submenu_description?: string | null
          submenu_item_ids?: string[]
          submenu_name?: string | null
          tipo?: string | null
          updated_at?: string
          variation_groups?: Json | null
          weight_g?: number | null
          width_cm?: number | null
        }
        Relationships: []
      }
      mesas: {
        Row: {
          ativa: boolean
          created_at: string
          id: string
          numero: string
          status: string
          ultima_atividade: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativa?: boolean
          created_at?: string
          id?: string
          numero: string
          status?: string
          ultima_atividade?: string | null
          updated_at?: string
        }
        Update: {
          ativa?: boolean
          created_at?: string
          id?: string
          numero?: string
          status?: string
          ultima_atividade?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      pedidos_sabor_delivery: {
        Row: {
          aniversario: string | null
          atualizado_em: string | null
          atualizado_em_banco: string | null
          bairro: string | null
          browser: string | null
          cidade: string | null
          codigo_curto: string | null
          codigo_pedido: string | null
          criado_em: string | null
          cupom_desconto: string | null
          data_criacao: string | null
          data_nascimento: string | null
          desconto: number | null
          device_type: string | null
          endereco_entrega: string | null
          firebase_id: string | null
          frete: number | null
          horario_recebido: string | null
          id: string
          itens: Json | null
          mesa: string | null
          metodo_pagamento: string | null
          motivo_cancelamento: string | null
          nome_cliente: string | null
          observacoes: string | null
          origem: string | null
          os: string | null
          payment_status: string | null
          status_atual: string | null
          subtotal: number | null
          telefone_cliente: string | null
          troco_para: number | null
          user_email: string | null
          user_id: string | null
          user_name: string | null
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
          valor_total: number | null
        }
        ComputedFields: never
        Insert: {
          aniversario?: string | null
          atualizado_em?: string | null
          atualizado_em_banco?: string | null
          bairro?: string | null
          browser?: string | null
          cidade?: string | null
          codigo_curto?: string | null
          codigo_pedido?: string | null
          criado_em?: string | null
          cupom_desconto?: string | null
          data_criacao?: string | null
          data_nascimento?: string | null
          desconto?: number | null
          device_type?: string | null
          endereco_entrega?: string | null
          firebase_id?: string | null
          frete?: number | null
          horario_recebido?: string | null
          id?: string
          itens?: Json | null
          mesa?: string | null
          metodo_pagamento?: string | null
          motivo_cancelamento?: string | null
          nome_cliente?: string | null
          observacoes?: string | null
          origem?: string | null
          os?: string | null
          payment_status?: string | null
          status_atual?: string | null
          subtotal?: number | null
          telefone_cliente?: string | null
          troco_para?: number | null
          user_email?: string | null
          user_id?: string | null
          user_name?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          valor_total?: number | null
        }
        Update: {
          aniversario?: string | null
          atualizado_em?: string | null
          atualizado_em_banco?: string | null
          bairro?: string | null
          browser?: string | null
          cidade?: string | null
          codigo_curto?: string | null
          codigo_pedido?: string | null
          criado_em?: string | null
          cupom_desconto?: string | null
          data_criacao?: string | null
          data_nascimento?: string | null
          desconto?: number | null
          device_type?: string | null
          endereco_entrega?: string | null
          firebase_id?: string | null
          frete?: number | null
          horario_recebido?: string | null
          id?: string
          itens?: Json | null
          mesa?: string | null
          metodo_pagamento?: string | null
          motivo_cancelamento?: string | null
          nome_cliente?: string | null
          observacoes?: string | null
          origem?: string | null
          os?: string | null
          payment_status?: string | null
          status_atual?: string | null
          subtotal?: number | null
          telefone_cliente?: string | null
          troco_para?: number | null
          user_email?: string | null
          user_id?: string | null
          user_name?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          valor_total?: number | null
        }
        Relationships: []
      }
      pizza_borders: {
        Row: {
          additional_price: number
          available: boolean
          created_at: string
          description: string | null
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          additional_price?: number
          available?: boolean
          created_at?: string
          description?: string | null
          id: string
          name: string
          updated_at?: string
        }
        Update: {
          additional_price?: number
          available?: boolean
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      product_events: {
        Row: {
          browser: string | null
          category: string | null
          channel: string | null
          cidade: string | null
          created_at: string
          device_type: string | null
          event_type: string
          id: string
          items: Json | null
          os: string | null
          price: number | null
          product_id: string
          product_name: string
          quantity: number | null
          referrer: string | null
          session_id: string | null
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
          utm_term: string | null
          visitor_id: string | null
        }
        ComputedFields: never
        Insert: {
          browser?: string | null
          category?: string | null
          channel?: string | null
          cidade?: string | null
          created_at?: string
          device_type?: string | null
          event_type: string
          id?: string
          items?: Json | null
          os?: string | null
          price?: number | null
          product_id: string
          product_name: string
          quantity?: number | null
          referrer?: string | null
          session_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          visitor_id?: string | null
        }
        Update: {
          browser?: string | null
          category?: string | null
          channel?: string | null
          cidade?: string | null
          created_at?: string
          device_type?: string | null
          event_type?: string
          id?: string
          items?: Json | null
          os?: string | null
          price?: number | null
          product_id?: string
          product_name?: string
          quantity?: number | null
          referrer?: string | null
          session_id?: string | null
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
          utm_term?: string | null
          visitor_id?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          email: string | null
          id: string
          name: string | null
          phone: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email?: string | null
          id: string
          name?: string | null
          phone?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string | null
          id?: string
          name?: string | null
          phone?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      size_templates: {
        Row: {
          created_at: string
          id: string
          name: string
          sizes: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          sizes?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          sizes?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: []
      }
      sugestoes_regras: {
        Row: {
          ativo: boolean
          created_at: string
          desconto_valor: number
          gatilho_ids: string[]
          gatilho_tipo: string
          id: string
          nome: string
          prioridade: number
          sugestao_ids: string[]
          titulo: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          created_at?: string
          desconto_valor?: number
          gatilho_ids?: string[]
          gatilho_tipo?: string
          id?: string
          nome: string
          prioridade?: number
          sugestao_ids?: string[]
          titulo?: string
          updated_at?: string
        }
        Update: {
          ativo?: boolean
          created_at?: string
          desconto_valor?: number
          gatilho_ids?: string[]
          gatilho_tipo?: string
          id?: string
          nome?: string
          prioridade?: number
          sugestao_ids?: string[]
          titulo?: string
          updated_at?: string
        }
        Relationships: []
      }
      tags_rastreamento: {
        Row: {
          capi_ativo: boolean
          gtm_container_id: string | null
          id: number
          meta_pixel_id: string | null
          meta_test_event_code: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          capi_ativo?: boolean
          gtm_container_id?: string | null
          id?: number
          meta_pixel_id?: string | null
          meta_test_event_code?: string | null
          updated_at?: string | null
        }
        Update: {
          capi_ativo?: boolean
          gtm_container_id?: string | null
          id?: number
          meta_pixel_id?: string | null
          meta_test_event_code?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      tags_rastreamento_privado: {
        Row: {
          created_at: string
          id: string
          meta_access_token: string | null
          tag_id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          meta_access_token?: string | null
          tag_id: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          meta_access_token?: string | null
          tag_id?: number
          updated_at?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      users: {
        Row: {
          bairro: string | null
          cep: string | null
          cidade: string | null
          complemento: string | null
          created_at: string
          email: string | null
          firebase_id: string | null
          first_utm_campaign: string | null
          first_utm_source: string | null
          id: string
          last_sign_in_at: string | null
          name: string | null
          numero: string | null
          phone: string | null
          role: string | null
          rua: string | null
          user_id: string | null
          whatsapp_auth_code: string | null
        }
        ComputedFields: never
        Insert: {
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          complemento?: string | null
          created_at: string
          email?: string | null
          firebase_id?: string | null
          first_utm_campaign?: string | null
          first_utm_source?: string | null
          id?: string
          last_sign_in_at?: string | null
          name?: string | null
          numero?: string | null
          phone?: string | null
          role?: string | null
          rua?: string | null
          user_id?: string | null
          whatsapp_auth_code?: string | null
        }
        Update: {
          bairro?: string | null
          cep?: string | null
          cidade?: string | null
          complemento?: string | null
          created_at?: string
          email?: string | null
          firebase_id?: string | null
          first_utm_campaign?: string | null
          first_utm_source?: string | null
          id?: string
          last_sign_in_at?: string | null
          name?: string | null
          numero?: string | null
          phone?: string | null
          role?: string | null
          rua?: string | null
          user_id?: string | null
          whatsapp_auth_code?: string | null
        }
        Relationships: []
      }
      usuarios: {
        Row: {
          created_at: string | null
          email: string
          empresa: string | null
          firebase_id: string | null
          id: string
          role: string | null
          user_id: string
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          email: string
          empresa?: string | null
          firebase_id?: string | null
          id?: string
          role?: string | null
          user_id: string
          whatsapp?: string | null
        }
        Update: {
          created_at?: string | null
          email?: string
          empresa?: string | null
          firebase_id?: string | null
          id?: string
          role?: string | null
          user_id?: string
          whatsapp?: string | null
        }
        Relationships: []
      }
      variation_groups: {
        Row: {
          allow_per_half: boolean | null
          apply_to_half_pizza: boolean | null
          collapsible: boolean
          created_at: string
          custom_message: string | null
          hide_main_quantity_selector: boolean
          id: string
          internal_name: string | null
          max_allowed: number
          min_required: number
          name: string
          updated_at: string
          variations: string[]
        }
        ComputedFields: never
        Insert: {
          allow_per_half?: boolean | null
          apply_to_half_pizza?: boolean | null
          collapsible?: boolean
          created_at?: string
          custom_message?: string | null
          hide_main_quantity_selector?: boolean
          id: string
          internal_name?: string | null
          max_allowed?: number
          min_required?: number
          name: string
          updated_at?: string
          variations?: string[]
        }
        Update: {
          allow_per_half?: boolean | null
          apply_to_half_pizza?: boolean | null
          collapsible?: boolean
          created_at?: string
          custom_message?: string | null
          hide_main_quantity_selector?: boolean
          id?: string
          internal_name?: string | null
          max_allowed?: number
          min_required?: number
          name?: string
          updated_at?: string
          variations?: string[]
        }
        Relationships: []
      }
      variations: {
        Row: {
          additional_price: number
          available: boolean
          category_ids: string[]
          created_at: string
          description: string | null
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          additional_price?: number
          available?: boolean
          category_ids?: string[]
          created_at?: string
          description?: string | null
          id: string
          name: string
          updated_at?: string
        }
        Update: {
          additional_price?: number
          available?: boolean
          category_ids?: string[]
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      whatsapp_auth_challenges: {
        Row: {
          attempts: number
          code_hash: string | null
          created_at: string
          expires_at: string
          id: string
          ip_hash: string
          name: string | null
          phone: string
          purpose: string
          updated_at: string
          used_at: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          code_hash?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          ip_hash: string
          name?: string | null
          phone: string
          purpose: string
          updated_at?: string
          used_at?: string | null
          user_id?: string | null
        }
        Update: {
          attempts?: number
          code_hash?: string | null
          created_at?: string
          expires_at?: string
          id?: string
          ip_hash?: string
          name?: string | null
          phone?: string
          purpose?: string
          updated_at?: string
          used_at?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      tags_rastreamento_public: {
        Row: {
          capi_ativo: boolean | null
          gtm_container_id: string | null
          id: number | null
          meta_pixel_id: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          capi_ativo?: boolean | null
          gtm_container_id?: string | null
          id?: number | null
          meta_pixel_id?: string | null
          updated_at?: string | null
        }
        Update: {
          capi_ativo?: boolean | null
          gtm_container_id?: string | null
          id?: number | null
          meta_pixel_id?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      check_relative_coupon_for_user: {
        Args: {
          p_coupon_id: string
          p_exclude_order?: string
          p_user_id: string
        }
        Returns: Json
      }
      coupon_order_meets_minimum: {
        Args: {
          p_discount: number
          p_discounted_subtotal: number
          p_minimum: number
        }
        Returns: boolean
      }
      coupon_purchase_window: {
        Args: {
          p_days: number
          p_last_purchase: string
          p_now: string
          p_used: boolean
        }
        Returns: Json
      }
      decrement_menu_item_stock: {
        Args: { _item_id: string; _qty: number }
        Returns: undefined
      }
      execute_cron_update: {
        Args: {
          anon_key: string
          cron_expression: string
          function_url: string
        }
        Returns: undefined
      }
      get_ltv_by_utm_campaign: {
        Args: { end_date?: string; start_date?: string }
        Returns: {
          avg_ltv: number
          customer_count: number
          total_revenue: number
          utm_campaign: string
        }[]
      }
      get_ltv_by_utm_source: {
        Args: { end_date?: string; start_date?: string }
        Returns: {
          avg_ltv: number
          customer_count: number
          total_revenue: number
          utm_source: string
        }[]
      }
      get_user_role:
        | {
            Args: { user_uid: string }
            Returns: {
              error: true
            } & "Could not choose the best candidate function between: public.get_user_role(user_uid => text), public.get_user_role(user_uid => uuid). Try renaming the parameters or the function itself in the database so function overloading can be resolved"
          }
        | {
            Args: { user_uid: string }
            Returns: {
              error: true
            } & "Could not choose the best candidate function between: public.get_user_role(user_uid => text), public.get_user_role(user_uid => uuid). Try renaming the parameters or the function itself in the database so function overloading can be resolved"
          }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_admin_or_super: { Args: { _uid: string }; Returns: boolean }
      mesa_cliente_tem_pedido_aberto: {
        Args: { _mesa: string; _telefone: string }
        Returns: boolean
      }
      mkt_abandoned_cart_summary: {
        Args: {
          p_campaign?: string
          p_end: string
          p_source?: string
          p_start: string
        }
        Returns: Json
      }
      mkt_acquisition_breakdown: {
        Args: {
          p_campaign?: string
          p_channel?: string
          p_cidade?: string
          p_end: string
          p_source?: string
          p_start: string
        }
        Returns: {
          conversions: number
          kind: string
          sessions: number
          value: string
        }[]
      }
      mkt_ai_summary: {
        Args: {
          p_campaign?: string
          p_end: string
          p_loc_field?: string
          p_loc_value?: string
          p_source?: string
          p_start: string
          p_timezone?: string
        }
        Returns: Json
      }
      mkt_avg_visit_duration:
        | {
            Args: {
              p_campaign?: string
              p_end: string
              p_source?: string
              p_start: string
            }
            Returns: number
          }
        | {
            Args: {
              p_campaign?: string
              p_cidade?: string
              p_end: string
              p_source?: string
              p_start: string
            }
            Returns: number
          }
      mkt_bounce_rate:
        | {
            Args: {
              p_campaign?: string
              p_end: string
              p_source?: string
              p_start: string
            }
            Returns: {
              bounced_new: number
              bounced_returning: number
              bounced_sessions: number
              total_sessions: number
            }[]
          }
        | {
            Args: {
              p_campaign?: string
              p_cidade?: string
              p_end: string
              p_source?: string
              p_start: string
            }
            Returns: {
              bounced_new: number
              bounced_returning: number
              bounced_sessions: number
              total_sessions: number
            }[]
          }
      mkt_buyer_profile: {
        Args: {
          p_campaign?: string
          p_end: string
          p_loc_field?: string
          p_loc_value?: string
          p_source?: string
          p_start: string
        }
        Returns: Json
      }
      mkt_cidade_options: {
        Args: Record<PropertyKey, never>
        Returns: {
          value: string
        }[]
      }
      mkt_customer_ltv: {
        Args: {
          p_campaign?: string
          p_end?: string
          p_include_rows?: boolean
          p_page?: number
          p_search?: string
          p_sort?: string
          p_source?: string
          p_start?: string
          p_status?: string
          p_timezone?: string
        }
        Returns: Json
      }
      mkt_daily_visit_metrics: {
        Args: {
          p_campaign?: string
          p_cidade?: string
          p_end: string
          p_source?: string
          p_start: string
        }
        Returns: {
          day: string
          new_visitors: number
          page_views: number
          returning_visitors: number
          total_visits: number
          unique_visitors: number
        }[]
      }
      mkt_device_breakdown: {
        Args: {
          p_campaign?: string
          p_end: string
          p_loc_field?: string
          p_loc_value?: string
          p_source?: string
          p_start: string
        }
        Returns: Json
      }
      mkt_funnel_overview: {
        Args: {
          p_campaign?: string
          p_cidade?: string
          p_end: string
          p_source?: string
          p_start: string
        }
        Returns: Json
      }
      mkt_order_attribution: {
        Args: { p_dimension: string; p_end: string; p_start: string }
        Returns: Json
      }
      mkt_sales_summary: {
        Args: {
          p_campaign?: string
          p_end: string
          p_loc_field?: string
          p_loc_value?: string
          p_source?: string
          p_start: string
        }
        Returns: Json
      }
      mkt_signups_count: {
        Args: { p_end: string; p_start: string }
        Returns: number
      }
      mkt_unique_sessions:
        | {
            Args: {
              p_campaign?: string
              p_cidade?: string
              p_end: string
              p_source?: string
              p_start: string
            }
            Returns: number
          }
        | {
            Args: {
              p_campaign?: string
              p_channel?: string
              p_cidade?: string
              p_end: string
              p_source?: string
              p_start: string
            }
            Returns: number
          }
      mkt_utm_options: {
        Args: Record<PropertyKey, never>
        Returns: {
          kind: string
          value: string
        }[]
      }
      mkt_visit_metrics:
        | {
            Args: {
              p_campaign?: string
              p_cidade?: string
              p_end: string
              p_source?: string
              p_start: string
            }
            Returns: {
              new_visitors: number
              page_views: number
              returning_visitors: number
              total_visits: number
              unique_visitors: number
            }[]
          }
        | {
            Args: {
              p_campaign?: string
              p_channel?: string
              p_cidade?: string
              p_end: string
              p_source?: string
              p_start: string
            }
            Returns: {
              new_visitors: number
              page_views: number
              returning_visitors: number
              total_visits: number
              unique_visitors: number
            }[]
          }
      mkt_visits_heatmap: {
        Args: { p_end: string; p_start: string; p_timezone?: string }
        Returns: Json
      }
      validate_relative_coupon: { Args: { p_coupon_id: string }; Returns: Json }
      whatsapp_consume_challenge: {
        Args: { p_code_hash: string; p_id: string; p_purpose: string }
        Returns: {
          name: string
          phone: string
          user_id: string
        }[]
      }
      whatsapp_find_users: {
        Args: { p_phone: string }
        Returns: {
          email: string
          id: string
          phone: string
          user_id: string
        }[]
      }
      whatsapp_phone_key: { Args: { raw: string }; Returns: string }
      whatsapp_reserve_challenge: {
        Args: { p_ip_hash: string; p_phone: string; p_purpose: string }
        Returns: string
      }
    }
    Enums: {
      app_role: "admin" | "moderator" | "user" | "super-admin"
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
    Enums: {
      app_role: ["admin", "moderator", "user", "super-admin"],
    },
  },
} as const
