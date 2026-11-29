/**
 * 0081 — Diário: aviso de divergência de preço ao digitar item.
 *
 * PEDIDO DO FELIPE (29/11/2026): "quando faço a digitação do preço do produto
 * e está incorreto (diferente do preço cadastrado), o app não pergunta se eu
 * quero atualizar ou manter o preço anterior... eu já vou atualizando o
 * sistema com os preços atualizados e assim não precisaria depois atualizar
 * item por item manualmente."
 *
 * Não muda schema: apenas semeia a linha da versão no diário `system_updates`
 * (idempotente — procura por `version` antes de criar; nada é apagado nunca —
 * registros herdados).
 */
migrate(
  (app) => {
    const versao = {
      version: '0.0.221',
      titulo: 'Aviso de preço diferente do cadastrado (Pedido e OS)',
      detalhe:
        'Ao digitar um valor unitário diferente do preço cadastrado do produto, o app avisa junto ao item e oferece: Atualizar preço do produto no cadastro (vale para os próximos lançamentos) ou Manter o valor só neste lançamento. Nada é gravado no cadastro sem clique do usuário.',
      data: '2026-11-29 10:00:00.000Z',
    }

    const jaTem = app.findRecordsByFilter(
      'system_updates',
      "version = '" + versao.version + "'",
      '',
      1,
      0,
    )
    if (jaTem.length > 0) return

    const updates = app.findCollectionByNameOrId('system_updates')
    const reg = new Record(updates)
    reg.set('version', versao.version)
    reg.set('titulo', versao.titulo)
    reg.set('detalhe', versao.detalhe)
    reg.set('data', versao.data)
    app.save(reg)
  },
  (app) => {
    // volta atrás apenas da linha desta versão (nunca apaga os dados herdados)
    try {
      const antigos = app.findRecordsByFilter('system_updates', "version = '0.0.221'", '', 10, 0)
      for (const r of antigos) app.delete(r)
    } catch (_) {}
  },
)
