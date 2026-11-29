/**
 * 0082 — Limpeza da linha de teste TESTE-APAGAR-FOTO do diário.
 *
 * A linha version='TESTE-APAGAR-FOTO' foi criada por NÓS (hook temporário
 * apagarFotoTeste.pb.js, cron a cada 2 min) só para validar o diário de
 * administradores. Não é registro herdado da FL — e por isso pode sair.
 * O hook já foi removido do repositório; esta migration apaga a linha que
 * ele deixou gravada (idempotente: em banco limpo não faz nada).
 *
 * REGRA ABSOLUTA preservada: nenhum registro HERDADO da FL é tocado.
 */
migrate(
  (app) => {
    try {
      const teste = app.findRecordsByFilter(
        'system_updates',
        "version = 'TESTE-APAGAR-FOTO'",
        '',
        10,
        0,
      )
      for (const r of teste) app.delete(r)
    } catch (_) {
      // coleção ausente ou banco limpo: nada a fazer
    }
  },
  (app) => {
    // nothing to restore
    void app
  },
)
