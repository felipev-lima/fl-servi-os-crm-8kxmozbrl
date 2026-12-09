/**
 * ENVIO DOS LANÇAMENTOS PARA O GOOGLE SHEETS (26/11/2026).
 *
 * PEDIDO DO FELIPE: "já inicia para fazer os lançamentos".
 *
 * O QUE MUDA: hoje o financeiro sai por Excel (arquivo baixado) ou vai para o
 * OneDrive por um processo externo. Com o conector de planilha ativo, o próprio
 * app grava direto na planilha dele no Google — sem download, sem copiar à mão.
 *
 * COMO FUNCIONA:
 *  1. `GOOGLESHEETS_BATCH_UPDATE` grava um bloco de linhas de uma vez (é a
 *     operação de escrita que existe neste conector, testada em 26/11: gravou
 *     2 linhas e leu de volta corretamente).
 *  2. O cabeçalho vai uma vez só: se a planilha já tem a linha 1 preenchida, o
 *     bloco começa na linha seguinte e NÃO sobrescreve o que já está lá.
 *
 * ⚠️ A OPERAÇÃO SOBRESCREVE a partir da linha informada — não é "append". Por
 * isso contamos quantas linhas já existem antes de gravar: assim um segundo
 * envio acrescenta embaixo em vez de apagar o primeiro.
 */

import pb from '@/lib/pocketbase/client'
import type { Transaction, ClientSummary } from '@/types/crm'

interface ResultadoConector {
  successful: boolean
  data: unknown
  error: string | null
}

/** Executa uma ferramenta do conector do usuário logado. */
async function execute(tool: string, args: Record<string, unknown>): Promise<ResultadoConector> {
  const res: unknown = await pb.send('/api/skip/connectors/execute', {
    method: 'POST',
    body: { tool, args },
  })
  const r = res as Partial<ResultadoConector> | null
  if (!r || typeof r.successful !== 'boolean') {
    throw new Error('Resposta inesperada do conector.')
  }
  return {
    successful: r.successful,
    data: r.data ?? null,
    error: typeof r.error === 'string' ? r.error : null,
  }
}

export interface PlanilhaDrive {
  id: string
  nome: string
}

/** Planilhas do Google que o usuário tem no Drive. */
export async function listarPlanilhas(): Promise<PlanilhaDrive[]> {
  const r = await execute('GOOGLEDRIVE_LIST_FILES', {})
  if (!r.successful) throw new Error(r.error || 'Não foi possível listar seus arquivos.')

  const dados = r.data as { files?: unknown[] } | null
  const arquivos = Array.isArray(dados?.files) ? dados.files : []

  return arquivos
    .filter((f): f is Record<string, unknown> => typeof f === 'object' && f !== null)
    .filter((f) => String(f.mimeType || '').includes('spreadsheet'))
    .map((f) => ({ id: String(f.id || ''), nome: String(f.name || '(sem nome)') }))
    .filter((p) => p.id)
}

/** Nome da primeira aba da planilha, para gravar no lugar certo. */
export async function primeiraAba(spreadsheetId: string): Promise<string> {
  const r = await execute('GOOGLESHEETS_BATCH_GET', { spreadsheet_id: spreadsheetId })
  if (!r.successful) throw new Error(r.error || 'Não foi possível abrir a planilha.')

  const dados = r.data as { valueRanges?: { range?: string }[] } | null
  const faixa = dados?.valueRanges?.[0]?.range || ''
  const aba = faixa.split('!')[0].replace(/'/g, '')
  return aba || 'Página1'
}

/** Quantas linhas já existem na aba (para não sobrescrever o que já foi enviado). */
export async function linhasUsadas(spreadsheetId: string, aba: string): Promise<number> {
  const r = await execute('GOOGLESHEETS_BATCH_GET', {
    spreadsheet_id: spreadsheetId,
    ranges: [`${aba}!A:A`],
  })
  if (!r.successful) return 0
  const dados = r.data as { valueRanges?: { values?: unknown[][] }[] } | null
  const valores = dados?.valueRanges?.[0]?.values || []
  return valores.length
}

const CABECALHO = [
  'DATA',
  'CLIENTE',
  'TIPO',
  'DESCRIÇÃO',
  'DETALHES',
  'QTD',
  'VALOR UNIT.',
  'TOTAL',
  'REFERÊNCIA',
  'ENVIADO AO FINANCEIRO',
]

const dataBR = (iso?: string) => {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/)
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(iso || '').slice(0, 10)
}

const numero = (v: unknown) => (Number(v) || 0).toFixed(2).replace('.', ',')

/**
 * Envia os lançamentos para a planilha e devolve quantas linhas foram gravadas.
 */
export async function enviarLancamentosParaSheets(opcoes: {
  spreadsheetId: string
  lancamentos: Transaction[]
  clientes: ClientSummary[]
}): Promise<{ gravadas: number; url: string; aPartirDe: number }> {
  const { spreadsheetId, lancamentos, clientes } = opcoes
  if (lancamentos.length === 0) throw new Error('Não há lançamentos para enviar.')

  const aba = await primeiraAba(spreadsheetId)
  const jaTem = await linhasUsadas(spreadsheetId, aba)

  const nomePorId = new Map<string, string>()
  for (const c of clientes) nomePorId.set(c.id, c.nickname || c.name || '')

  const linhas: (string | number)[][] = []
  if (jaTem === 0) linhas.push(CABECALHO)

  for (const t of lancamentos) {
    const qtd = Number(t.quantity || 0)
    const unit = Number(t.unit_price || 0)
    linhas.push([
      dataBR(t.date),
      nomePorId.get(String(t.client || '')) || '',
      String(t.kind || ''),
      String(t.description || ''),
      String(t.details || ''),
      qtd,
      numero(unit),
      numero(qtd * unit),
      String(t.work_order_ref || (t as unknown as { quote_ref?: string }).quote_ref || ''),
      t.sent_to_finance === 'ENVIADA' ? 'SIM' : 'NÃO',
    ])
  }

  const inicio = jaTem + 1
  const fim = jaTem + linhas.length

  const r = await execute('GOOGLESHEETS_BATCH_UPDATE', {
    spreadsheet_id: spreadsheetId,
    sheet_name: aba,
    values: linhas,
    range: `${aba}!A${inicio}:J${fim}`,
  })

  if (!r.successful) throw new Error(r.error || 'A planilha recusou a gravação.')

  const dados = r.data as { display_url?: string } | null
  return {
    gravadas: linhas.length - (jaTem === 0 ? 1 : 0),
    url: dados?.display_url || '',
    aPartirDe: inicio,
  }
}

/** Guarda/lembra a planilha escolhida, para não perguntar sempre. */
const CHAVE = 'fl.sheets.destino'
export const planilhaSalva = (): string => {
  try {
    return localStorage.getItem(CHAVE) || ''
  } catch {
    return ''
  }
}
export const salvarPlanilha = (id: string): void => {
  try {
    if (id) localStorage.setItem(CHAVE, id)
    else localStorage.removeItem(CHAVE)
  } catch {
    /* modo privado: só não persiste */
  }
}
