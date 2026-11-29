/**
 * AVISO DE DIVERGÊNCIA DE PREÇO (pedido do Felipe, 29/11/2026):
 *
 * "quando faço a digitação do preço do produto e está incorreto (diferente do
 *  preço cadastrado), o app não pergunta se eu quero atualizar ou manter o
 *  preço anterior... eu já vou atualizando o sistema com os preços atualizados
 *  e assim não precisaria depois atualizar item por item manualmente."
 *
 * Aviso DISCRETO e NÃO BLOQUEANTE: aparece junto ao item digitado, oferece
 * duas escolhas e nunca impede o lançamento nem grava nada sem clique:
 *
 *   • "Atualizar produto para R$ X" (só admin) — grava o preço novo no
 *     CADASTRO do material; próximos pedidos/OS/orçamentos já usam o valor.
 *   • "Manter" — deixa como está: o item fica com o valor digitado e o
 *     cadastro não muda (preço negociado).
 *
 * Usado no Pedido (novo item e linhas já digitadas) e na OS (alteração do
 * valor unitário de uma linha lançada).
 */
import { AlertTriangle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { brl } from '@/types/crm'

interface AvisoDivergenciaPrecoProps {
  /**
   * controle fino do chamador (ex.: só quando o produto escolhido tem preço
   * divergente E ainda não foi mantido nesta sessão) — false esconde o aviso
   */
  visivel?: boolean
  /** preço hoje no cadastro do material (0 = produto ainda sem preço) */
  precoCatalogo: number
  /** valor que o usuário digitou no lançamento */
  precoDigitado: number
  /** só admin pode gravar no cadastro (regra da coleção materials) */
  podeAtualizar: boolean
  onAtualizar: () => void
  onManter: () => void
  /** enquanto grava no cadastro: desliga os botões para evitar duplo clique */
  atualizando?: boolean
  /**
   * mesmo sinal de "atualizando" vindo de outro nome (algumas telas passam o
   * id do material em gravação) — desliga os botões do mesmo jeito
   */
  ocupado?: boolean
  /** versão enxuta, usada dentro da lista de itens já lançados */
  compacto?: boolean
}

const IGUALDADE = 0.004 // tolerância de centavo (0,004 já é arredondamento)

export function divergeDoCatalogo(precoDigitado: number, precoCatalogo: number): boolean {
  return (
    Number(precoDigitado) > 0 &&
    Math.abs(Number(precoDigitado) - Number(precoCatalogo || 0)) > IGUALDADE
  )
}

export function AvisoDivergenciaPreco({
  visivel = true,
  precoCatalogo,
  precoDigitado,
  podeAtualizar,
  onAtualizar,
  onManter,
  atualizando,
  ocupado,
  compacto,
}: AvisoDivergenciaPrecoProps) {
  const ocupadoAgora = !!atualizando || !!ocupado
  if (!visivel || !divergeDoCatalogo(precoDigitado, precoCatalogo)) return null

  return (
    <div
      role="status"
      className="flex flex-wrap items-center gap-x-1.5 gap-y-1 rounded-md border border-amber-300 bg-amber-50 px-2 py-1 text-[10px] leading-tight text-amber-900"
    >
      <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>
        {precoCatalogo > 0 ? (
          <>
            Digitou <strong className="font-mono">{brl(precoDigitado)}</strong> — cadastrado é{' '}
            <strong className="font-mono">{brl(precoCatalogo)}</strong>.
          </>
        ) : (
          <>
            Digitou <strong className="font-mono">{brl(precoDigitado)}</strong> — produto ainda SEM
            preço no cadastro.
          </>
        )}
      </span>
      {podeAtualizar && (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={ocupadoAgora}
          onClick={onAtualizar}
          className="h-5 border-amber-400 px-1.5 text-[9px] font-semibold text-amber-900 hover:bg-amber-100"
        >
          Atualizar produto para {brl(precoDigitado)}
        </Button>
      )}
      <Button
        type="button"
        size="sm"
        variant="ghost"
        disabled={ocupadoAgora}
        onClick={onManter}
        className="h-5 px-1.5 text-[9px] text-amber-900 hover:bg-amber-100"
      >
        Manter
      </Button>
    </div>
  )
}
