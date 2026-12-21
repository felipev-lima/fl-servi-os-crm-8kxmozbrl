/**
 * 0083 — Um pedido passa a aceitar 40 fotos (antes: 20).
 *
 * PROBLEMA (21/12/2026, relatado pelo Felipe com print): ao salvar as fotos de
 * entrega de um pedido, o app mostrava o alerta "Something went wrong." e a
 * foto não entrava. Ele estava mandando 28 fotos.
 *
 * Causa: o campo `photos` de `quotes` tem `maxSelect: 20`. Ao enviar 28, o
 * PocketBase recusa o registro inteiro, e o SDK devolve a mensagem genérica
 * "Something went wrong." — que não diz nada a quem está na rua. (O mesmo
 * campo na OS aceita 25; no pedido ficou em 20 desde a criação.)
 *
 * Agora aceita 40. Fotos de celular moderno passam de 5 MB cada; o app já
 * reduz cada uma para ~300 KB antes de enviar (src/lib/imagem.ts), então o
 * tamanho do registro continua sob controle.
 *
 * O limite individual por arquivo (maxSize) NÃO muda: 10 MB.
 */
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('quotes')
    const campo = col.fields.getByName('photos')
    if (campo) {
      campo.maxSelect = 40
      app.save(col)
    }
  },
  (app) => {
    const col = app.findCollectionByNameOrId('quotes')
    const campo = col.fields.getByName('photos')
    if (campo) {
      campo.maxSelect = 20
      app.save(col)
    }
  },
)
