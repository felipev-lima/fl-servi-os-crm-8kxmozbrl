/// Restringe a leitura da coleção `settings` a administradores.
///
/// Antes, listRule e viewRule estavam vazias (leitura pública): qualquer visitante
/// lia os dados da empresa e os caminhos dos arquivos. Agora só um usuário
/// autenticado com papel `admin` lê. A escrita já era restrita a admin e não muda.
///
/// A rota pb_hooks de planilha (`/backend/v1/planilha-config`) lê a coleção com
/// `$app`, que ignora regras de acesso, então continua funcionando com o segredo.
///
/// Reverter NÃO reabre a leitura pública de propósito: o down é vazio para que
/// um rollback nunca volte a expor os dados da empresa.
migrate(
  (app) => {
    const col = app.findCollectionByNameOrId('settings')
    col.listRule = "@request.auth.role = 'admin'"
    col.viewRule = "@request.auth.role = 'admin'"
    app.save(col)
  },
  (app) => {
    // intencionalmente vazio: ver comentário acima
  },
)
