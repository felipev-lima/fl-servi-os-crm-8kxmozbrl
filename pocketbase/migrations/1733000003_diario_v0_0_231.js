/**
 * Diário — v0.0.231: segurança das rotas de clientes e conexões Google.
 *
 * - GET /backend/v1/clientes passa a exigir login (admin ou tecnico), sem
 *   segredo compartilhado.
 * - POST /backend/v1/apagar-cliente passa a exigir login de admin, sem
 *   segredo compartilhado. Nenhum cliente é apagado por esta versão.
 * - Verificação diária das conexões Google: o filtro passa a usar `recordRef`
 *   (campo real que liga a conexão ao usuário), eliminando alertas falsos.
 *
 * Só semeia a linha da versão em `system_updates` (idempotente — procura por
 * `version` antes de criar). Nada é apagado: registros herdados da FL ficam.
 */
migrate(
  (app) => {
    const versao = {
      version: '0.0.231',
      titulo: 'Segurança: rotas de clientes e conexões Google',
      detalhe:
        'A lista de clientes e a exclusão de cliente deixaram de aceitar a senha compartilhada: agora exigem login (lista: admin ou técnico; exclusão: somente admin). A verificação diária das conexões Google passou a reconhecer corretamente as conexões ativas, sem alertas falsos de desconexão.',
      data: '2026-11-30 10:00:00.000Z',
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
      const antigos = app.findRecordsByFilter('system_updates', "version = '0.0.231'", '', 10, 0)
      for (const r of antigos) app.delete(r)
    } catch (_) {}
  },
)
