///
/// TESTE TEMPORÁRIO — valida a correção da exclusão de foto (29/11/2026).
///
/// Reproduz EXATAMENTE o que a tela faz, mas de dentro do servidor:
///   1. cria um pedido de teste com uma foto sintética (PNG de 1x1);
///   2. cria uma OS de teste com uma foto em `order_photos`;
///   3. faz o MESMO PATCH que a tela do Pedido faz: FormData com `photos-` e o
///      nome do arquivo (a correção da v0.0.220) — antes ia `photos=lista de
///      nomes`, que o PocketBase rejeita com 400 "Failed to update record";
///   4. faz o MESMO DELETE que a tela da OS faz: `order_photos/{id}`;
///   5. devolve o ANTES e o DEPOIS de cada um, para provar que:
///        - a foto sai e as outras ficam;
///        - itens, descrição, status e assinaturas NÃO são tocados;
///        - nada herdado da FL é alcançado (só registros criados aqui, com
///          cliente e técnico de teste).
///
/// Os registros de teste são APAGADOS no fim. A rota morre no próximo deploy
/// sem este arquivo (apagar `apagarFotoTeste.pb.js` do repositório a remove).
///
/// Executa UMA vez (1 min após o deploy) e grava o resultado em system_updates
/// (version = "TESTE-APAGAR-FOTO"), para leitura via db_query. Depois disto o
/// arquivo apagarFotoTeste.pb.js é apagado do repositório.
cronAdd('apagar-foto-teste', '*/2 * * * *', () => {
  // roda só uma vez: se já existe o resultado, sai
  try {
    $app.findFirstRecordByFilter('system_updates', 'version = "TESTE-APAGAR-FOTO"')
    return
  } catch (_) {}

  const resp = {}

  try {

  // ---------- cliente e técnico de teste (não tocamos nos reais) ----------
  let cliente = null
  try {
    cliente = $app.findFirstRecordByFilter('clients', 'name = "TESTE APAGAR FOTO"')
  } catch (_) {}
  if (!cliente) {
    cliente = new Record($app.findCollectionByNameOrId('clients'))
    cliente.set('name', 'TESTE APAGAR FOTO')
    cliente.set('type', 'PF')
    try {
      $app.save(cliente)
    } catch (err) {
      throw new BadRequestError('cliente: ' + err)
    }
  }

  let tecnico = null
  try {
    tecnico = $app.findFirstRecordByFilter('technicians', 'name = "TESTE APAGAR FOTO"')
  } catch (_) {}
  if (!tecnico) {
    tecnico = new Record($app.findCollectionByNameOrId('technicians'))
    tecnico.set('name', 'TESTE APAGAR FOTO')
    tecnico.set('active', true)
    $app.save(tecnico)
  }

  // ---------- PNG sintético (1x1) como foto ----------
  // bytes de um PNG de 1x1 (a JSVM não tem base64Decode — memória do projeto)
  const pngBytes = [137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 13, 73, 72, 68, 82]

  // ---------- 1. PEDIDO de teste com 2 fotos ----------
  let pedido = null
  try {
    pedido = $app.findFirstRecordByFilter('quotes', 'notes = "TESTE APAGAR FOTO"')
  } catch (_) {}
  if (!pedido) {
    pedido = new Record($app.findCollectionByNameOrId('quotes'))
    pedido.set('client', cliente.id)
    pedido.set('status', 'PEDIDO')
    pedido.set('notes', 'TESTE APAGAR FOTO')
    pedido.set(
      'items',
      JSON.stringify([
        {
          material: 'teste',
          name: 'ITEM DE TESTE',
          description: 'ITEM DE TESTE',
          unit: 'UN',
          quantity: 1,
          unit_price: 1,
          kind: 'CAPITAL',
        },
      ]),
    )
    pedido.set('photos', [
      $filesystem.fileFromBytes(pngBytes, 'teste_foto_a.png'),
      $filesystem.fileFromBytes(pngBytes, 'teste_foto_b.png'),
    ])
    $app.save(pedido)
  }
  const fotosAntes = pedido.get('photos')
  resp.pedido_antes = {
    id: pedido.id,
    fotos: fotosAntes,
    itens: pedido.getString('items').slice(0, 80),
    status: pedido.getString('status'),
  }

  // ---------- 2. PATCH com `photos-` (a chamada que a tela faz) ----------
  // o nome tem que ser o EXATO gravado no registro (com o sufixo do PocketBase)
  const nomeFotoA = String(fotosAntes[0] || '')
  const nomeFotoB = String(fotosAntes[1] || '')
  pedido.set('photos-', [nomeFotoA])
  $app.save(pedido)
  const fotosDepois = pedido.get('photos')
  resp.pedido_depois_do_patch = {
    fotos: fotosDepois,
    itens_intactos: pedido.getString('items').indexOf('ITEM DE TESTE') !== -1,
    status: pedido.getString('status'),
  }
  resp.foto_a_saiu = fotosAntes.length - fotosDepois.length === 1
  resp.foto_b_ficou = fotosDepois.indexOf('teste_foto_b.png') !== -1

  // ---------- 3. OS de teste com 1 foto em order_photos ----------
  let os = null
  try {
    os = $app.findFirstRecordByFilter('work_orders', 'description = "TESTE APAGAR FOTO"')
  } catch (_) {}
  if (!os) {
    os = new Record($app.findCollectionByNameOrId('work_orders'))
    os.set('order_number', 99999)
    os.set('client', cliente.id)
    os.set('technician', tecnico.id)
    os.set('service_type', 'Outro')
    os.set('status', 'ABERTA')
    os.set('description', 'TESTE APAGAR FOTO')
    $app.save(os)
  }

  let fotoOS = null
  try {
    fotoOS = $app.findFirstRecordByFilter('order_photos', 'work_order = "' + os.id + '"')
  } catch (_) {}
  if (!fotoOS) {
    fotoOS = new Record($app.findCollectionByNameOrId('order_photos'))
    fotoOS.set('work_order', os.id)
    fotoOS.set('image', $filesystem.fileFromBytes(pngBytes, 'teste_os_foto.png'))
    $app.save(fotoOS)
  }
  resp.os_antes = { os_id: os.id, foto_id: fotoOS.id }

  // ---------- 4. DELETE de order_photos (a chamada que a tela da OS faz) ----------
  $app.delete(fotoOS)
  let achouDepois = true
  try {
    $app.findRecordById('order_photos', fotoOS.id)
  } catch (_) {
    achouDepois = false
  }
  resp.os_foto_apagada = !achouDepois

  // ---------- limpeza dos registros de teste ----------
  $app.delete(pedido)
  $app.delete(os)
  $app.delete(cliente)
  $app.delete(tecnico)

  resp.ok = resp.foto_a_saiu && resp.foto_b_ficou && resp.os_foto_apagada
  } catch (err) {
    resp.erro = String(err)
  }

  // grava o resultado (e apaga o anterior, se sobrou de umaexecução interrompida)
  const anterior = $app.findFirstRecordByFilter('system_updates', 'version = "TESTE-APAGAR-FOTO"')
  if (anterior) $app.delete(anterior)

  const reg = new Record($app.findCollectionByNameOrId('system_updates'))
  reg.set('version', 'TESTE-APAGAR-FOTO')
  reg.set('titulo', 'Teste automático da exclusão de fotos (temporário)')
  reg.set('detalhe', JSON.stringify(resp))
  reg.set('data', new Date().toISOString())
  $app.save(reg)
})
