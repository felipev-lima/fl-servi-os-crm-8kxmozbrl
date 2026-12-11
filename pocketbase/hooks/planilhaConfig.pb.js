///
/// Configuração da planilha do Google, para o backup e a auditoria.
///
/// POR QUE EXISTE: o script de auditoria (que roda fora do navegador, no meu
/// ambiente) precisa saber QUAL planilha auditar. O id fica na coleção
/// `settings` (campos `gsheets_*`, migration 0071), mas ler `settings` exige
/// sessão de usuário — e o script só tem o segredo de serviço.
///
/// Devolve o id, o link, o estado e a data da última sincronização. Não expõe
/// nada sensível: são dados que o próprio Felipe vê na tela.
///
/// GET /backend/v1/planilha-config
/// header: X-Arquivador-Secret
routerAdd('GET', '/backend/v1/planilha-config', (e) => {
  const esperado = $secrets.get('ARQUIVADOR_SECRET') || ''
  const enviado = String(e.request.header.get('X-Arquivador-Secret') || '')
  if (esperado === '' || enviado !== esperado) {
    throw new ForbiddenError('Acesso não autorizado.')
  }

  const regs = $app.findRecordsByFilter('settings', '', '', 1, 0)
  if (regs.length === 0) {
    return e.json(200, { gsheets_id: '', gsheets_url: '', gsheets_status: 'PENDENTE' })
  }
  const r = regs[0]
  return e.json(200, {
    gsheets_id: r.getString('gsheets_id'),
    gsheets_url: r.getString('gsheets_url'),
    gsheets_status: r.getString('gsheets_status'),
    gsheets_sincronizado_em: r.getString('gsheets_sincronizado_em'),
    gsheets_linhas: r.getString('gsheets_linhas'),
  })
})
