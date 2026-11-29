/**
 * Preço do catálogo x preço digitado (pedido do Felipe, 29/11/2026):
 *
 * "quando faço a digitação do preço do produto e está incorreto (diferente do
 *  preço cadastrado), o app não pergunta se eu quero atualizar ou manter o
 *  preço anterior... eu já vou atualizando o sistema com os preços atualizados
 *  e assim não precisaria depois atualizar item por item manualmente."
 *
 * Estado e ação do aviso de divergência:
 *  - `mantidos` guarda, por material, o valor que o usuário escolheu MANTER
 *    (só nesta tela/sessão) — se ele digitar OUTRO valor divergente, o aviso
 *    volta; se digitar o mesmo valor, não incomoda de novo.
 *  - `atualizarPrecoProduto` grava o preço novo no CADASTRO do material —
 *    a partir daí pedidos, OSs e orçamentos já usam o valor novo.
 *
 * REGRA DE ACESSO: update em `materials` é só admin (API rule da coleção);
 * quem não é admin vê o aviso mas só pode "Manter".
 *
 * Ao gravar usamos custoAoMudarPreco (src/lib/precos.ts): preço de venda é a
 * âncora, custo recalculado pela marcação de 60% — mesma conta da tela de
 * Custos, para o cadastro não ficar com margem falsa.
 */
import { useCallback, useState } from 'react'
import { updateMaterial } from '@/services/api'
import type { Material } from '@/types/flservicos'
import { custoAoMudarPreco } from '@/lib/precos'
import { divergeDoCatalogo } from '@/components/AvisoDivergenciaPreco'
import { brl } from '@/types/crm'
import { toast } from 'sonner'

export function usePrecoCatalogo(materiais: Material[], setMateriais: (m: Material[]) => void) {
  /** material → valor mantido nesta sessão (não avisa de novo pelo MESMO valor) */
  const [mantidos, setMantidos] = useState<Record<string, number>>({})
  /** material gravando agora (desliga o botão para evitar duplo clique) */
  const [atualizandoId, setAtualizandoId] = useState<string | null>(null)

  /** "Manter": o item fica com o valor digitado e o cadastro não muda */
  const manter = useCallback((materialId: string, precoDigitado: number) => {
    setMantidos((prev) => ({ ...prev, [materialId]: Number(precoDigitado) || 0 }))
  }, [])

  /** limpa o "mantido" (ex.: escolheu o produto de novo para lançar) */
  const esquecer = useCallback((materialId: string) => {
    setMantidos((prev) => {
      if (!(materialId in prev)) return prev
      const proximo = { ...prev }
      delete proximo[materialId]
      return proximo
    })
  }, [])

  const atualizarPrecoProduto = useCallback(
    async (materialId: string, precoDigitado: number) => {
      const mat = materiais.find((m) => m.id === materialId)
      if (!mat) return false
      const preco = Number(precoDigitado) || 0
      if (preco <= 0) return false
      setAtualizandoId(materialId)
      try {
        // preço de venda é a âncora: custo recalculado pela marcação padrão
        const { cost } = custoAoMudarPreco(mat, preco)
        const fd = new FormData()
        fd.append('price', String(preco))
        fd.append('cost', String(cost))
        if (mat.cost_estimated === undefined || mat.cost_estimated === null) {
          fd.append('cost_estimated', 'false')
        }
        await updateMaterial(materialId, fd as any)
        // catálogo local sobe junto: o aviso some e a busca já mostra o novo
        setMateriais(materiais.map((m) => (m.id === materialId ? { ...m, price: preco, cost } : m)))
        setMantidos((prev) => {
          if (!(materialId in prev)) return prev
          const proximo = { ...prev }
          delete proximo[materialId]
          return proximo
        })
        toast.success(
          `Preço de "${mat.name}" atualizado no cadastro para ${brl(preco)}. Próximos lançamentos já usam este valor.`,
          { duration: 6000 },
        )
        return true
      } catch (e: any) {
        const msg = e?.response?.data?.message || 'Não foi possível atualizar o preço no cadastro.'
        toast.error(msg, { duration: 8000 })
        console.error('Erro ao atualizar preço do material:', e?.response || e)
        return false
      } finally {
        setAtualizandoId(null)
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [materiais, setMateriais],
  )

  /** true quando o valor digitado diverge do cadastro e ainda não foi mantido */
  const diverge = useCallback(
    (materialId: string | undefined, precoDigitado: number): boolean => {
      if (!materialId) return false
      const mat = materiais.find((m) => m.id === materialId)
      if (!mat) return false
      if (!divergeDoCatalogo(precoDigitado, Number(mat.price || 0))) return false
      const mantido = mantidos[materialId]
      // só esconde quando o valor mantido é EXATAMENTE o digitado agora
      return !(mantido !== undefined && Math.abs(mantido - Number(precoDigitado)) < 0.004)
    },
    [materiais, mantidos],
  )

  /** preço hoje no cadastro (0 = produto ainda sem preço) */
  const precoCatalogo = useCallback(
    (materialId: string | undefined): number => {
      if (!materialId) return 0
      const mat = materiais.find((m) => m.id === materialId)
      return Number(mat?.price || 0)
    },
    [materiais],
  )

  return {
    diverge,
    precoCatalogo,
    manter,
    esquecer,
    atualizarPrecoProduto,
    atualizandoId,
  }
}
