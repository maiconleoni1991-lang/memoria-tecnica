# Memória Técnica
PWA de gestão de manutenção industrial. Cadastro de equipamentos, ocorrências, preventivas, documentos, relatórios e backup.

## Publicação
GitHub Pages: Settings → Pages → Deploy from a branch → main → / (root) → Save. A página publicada é pública. Não inclua dados internos, fotos, backups, credenciais nem informações confidenciais neste repositório.

## Sincronização Cloud — v12
- Acesso autenticado e autorizado no banco operacional. O navegador recebe equipamentos e manutenções corretivas sem apagar registros locais.
- Enquanto o aplicativo está visível, a atualização automática verifica a nuvem a cada 30 segundos, ao recuperar a conexão e ao retornar à tela. Falhas transitórias têm novas tentativas limitadas por intervalo; a última atualização confirmada e eventuais divergências ficam sinalizadas.
- O sistema preserva alterações locais divergentes. Alterações cadastradas no próprio navegador, planos preventivos, documentos e fotos permanecem locais e não são enviados à nuvem. Navegadores podem suspender tarefas quando o app está fechado, e a sincronização retoma na próxima abertura.
- O IndexedDB é mantido por navegador. A importação de backup acrescenta IDs ausentes e não substitui registros com IDs existentes. Exporte um backup antes de importar; use somente dispositivos autorizados.
- Antes de uso colaborativo em toda a equipe, valide acesso individual, permissões, envio de registros e arquivos protegidos com aprovação da empresa.

## Instalação
Abra o endereço HTTPS pelo Chrome ou Edge e escolha instalar aplicativo, se disponível. Para atualizar a versão instalada, feche e abra o app com internet; não limpe os dados locais.
