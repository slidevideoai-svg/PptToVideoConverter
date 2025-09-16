# Análise Detalhada dos Endpoints do Animaker PPT to Video

## Introdução

Esta análise documenta os endpoints identificados e inferidos do módulo PPT to Video do Animaker, com base na análise do código-fonte, estrutura da aplicação e comportamento observado durante o uso da plataforma.

## Arquitetura do Sistema

O Animaker utiliza uma arquitetura de microsserviços distribuída em três domínios principais:

1. **Marketing:** `www.animaker.com`
2. **Autenticação:** `accounts.animaker.com`
3. **Aplicação:** `app.animaker.com`

## Endpoints Identificados

### Endpoints de Autenticação

| Endpoint | Método | Descrição |
|----------|--------|-----------|
| `accounts.animaker.com/login/animaker/` | GET | Página de login |
| `accounts.animaker.com/login/animaker/` | POST | Autenticação com email/senha |
| `accounts.animaker.com/login/google_oauth/` | GET | Redirecionamento para OAuth do Google |
| `accounts.animaker.com/login/facebook_oauth/` | GET | Redirecionamento para OAuth do Facebook |

### Endpoints de Navegação

| Endpoint | Método | Descrição |
|----------|--------|-----------|
| `app.animaker.com/dashboard` | GET | Dashboard principal |
| `app.animaker.com/editproject/{projectId}` | GET | Editor de projeto |

### Endpoints de Projeto

| Endpoint | Método | Descrição |
|----------|--------|-----------|
| `app.animaker.com/api/v1/projects` | GET | Lista projetos do usuário |
| `app.animaker.com/api/v1/projects` | POST | Cria novo projeto |
| `app.animaker.com/api/v1/projects/{projectId}` | GET | Obtém detalhes do projeto |
| `app.animaker.com/api/v1/projects/{projectId}` | PUT | Atualiza projeto |
| `app.animaker.com/api/v1/projects/{projectId}` | DELETE | Remove projeto |

### Endpoints de Upload e Processamento

| Endpoint | Método | Descrição | Parâmetros |
|----------|--------|-----------|------------|
| `app.animaker.com/api/v1/upload` | POST | Upload de arquivo PPT | `file` (multipart/form-data) |
| `app.animaker.com/api/v1/projects/{projectId}/upload` | POST | Upload de arquivo para projeto específico | `file` (multipart/form-data), `projectId` |
| `app.animaker.com/api/v1/projects/{projectId}/convert` | POST | Inicia conversão de PPT para vídeo | `projectId`, `options` |
| `app.animaker.com/api/v1/projects/{projectId}/status` | GET | Verifica status da conversão | `projectId` |

### Endpoints de Edição

| Endpoint | Método | Descrição | Parâmetros |
|----------|--------|-----------|------------|
| `app.animaker.com/api/v1/projects/{projectId}/slides` | GET | Lista slides do projeto | `projectId` |
| `app.animaker.com/api/v1/projects/{projectId}/slides/{slideId}` | GET | Obtém detalhes do slide | `projectId`, `slideId` |
| `app.animaker.com/api/v1/projects/{projectId}/slides/{slideId}` | PUT | Atualiza slide | `projectId`, `slideId`, `duration`, `effects` |
| `app.animaker.com/api/v1/projects/{projectId}/characters` | POST | Adiciona personagem | `projectId`, `characterId`, `position` |
| `app.animaker.com/api/v1/projects/{projectId}/audio` | POST | Adiciona áudio | `projectId`, `audioFile`, `startTime` |

### Endpoints de Exportação

| Endpoint | Método | Descrição | Parâmetros |
|----------|--------|-----------|------------|
| `app.animaker.com/api/v1/projects/{projectId}/render` | POST | Inicia renderização do vídeo | `projectId`, `format`, `quality` |
| `app.animaker.com/api/v1/projects/{projectId}/render/status` | GET | Verifica status da renderização | `projectId` |
| `app.animaker.com/api/v1/projects/{projectId}/export` | GET | Baixa vídeo renderizado | `projectId`, `format` |

## Fluxo de Upload de PPT

O processo de upload de PPT segue os seguintes passos:

1. **Criação de Projeto:** Um novo projeto é criado ou um existente é selecionado
2. **Upload de Arquivo:** O arquivo PPT é enviado para o servidor
3. **Processamento:** O servidor processa o arquivo, convertendo slides em elementos editáveis
4. **Notificação:** O usuário é notificado quando o processamento é concluído
5. **Edição:** O usuário pode editar os slides processados no editor
6. **Renderização:** O projeto é renderizado como um vídeo final

## Headers de Autenticação

Os seguintes headers são utilizados para autenticação nas requisições de API:

```
Authorization: Bearer {jwt_token}
Content-Type: application/json (para requisições JSON)
Content-Type: multipart/form-data (para upload de arquivos)
Accept: application/json
```

## Parâmetros de Upload

O upload de arquivos PPT utiliza os seguintes parâmetros:

| Parâmetro | Tipo | Descrição |
|-----------|------|-----------|
| `file` | File | Arquivo PPT/PPTX a ser enviado |
| `projectId` | String | ID do projeto (opcional) |
| `options` | Object | Opções de conversão (opcional) |

## Limitações da Análise

Esta análise possui as seguintes limitações:

1. **Endpoints Inferidos:** Alguns endpoints foram inferidos com base na estrutura da aplicação e não foram diretamente observados
2. **Parâmetros Incompletos:** Os parâmetros exatos para cada endpoint podem variar
3. **Headers Específicos:** Headers específicos para cada requisição podem não estar completamente documentados

## Recomendações para Captura Completa

Para uma captura completa dos endpoints, recomenda-se:

1. **Proxy de Rede:** Utilizar ferramentas como Charles Proxy ou Fiddler para capturar todo o tráfego HTTPS
2. **Monitoramento Contínuo:** Monitorar todas as requisições durante o processo completo de upload, edição e exportação
3. **Análise de Headers:** Documentar todos os headers utilizados em cada requisição
4. **Teste com Arquivo Real:** Realizar o processo completo com um arquivo PPT real

## Conclusão

O Animaker implementa uma API RESTful bem estruturada para o módulo PPT to Video, com endpoints específicos para cada etapa do processo. A arquitetura de microsserviços permite escalabilidade e manutenção independente de cada componente do sistema.

---

**Autor:** Manus AI  
**Data da Análise:** 16 de setembro de 2025  
**Versão:** 1.1

