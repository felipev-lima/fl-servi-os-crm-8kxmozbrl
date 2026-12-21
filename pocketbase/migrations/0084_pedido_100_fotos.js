/**
 * 0084 — Pedido passa a aceitar 100 fotos.
 *
 * PEDIDO DO FELIPE (21/12/2026): "coloque até 100 fotos, tem esta
 * possibilidade."
 *
 * Antes: 20 (e o 0083, do mesmo dia, tinha subido para 40).
 *
 * ATENÇÃO AO PESO: 100 fotos no mesmo pedido somam muito. Cada foto sai do
 * app reduzida para ~200–500 KB (src/lib/imagem.ts, lado maior 1920 px, JPEG
 * 85%), então 100 fotos ficam entre 20 e 50 MB num único registro. O envio é
 * feito em UMA requisição, e o servidor tem teto de tamanho de corpo — se
 * estourar, o envio falha. Por isso a tela do pedido NÃO deve mandar as 100 de
 * uma vez: ela envia em lotes (ver `enviarFotosEmLotes` em PedidoPage).
 */
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('quotes')
    const campo = col.fields.getByName('photos')
    if (campo) {
      campo.maxSelect = 100
      app.save(col)
    }
  },
  (app) => {
    const col = app.findCollectionByNameOrId('quotes')
    const campo = col.fields.getByName('photos')
    if (campo) {
      campo.maxSelect = 40
      app.save(col)
    }
  },
)
