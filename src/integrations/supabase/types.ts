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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      agendamentos: {
        Row: {
          cliente_nome: string
          cliente_whatsapp: string
          created_at: string
          data_agendamento: string
          id: string
          observacao: string | null
          oficina_id: string
          respondido_em: string | null
          resposta_por: string | null
          servico_descricao: string
          status: string
          veiculo_modelo: string | null
          veiculo_placa: string
        }
        ComputedFields: never
        Insert: {
          cliente_nome: string
          cliente_whatsapp: string
          created_at?: string
          data_agendamento: string
          id?: string
          observacao?: string | null
          oficina_id: string
          respondido_em?: string | null
          resposta_por?: string | null
          servico_descricao: string
          status?: string
          veiculo_modelo?: string | null
          veiculo_placa: string
        }
        Update: {
          cliente_nome?: string
          cliente_whatsapp?: string
          created_at?: string
          data_agendamento?: string
          id?: string
          observacao?: string | null
          oficina_id?: string
          respondido_em?: string | null
          resposta_por?: string | null
          servico_descricao?: string
          status?: string
          veiculo_modelo?: string | null
          veiculo_placa?: string
        }
        Relationships: [
          {
            foreignKeyName: "agendamentos_oficina_id_fkey"
            columns: ["oficina_id"]
            isOneToOne: false
            referencedRelation: "oficinas"
            referencedColumns: ["id"]
          },
        ]
      }
      alertas_estoque: {
        Row: {
          created_at: string
          estoque_atual: number
          id: string
          lido: boolean
          nivel: string
          oficina_id: string
          peca_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          estoque_atual: number
          id?: string
          lido?: boolean
          nivel: string
          oficina_id: string
          peca_id: string
        }
        Update: {
          created_at?: string
          estoque_atual?: number
          id?: string
          lido?: boolean
          nivel?: string
          oficina_id?: string
          peca_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "alertas_estoque_oficina_id_fkey"
            columns: ["oficina_id"]
            isOneToOne: false
            referencedRelation: "oficinas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alertas_estoque_peca_id_fkey"
            columns: ["peca_id"]
            isOneToOne: false
            referencedRelation: "pecas"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_log: {
        Row: {
          acao: string
          actor_nome: string | null
          actor_role: string | null
          created_at: string
          detalhes: Json | null
          entidade: string
          entidade_id: string | null
          id: string
          oficina_id: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          acao: string
          actor_nome?: string | null
          actor_role?: string | null
          created_at?: string
          detalhes?: Json | null
          entidade: string
          entidade_id?: string | null
          id?: string
          oficina_id?: string | null
          user_id?: string | null
        }
        Update: {
          acao?: string
          actor_nome?: string | null
          actor_role?: string | null
          created_at?: string
          detalhes?: Json | null
          entidade?: string
          entidade_id?: string | null
          id?: string
          oficina_id?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      clientes: {
        Row: {
          created_at: string
          id: string
          inadimplente: boolean
          nome: string
          oficina_id: string
          status_credito: string
          whatsapp: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          inadimplente?: boolean
          nome: string
          oficina_id: string
          status_credito?: string
          whatsapp: string
        }
        Update: {
          created_at?: string
          id?: string
          inadimplente?: boolean
          nome?: string
          oficina_id?: string
          status_credito?: string
          whatsapp?: string
        }
        Relationships: [
          {
            foreignKeyName: "clientes_oficina_id_fkey"
            columns: ["oficina_id"]
            isOneToOne: false
            referencedRelation: "oficinas"
            referencedColumns: ["id"]
          },
        ]
      }
      codigos_convite: {
        Row: {
          codigo: string
          created_at: string
          criado_por: string
          email_convidado: string | null
          expira_em: string | null
          id: string
          nome_convidado: string | null
          oficina_id: string
          role: Database["public"]["Enums"]["app_role"]
          telefone_convidado: string | null
          usado_em: string | null
          usado_por: string | null
        }
        ComputedFields: never
        Insert: {
          codigo: string
          created_at?: string
          criado_por: string
          email_convidado?: string | null
          expira_em?: string | null
          id?: string
          nome_convidado?: string | null
          oficina_id: string
          role?: Database["public"]["Enums"]["app_role"]
          telefone_convidado?: string | null
          usado_em?: string | null
          usado_por?: string | null
        }
        Update: {
          codigo?: string
          created_at?: string
          criado_por?: string
          email_convidado?: string | null
          expira_em?: string | null
          id?: string
          nome_convidado?: string | null
          oficina_id?: string
          role?: Database["public"]["Enums"]["app_role"]
          telefone_convidado?: string | null
          usado_em?: string | null
          usado_por?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "codigos_convite_oficina_id_fkey"
            columns: ["oficina_id"]
            isOneToOne: false
            referencedRelation: "oficinas"
            referencedColumns: ["id"]
          },
        ]
      }
      financeiro_receber: {
        Row: {
          created_at: string
          data_vencimento: string | null
          id: string
          oficina_id: string
          os_id: string
          solicitacao_prazo: string
          status_pagamento: string
          valor_total: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data_vencimento?: string | null
          id?: string
          oficina_id: string
          os_id: string
          solicitacao_prazo?: string
          status_pagamento?: string
          valor_total: number
        }
        Update: {
          created_at?: string
          data_vencimento?: string | null
          id?: string
          oficina_id?: string
          os_id?: string
          solicitacao_prazo?: string
          status_pagamento?: string
          valor_total?: number
        }
        Relationships: [
          {
            foreignKeyName: "financeiro_receber_oficina_id_fkey"
            columns: ["oficina_id"]
            isOneToOne: false
            referencedRelation: "oficinas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financeiro_receber_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "ordens_servico"
            referencedColumns: ["id"]
          },
        ]
      }
      itens_orcamento: {
        Row: {
          assinatura_em: string | null
          assinatura_url: string | null
          atualizado_por: string | null
          baixado_estoque: boolean
          created_at: string
          decidido_em: string | null
          decidido_por_cliente: boolean
          foto_antiga_url: string | null
          foto_aprovacao_em: string | null
          foto_aprovacao_ip: string | null
          foto_aprovacao_url: string | null
          foto_nova_url: string | null
          id: string
          nome_item: string
          oficina_id: string
          os_id: string
          peca_id: string | null
          quantidade: number
          status_item: string
          updated_at: string
          valor: number
        }
        ComputedFields: never
        Insert: {
          assinatura_em?: string | null
          assinatura_url?: string | null
          atualizado_por?: string | null
          baixado_estoque?: boolean
          created_at?: string
          decidido_em?: string | null
          decidido_por_cliente?: boolean
          foto_antiga_url?: string | null
          foto_aprovacao_em?: string | null
          foto_aprovacao_ip?: string | null
          foto_aprovacao_url?: string | null
          foto_nova_url?: string | null
          id?: string
          nome_item: string
          oficina_id: string
          os_id: string
          peca_id?: string | null
          quantidade?: number
          status_item?: string
          updated_at?: string
          valor?: number
        }
        Update: {
          assinatura_em?: string | null
          assinatura_url?: string | null
          atualizado_por?: string | null
          baixado_estoque?: boolean
          created_at?: string
          decidido_em?: string | null
          decidido_por_cliente?: boolean
          foto_antiga_url?: string | null
          foto_aprovacao_em?: string | null
          foto_aprovacao_ip?: string | null
          foto_aprovacao_url?: string | null
          foto_nova_url?: string | null
          id?: string
          nome_item?: string
          oficina_id?: string
          os_id?: string
          peca_id?: string | null
          quantidade?: number
          status_item?: string
          updated_at?: string
          valor?: number
        }
        Relationships: [
          {
            foreignKeyName: "itens_orcamento_oficina_id_fkey"
            columns: ["oficina_id"]
            isOneToOne: false
            referencedRelation: "oficinas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itens_orcamento_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "ordens_servico"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "itens_orcamento_peca_id_fkey"
            columns: ["peca_id"]
            isOneToOne: false
            referencedRelation: "pecas"
            referencedColumns: ["id"]
          },
        ]
      }
      lembretes: {
        Row: {
          agendado_para: string
          cliente_id: string
          created_at: string
          enviado: boolean
          id: string
          mensagem: string | null
          oficina_id: string
          os_id: string | null
          tipo: string
          updated_at: string
          veiculo_id: string | null
        }
        ComputedFields: never
        Insert: {
          agendado_para: string
          cliente_id: string
          created_at?: string
          enviado?: boolean
          id?: string
          mensagem?: string | null
          oficina_id: string
          os_id?: string | null
          tipo?: string
          updated_at?: string
          veiculo_id?: string | null
        }
        Update: {
          agendado_para?: string
          cliente_id?: string
          created_at?: string
          enviado?: boolean
          id?: string
          mensagem?: string | null
          oficina_id?: string
          os_id?: string | null
          tipo?: string
          updated_at?: string
          veiculo_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lembretes_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lembretes_oficina_id_fkey"
            columns: ["oficina_id"]
            isOneToOne: false
            referencedRelation: "oficinas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lembretes_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "ordens_servico"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lembretes_veiculo_id_fkey"
            columns: ["veiculo_id"]
            isOneToOne: false
            referencedRelation: "veiculos"
            referencedColumns: ["id"]
          },
        ]
      }
      notas_fiscais: {
        Row: {
          ambiente: string
          chave_acesso: string
          created_at: string
          cstat: string | null
          desconto: number
          destinatario_json: NonNullable<Json>
          emitente_json: NonNullable<Json>
          emitido_por: string | null
          forma_pagamento_sefaz: string
          id: string
          itens_json: NonNullable<Json>
          justificativa_cancelamento: string | null
          modelo: string
          motivo_status: string | null
          natureza_operacao: string
          numero: number
          observacao: string | null
          oficina_id: string
          origem_id: string | null
          origem_tipo: string
          protocolo: string | null
          serie: number
          status: string
          subtotal: number
          total: number
          updated_at: string
          xml_autorizado: string | null
          xml_conteudo: string
        }
        ComputedFields: never
        Insert: {
          ambiente?: string
          chave_acesso: string
          created_at?: string
          cstat?: string | null
          desconto?: number
          destinatario_json?: NonNullable<Json>
          emitente_json?: NonNullable<Json>
          emitido_por?: string | null
          forma_pagamento_sefaz?: string
          id?: string
          itens_json?: NonNullable<Json>
          justificativa_cancelamento?: string | null
          modelo?: string
          motivo_status?: string | null
          natureza_operacao?: string
          numero?: number
          observacao?: string | null
          oficina_id: string
          origem_id?: string | null
          origem_tipo?: string
          protocolo?: string | null
          serie?: number
          status?: string
          subtotal?: number
          total?: number
          updated_at?: string
          xml_autorizado?: string | null
          xml_conteudo: string
        }
        Update: {
          ambiente?: string
          chave_acesso?: string
          created_at?: string
          cstat?: string | null
          desconto?: number
          destinatario_json?: NonNullable<Json>
          emitente_json?: NonNullable<Json>
          emitido_por?: string | null
          forma_pagamento_sefaz?: string
          id?: string
          itens_json?: NonNullable<Json>
          justificativa_cancelamento?: string | null
          modelo?: string
          motivo_status?: string | null
          natureza_operacao?: string
          numero?: number
          observacao?: string | null
          oficina_id?: string
          origem_id?: string | null
          origem_tipo?: string
          protocolo?: string | null
          serie?: number
          status?: string
          subtotal?: number
          total?: number
          updated_at?: string
          xml_autorizado?: string | null
          xml_conteudo?: string
        }
        Relationships: [
          {
            foreignKeyName: "notas_fiscais_oficina_id_fkey"
            columns: ["oficina_id"]
            isOneToOne: false
            referencedRelation: "oficinas"
            referencedColumns: ["id"]
          },
        ]
      }
      oficina_fiscal_config: {
        Row: {
          ambiente: string
          bairro: string
          cep: string
          cfop_padrao: string
          cnpj: string
          codigo_municipio_ibge: string
          codigo_uf_ibge: string
          complemento: string | null
          csc_id: string | null
          csosn_padrao: string
          cst_padrao: string
          id: string
          inscricao_estadual: string | null
          inscricao_municipal: string | null
          logradouro: string
          municipio: string
          natureza_operacao_padrao: string
          ncm_padrao: string
          nome_fantasia: string | null
          numero: string
          oficina_id: string
          proximo_numero_nfce: number
          proximo_numero_nfe: number
          razao_social: string
          regime_tributario: number
          serie_nfce: number
          serie_nfe: number
          telefone: string | null
          uf: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          ambiente?: string
          bairro?: string
          cep?: string
          cfop_padrao?: string
          cnpj?: string
          codigo_municipio_ibge?: string
          codigo_uf_ibge?: string
          complemento?: string | null
          csc_id?: string | null
          csosn_padrao?: string
          cst_padrao?: string
          id?: string
          inscricao_estadual?: string | null
          inscricao_municipal?: string | null
          logradouro?: string
          municipio?: string
          natureza_operacao_padrao?: string
          ncm_padrao?: string
          nome_fantasia?: string | null
          numero?: string
          oficina_id: string
          proximo_numero_nfce?: number
          proximo_numero_nfe?: number
          razao_social?: string
          regime_tributario?: number
          serie_nfce?: number
          serie_nfe?: number
          telefone?: string | null
          uf?: string
          updated_at?: string
        }
        Update: {
          ambiente?: string
          bairro?: string
          cep?: string
          cfop_padrao?: string
          cnpj?: string
          codigo_municipio_ibge?: string
          codigo_uf_ibge?: string
          complemento?: string | null
          csc_id?: string | null
          csosn_padrao?: string
          cst_padrao?: string
          id?: string
          inscricao_estadual?: string | null
          inscricao_municipal?: string | null
          logradouro?: string
          municipio?: string
          natureza_operacao_padrao?: string
          ncm_padrao?: string
          nome_fantasia?: string | null
          numero?: string
          oficina_id?: string
          proximo_numero_nfce?: number
          proximo_numero_nfe?: number
          razao_social?: string
          regime_tributario?: number
          serie_nfce?: number
          serie_nfe?: number
          telefone?: string | null
          uf?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "oficina_fiscal_config_oficina_id_fkey"
            columns: ["oficina_id"]
            isOneToOne: true
            referencedRelation: "oficinas"
            referencedColumns: ["id"]
          },
        ]
      }
      oficinas: {
        Row: {
          agenda_abertura: string
          agenda_ativa: boolean
          agenda_auto_confirmar: boolean
          agenda_capacidade: number
          agenda_descricao: string | null
          agenda_fechamento: string
          agenda_sabado: boolean
          ativa: boolean
          cidade: string | null
          created_at: string
          criada_por: string
          id: string
          nome: string
          slug: string | null
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          agenda_abertura?: string
          agenda_ativa?: boolean
          agenda_auto_confirmar?: boolean
          agenda_capacidade?: number
          agenda_descricao?: string | null
          agenda_fechamento?: string
          agenda_sabado?: boolean
          ativa?: boolean
          cidade?: string | null
          created_at?: string
          criada_por: string
          id?: string
          nome?: string
          slug?: string | null
          whatsapp?: string | null
        }
        Update: {
          agenda_abertura?: string
          agenda_ativa?: boolean
          agenda_auto_confirmar?: boolean
          agenda_capacidade?: number
          agenda_descricao?: string | null
          agenda_fechamento?: string
          agenda_sabado?: boolean
          ativa?: boolean
          cidade?: string | null
          created_at?: string
          criada_por?: string
          id?: string
          nome?: string
          slug?: string | null
          whatsapp?: string | null
        }
        Relationships: []
      }
      ordens_servico: {
        Row: {
          assinatura_em: string | null
          assinatura_url: string | null
          assinatura_vistoria_url: string | null
          atualizado_por: string | null
          avarias_texto: string | null
          cliente_id_na_epoca: string | null
          cliente_nome_na_epoca: string | null
          created_at: string
          id: string
          mecanico_id: string | null
          oficina_id: string
          quilometragem_os: number | null
          resumo_ia: string | null
          sintomas: string | null
          status: string
          status_updated_at: string
          tempo_limite_minutos: number
          veiculo_id: string
          versao: number
          whatsapp_enviado_em: string | null
        }
        ComputedFields: never
        Insert: {
          assinatura_em?: string | null
          assinatura_url?: string | null
          assinatura_vistoria_url?: string | null
          atualizado_por?: string | null
          avarias_texto?: string | null
          cliente_id_na_epoca?: string | null
          cliente_nome_na_epoca?: string | null
          created_at?: string
          id?: string
          mecanico_id?: string | null
          oficina_id: string
          quilometragem_os?: number | null
          resumo_ia?: string | null
          sintomas?: string | null
          status?: string
          status_updated_at?: string
          tempo_limite_minutos?: number
          veiculo_id: string
          versao?: number
          whatsapp_enviado_em?: string | null
        }
        Update: {
          assinatura_em?: string | null
          assinatura_url?: string | null
          assinatura_vistoria_url?: string | null
          atualizado_por?: string | null
          avarias_texto?: string | null
          cliente_id_na_epoca?: string | null
          cliente_nome_na_epoca?: string | null
          created_at?: string
          id?: string
          mecanico_id?: string | null
          oficina_id?: string
          quilometragem_os?: number | null
          resumo_ia?: string | null
          sintomas?: string | null
          status?: string
          status_updated_at?: string
          tempo_limite_minutos?: number
          veiculo_id?: string
          versao?: number
          whatsapp_enviado_em?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ordens_servico_cliente_id_na_epoca_fkey"
            columns: ["cliente_id_na_epoca"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ordens_servico_oficina_id_fkey"
            columns: ["oficina_id"]
            isOneToOne: false
            referencedRelation: "oficinas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ordens_servico_veiculo_id_fkey"
            columns: ["veiculo_id"]
            isOneToOne: false
            referencedRelation: "veiculos"
            referencedColumns: ["id"]
          },
        ]
      }
      os_versoes: {
        Row: {
          avarias_texto: string | null
          created_at: string
          id: string
          itens: NonNullable<Json>
          oficina_id: string
          os_id: string
          sintomas: string | null
          status: string
          total_aprovado: number
          versao: number
        }
        ComputedFields: never
        Insert: {
          avarias_texto?: string | null
          created_at?: string
          id?: string
          itens?: NonNullable<Json>
          oficina_id: string
          os_id: string
          sintomas?: string | null
          status: string
          total_aprovado?: number
          versao: number
        }
        Update: {
          avarias_texto?: string | null
          created_at?: string
          id?: string
          itens?: NonNullable<Json>
          oficina_id?: string
          os_id?: string
          sintomas?: string | null
          status?: string
          total_aprovado?: number
          versao?: number
        }
        Relationships: [
          {
            foreignKeyName: "os_versoes_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "ordens_servico"
            referencedColumns: ["id"]
          },
        ]
      }
      pecas: {
        Row: {
          codigo_barras: string | null
          created_at: string
          custo: number
          estoque_atual: number
          estoque_minimo: number
          id: string
          nome: string
          oficina_id: string
          preco_venda: number
          sku: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          codigo_barras?: string | null
          created_at?: string
          custo?: number
          estoque_atual?: number
          estoque_minimo?: number
          id?: string
          nome: string
          oficina_id: string
          preco_venda?: number
          sku?: string | null
          updated_at?: string
        }
        Update: {
          codigo_barras?: string | null
          created_at?: string
          custo?: number
          estoque_atual?: number
          estoque_minimo?: number
          id?: string
          nome?: string
          oficina_id?: string
          preco_venda?: number
          sku?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "pecas_oficina_id_fkey"
            columns: ["oficina_id"]
            isOneToOne: false
            referencedRelation: "oficinas"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_charges: {
        Row: {
          confirmado_por: string | null
          created_at: string
          criado_por: string
          descricao: string
          id: string
          observacao: string | null
          oficina_id: string
          pago_em: string | null
          status: string
          valor: number
          vencimento: string
        }
        ComputedFields: never
        Insert: {
          confirmado_por?: string | null
          created_at?: string
          criado_por?: string
          descricao: string
          id?: string
          observacao?: string | null
          oficina_id: string
          pago_em?: string | null
          status?: string
          valor: number
          vencimento: string
        }
        Update: {
          confirmado_por?: string | null
          created_at?: string
          criado_por?: string
          descricao?: string
          id?: string
          observacao?: string | null
          oficina_id?: string
          pago_em?: string | null
          status?: string
          valor?: number
          vencimento?: string
        }
        Relationships: [
          {
            foreignKeyName: "platform_charges_oficina_id_fkey"
            columns: ["oficina_id"]
            isOneToOne: false
            referencedRelation: "oficinas"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          id: string
          nome: string | null
          oficina_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          nome?: string | null
          oficina_id: string
        }
        Update: {
          created_at?: string
          id?: string
          nome?: string | null
          oficina_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_oficina_id_fkey"
            columns: ["oficina_id"]
            isOneToOne: false
            referencedRelation: "oficinas"
            referencedColumns: ["id"]
          },
        ]
      }
      rastreio_visualizacoes: {
        Row: {
          created_at: string
          id: string
          oficina_id: string | null
          origem: string | null
          placa: string
          user_agent: string | null
          veiculo_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          oficina_id?: string | null
          origem?: string | null
          placa: string
          user_agent?: string | null
          veiculo_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          oficina_id?: string | null
          origem?: string | null
          placa?: string
          user_agent?: string | null
          veiculo_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "rastreio_visualizacoes_oficina_id_fkey"
            columns: ["oficina_id"]
            isOneToOne: false
            referencedRelation: "oficinas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "rastreio_visualizacoes_veiculo_id_fkey"
            columns: ["veiculo_id"]
            isOneToOne: false
            referencedRelation: "veiculos"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          id: string
          oficina_id: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          oficina_id?: string | null
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          oficina_id?: string | null
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_roles_oficina_id_fkey"
            columns: ["oficina_id"]
            isOneToOne: false
            referencedRelation: "oficinas"
            referencedColumns: ["id"]
          },
        ]
      }
      veiculo_proprietarios_historico: {
        Row: {
          cliente_anterior_id: string | null
          cliente_anterior_nome: string | null
          cliente_novo_id: string | null
          cliente_novo_nome: string
          created_at: string
          id: string
          observacao: string | null
          oficina_id: string
          placa: string
          quilometragem_transferencia: number | null
          registrado_por: string | null
          veiculo_id: string | null
        }
        ComputedFields: never
        Insert: {
          cliente_anterior_id?: string | null
          cliente_anterior_nome?: string | null
          cliente_novo_id?: string | null
          cliente_novo_nome: string
          created_at?: string
          id?: string
          observacao?: string | null
          oficina_id: string
          placa: string
          quilometragem_transferencia?: number | null
          registrado_por?: string | null
          veiculo_id?: string | null
        }
        Update: {
          cliente_anterior_id?: string | null
          cliente_anterior_nome?: string | null
          cliente_novo_id?: string | null
          cliente_novo_nome?: string
          created_at?: string
          id?: string
          observacao?: string | null
          oficina_id?: string
          placa?: string
          quilometragem_transferencia?: number | null
          registrado_por?: string | null
          veiculo_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "veiculo_proprietarios_historico_cliente_anterior_id_fkey"
            columns: ["cliente_anterior_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "veiculo_proprietarios_historico_cliente_novo_id_fkey"
            columns: ["cliente_novo_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "veiculo_proprietarios_historico_oficina_id_fkey"
            columns: ["oficina_id"]
            isOneToOne: false
            referencedRelation: "oficinas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "veiculo_proprietarios_historico_veiculo_id_fkey"
            columns: ["veiculo_id"]
            isOneToOne: false
            referencedRelation: "veiculos"
            referencedColumns: ["id"]
          },
        ]
      }
      veiculos: {
        Row: {
          ano: number | null
          cliente_id: string
          cor: string | null
          created_at: string
          id: string
          marca: string | null
          modelo: string
          oficina_id: string
          placa: string
          quilometragem: number | null
        }
        ComputedFields: never
        Insert: {
          ano?: number | null
          cliente_id: string
          cor?: string | null
          created_at?: string
          id?: string
          marca?: string | null
          modelo: string
          oficina_id: string
          placa: string
          quilometragem?: number | null
        }
        Update: {
          ano?: number | null
          cliente_id?: string
          cor?: string | null
          created_at?: string
          id?: string
          marca?: string | null
          modelo?: string
          oficina_id?: string
          placa?: string
          quilometragem?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "veiculos_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "veiculos_oficina_id_fkey"
            columns: ["oficina_id"]
            isOneToOne: false
            referencedRelation: "oficinas"
            referencedColumns: ["id"]
          },
        ]
      }
      vendas_pdv: {
        Row: {
          cliente_id: string | null
          cliente_nome: string
          created_at: string
          desconto: number
          forma_pagamento: string
          id: string
          observacao: string | null
          oficina_id: string
          subtotal: number
          total: number
          vendedor_id: string | null
        }
        ComputedFields: never
        Insert: {
          cliente_id?: string | null
          cliente_nome?: string
          created_at?: string
          desconto?: number
          forma_pagamento?: string
          id?: string
          observacao?: string | null
          oficina_id: string
          subtotal?: number
          total?: number
          vendedor_id?: string | null
        }
        Update: {
          cliente_id?: string | null
          cliente_nome?: string
          created_at?: string
          desconto?: number
          forma_pagamento?: string
          id?: string
          observacao?: string | null
          oficina_id?: string
          subtotal?: number
          total?: number
          vendedor_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "vendas_pdv_cliente_id_fkey"
            columns: ["cliente_id"]
            isOneToOne: false
            referencedRelation: "clientes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendas_pdv_oficina_id_fkey"
            columns: ["oficina_id"]
            isOneToOne: false
            referencedRelation: "oficinas"
            referencedColumns: ["id"]
          },
        ]
      }
      vendas_pdv_itens: {
        Row: {
          created_at: string
          id: string
          nome_peca: string
          oficina_id: string
          peca_id: string | null
          preco_unitario: number
          quantidade: number
          sku: string | null
          subtotal: number
          venda_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          nome_peca: string
          oficina_id: string
          peca_id?: string | null
          preco_unitario?: number
          quantidade: number
          sku?: string | null
          subtotal?: number
          venda_id: string
        }
        Update: {
          created_at?: string
          id?: string
          nome_peca?: string
          oficina_id?: string
          peca_id?: string | null
          preco_unitario?: number
          quantidade?: number
          sku?: string | null
          subtotal?: number
          venda_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "vendas_pdv_itens_oficina_id_fkey"
            columns: ["oficina_id"]
            isOneToOne: false
            referencedRelation: "oficinas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendas_pdv_itens_peca_id_fkey"
            columns: ["peca_id"]
            isOneToOne: false
            referencedRelation: "pecas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vendas_pdv_itens_venda_id_fkey"
            columns: ["venda_id"]
            isOneToOne: false
            referencedRelation: "vendas_pdv"
            referencedColumns: ["id"]
          },
        ]
      }
      vistoria_fotos: {
        Row: {
          created_at: string
          id: string
          lado: string
          oficina_id: string
          os_id: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          lado: string
          oficina_id: string
          os_id: string
          url: string
        }
        Update: {
          created_at?: string
          id?: string
          lado?: string
          oficina_id?: string
          os_id?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "vistoria_fotos_oficina_id_fkey"
            columns: ["oficina_id"]
            isOneToOne: false
            referencedRelation: "oficinas"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "vistoria_fotos_os_id_fkey"
            columns: ["os_id"]
            isOneToOne: false
            referencedRelation: "ordens_servico"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_atualizar_oficina: {
        Args: { _ativa?: boolean; _nome?: string; _oficina_id: string }
        Returns: undefined
      }
      admin_criar_convite: {
        Args: {
          _email?: string
          _expira_em?: string
          _nome?: string
          _oficina_id: string
          _role: Database["public"]["Enums"]["app_role"]
          _telefone?: string
        }
        Returns: {
          codigo: string
          id: string
        }[]
      }
      admin_criar_oficina: {
        Args: { _nome: string; _owner_user_id?: string }
        Returns: string
      }
      admin_definir_role: {
        Args: {
          _conceder: boolean
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: undefined
      }
      admin_definir_role_v2: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: undefined
      }
      admin_excluir_oficina: {
        Args: { _oficina_id: string }
        Returns: undefined
      }
      admin_excluir_usuario: { Args: { _user_id: string }; Returns: undefined }
      admin_listar_convites: {
        Args: Record<PropertyKey, never>
        Returns: {
          codigo: string
          created_at: string
          criado_por_nome: string
          email_convidado: string
          expira_em: string
          id: string
          nome_convidado: string
          oficina_id: string
          oficina_nome: string
          role: string
          status: string
          telefone_convidado: string
          usado_em: string
          usado_por_nome: string
        }[]
      }
      admin_listar_oficinas: {
        Args: Record<PropertyKey, never>
        Returns: {
          criada_em: string
          id: string
          nome: string
          total_membros: number
          total_os: number
        }[]
      }
      admin_listar_os_recentes: {
        Args: { _limit?: number }
        Returns: {
          created_at: string
          id: string
          oficina_id: string
          oficina_nome: string
          placa: string
          status: string
          versao: number
        }[]
      }
      admin_listar_usuarios: {
        Args: Record<PropertyKey, never>
        Returns: {
          criado_em: string
          email: string
          nome: string
          oficina_id: string
          oficina_nome: string
          roles: string[]
          ultimo_login: string
          user_id: string
        }[]
      }
      admin_listar_visualizacoes: {
        Args: { _limit?: number }
        Returns: {
          created_at: string
          id: string
          oficina_nome: string
          placa: string
          user_agent: string
        }[]
      }
      admin_metricas_globais: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_mover_usuario: {
        Args: { _oficina_id: string; _user_id: string }
        Returns: undefined
      }
      admin_resolver_cobranca: {
        Args: { _acao: string; _id: string }
        Returns: undefined
      }
      admin_revogar_convite: { Args: { _id: string }; Returns: undefined }
      criar_agendamento: {
        Args: {
          _dia: string
          _hora: string
          _modelo: string
          _nome: string
          _oficina_id: string
          _placa: string
          _servico: string
          _whatsapp: string
        }
        Returns: {
          id: string
          status: string
        }[]
      }
      current_oficina_id: { Args: Record<PropertyKey, never>; Returns: string }
      dashboard_metrics: {
        Args: Record<PropertyKey, never>
        Returns: {
          atrasadas: number
          status: string
          total: number
        }[]
      }
      decidir_prazo: {
        Args: { _aprovar: boolean; _financeiro_id: string }
        Returns: undefined
      }
      editar_venda_pdv: {
        Args: {
          _cliente_id?: string
          _cliente_nome?: string
          _desconto?: number
          _forma_pagamento?: string
          _itens?: Json
          _observacao?: string
          _venda_id: string
        }
        Returns: Json
      }
      excluir_ordem_servico: { Args: { _os_id: string }; Returns: Json }
      excluir_venda_pdv: { Args: { _venda_id: string }; Returns: Json }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      horarios_disponiveis: {
        Args: { _dia: string; _oficina_id: string }
        Returns: {
          hora: string
        }[]
      }
      listar_oficinas_publicas: {
        Args: { _busca: string }
        Returns: {
          cidade: string
          nome: string
          slug: string
        }[]
      }
      oficina_por_slug: {
        Args: { _slug: string }
        Returns: {
          abertura: string
          auto_confirmar: boolean
          cidade: string
          descricao: string
          fechamento: string
          id: string
          nome: string
          sabado: boolean
          slug: string
          whatsapp: string
        }[]
      }
      oficina_publica: {
        Args: { _id: string }
        Returns: {
          id: string
          nome: string
        }[]
      }
      platform_access_allowed: { Args: { _oficina: string }; Returns: boolean }
      platform_billing_status: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      platform_overdue_days: {
        Args: { _due: string; _today: string }
        Returns: number
      }
      registrar_venda_pdv: {
        Args: {
          _cliente_id?: string
          _cliente_nome?: string
          _desconto?: number
          _forma_pagamento?: string
          _itens?: Json
          _observacao?: string
        }
        Returns: Json
      }
      registrar_visualizacao_rastreio: {
        Args: { _placa: string; _user_agent: string }
        Returns: undefined
      }
      snapshot_os_versao: {
        Args: { _os_id: string; _versao: number }
        Returns: undefined
      }
      validar_convite: {
        Args: { _codigo: string }
        Returns: {
          motivo: string
          nome_convidado: string
          oficina_nome: string
          role: string
          valido: boolean
        }[]
      }
    }
    Enums: {
      app_role: "owner" | "atendente" | "mecanico" | "super_admin"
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
      app_role: ["owner", "atendente", "mecanico", "super_admin"],
    },
  },
} as const
