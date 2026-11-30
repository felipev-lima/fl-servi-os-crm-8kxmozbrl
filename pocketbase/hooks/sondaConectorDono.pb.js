/// SONDA TEMPORÁRIA do suporte Skip (ticket 842648) — somente leitura.
/// Pergunta: o projeto consegue usar a conta do dono (executeAsOwner)?
/// Não grava nada: lê A1 da planilha e devolve só sucesso/erro, sem dados.
/// Será substituída por um arquivo vazio logo após o teste.
routerAdd('GET', '/backend/v1/suporte/sonda-conector-dono', (e) => {
  const esperado = 'f93648e52e30f78c92dd6a3bc1d05623'
  if (String(e.request.header.get('X-Sonda') || '') !== esperado) {
    throw new ForbiddenError('negado')
  }
  const out = {
    executeAsOwnerExiste:
      typeof $connectors !== 'undefined' && typeof $connectors.executeAsOwner === 'function',
  }
  try {
    const r = $connectors.executeAsOwner('GOOGLESHEETS_BATCH_GET', {
      spreadsheet_id: '1SkpvY_ezKPcajUJFXfyiaVrY0CU2340-VjNA1dxb1kM',
      ranges: ['Lancamentos!A1:A1'],
    })
    out.successful = !!(r && r.successful)
    out.error = r && r.error ? String(r.error).slice(0, 400) : null
  } catch (err) {
    out.successful = false
    out.thrown = String(err).slice(0, 400)
  }
  return e.json(200, out)
})
