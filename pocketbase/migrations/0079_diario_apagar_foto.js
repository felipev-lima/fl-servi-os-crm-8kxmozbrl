/**
 * 0079 — Diário: botão de apagar foto salva no Pedido e na OS.
 *
 * PEDIDO DO FELIPE (28/11/2026): "eu quero retirar essas fotos da OS e até do
 * pedido porque foram anexadas as fotos erradas — você consegue gerar um botão
 * pra que eu possa apagar fotos que já foram salvas?"
 *
 * Não muda schema: apenas semeia a linha da versão no diário
 * `system_updates` (idempotente — procura por `version` antes de criar;
 * nada é apagado nunca — registros herdados).
 */
migrate(
  (app) => {
    const versao = {
      version: '0.0.214',
      titulo: 'Apagar foto salva no Pedido e na OS',
      detalhe:
        'Nova lixeira em cada foto já anexada (só admin): confirmação "Apagar esta foto?", a foto sai do registro e do PDF gerado depois; itens, valores, descrição e assinaturas ficam intactos.',
      data: '2026-11-28 20:00:00.000Z',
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
      const antigos = app.findRecordsByFilter('system_updates', "version = '0.0.214'", '', 10, 0)
      for (const r of antigos) app.delete(r)
    } catch (_) {}
  },
)
