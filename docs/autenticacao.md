# Gauss — Fluxo completo de autenticação

**Versão:** 1.0
**Status:** implementado
**Escopo:** `packages/auth`, `apps/web/src/server`, `apps/web/src/lib/auth-client.ts`, schema de auth em `packages/db` e tela de teste `/auth`

## 1. Visão geral

O Gauss usa **Better Auth** com uma autenticação **sem senha** e **anonymous-first**:

1. O jogador começa uma sessão anônima imediatamente.
2. A passkey (WebAuthn/FIDO2) é o fator principal e permite converter a conta anônima em permanente.
3. TOTP é opcional, mas quando ativo exige **step-up** para operações sensíveis.
4. Códigos de recuperação são uma alternativa de login e de recuperação de acesso.
5. Não existe login por e-mail/senha: `emailAndPassword.enabled` é `false` e nenhum fluxo grava senha em `account.password`.

```mermaid
flowchart LR
    Start(["Jogador chega"]) --> Anon["Sessão anônima"]
    Anon --> Passkey["Cadastra passkey"]
    Passkey --> Perm["Conta permanente<br/>(mesmo user.id)"]
    Perm -. opcional .-> Totp["Ativa TOTP"]
    Totp --> StepUp["Step-up em<br/>operações sensíveis"]
    Perm -. opcional .-> Codes["Gera códigos<br/>de recuperação"]
    Perm --> Login["Login com passkey"]
    Codes --> RecLogin["Login com código<br/>de recuperação"]
```

Princípios de segurança adotados:

- A conta anônima preserva o mesmo `user.id` após a conversão; o progresso não é migrado nem duplicado.
- O step-up é **por sessão** (`session.step_up_at`), não por usuário. Confirmar o TOTP em um dispositivo não libera outro.
- `stepUpAt` é um campo adicional com `input: false`: somente o servidor/Better Auth pode gravá-lo.
- TOTP não pode ser reconfigurado enquanto estiver ativo; é preciso desativar o fator atual primeiro.
- Códigos de recuperação são armazenados apenas como hash SHA-256 e consumidos uma única vez.
- As tabelas de autenticação (`user`, `session`, `account`, `verification`) não usam RLS, porque o Better Auth precisa operar antes de existir um contexto por usuário. As demais tabelas de domínio seguem a estratégia de RLS do projeto.

## 2. Componentes

| Componente | Local | Responsabilidade |
| --- | --- | --- |
| Configuração do Better Auth | `packages/auth/src/index.ts` | Instancia o Better Auth, plugins, sessão, campos adicionais e hooks de usuário |
| Guard de conta anônima | `packages/auth/src/anonymous-guards.ts` | Bloqueia TOTP para contas anônimas |
| Guard de step-up | `packages/auth/src/step-up-guards.ts` | Protege endpoints sensíveis e grava `stepUpAt` após verifyTOTP bem-sucedido |
| Plugin de códigos de recuperação | `packages/auth/src/recovery-codes.ts` | Gera, lista status, revoga e verifica códigos de recuperação |
| Instância web | `apps/web/src/server/auth.ts` | Adiciona `nextCookies()` para cookies em Server Actions/Route Handlers |
| Handler HTTP | `apps/web/src/app/api/auth/[...all]/route.ts` | Expõe o Better Auth em `/api/auth/*` (`nodejs`) |
| Sessão no servidor | `apps/web/src/server/session.ts` | `getServerSession` com cache por request, `requireSession` e `getDbContext` |
| Step-up de actions | `apps/web/src/server/step-up.ts` | `requireTotpStepUp`: lockout, verificação TOTP e liberação por 5 minutos |
| Actions de auth | `apps/web/src/server/actions/auth.actions.ts` | Alterações de e-mail, passkey, TOTP, recuperação e exclusão |
| Client | `apps/web/src/lib/auth-client.ts` | Plugins `anonymous`, `passkey`, `twoFactor` e inferência de campos |
| Tela de teste | `apps/web/src/app/auth/page.tsx` + `auth-tester.tsx` | Exercita todos os fluxos em `/auth` |
| Schema | `packages/db/src/schema/auth.ts` | Tabelas `user`, `session`, `account`, `verification`, `two_factor`, `recovery_code`, `passkey` |

```mermaid
flowchart TB
    subgraph Browser["Navegador"]
        UI["Tela /auth<br/>auth-tester.tsx"]
        Client["authClient<br/>auth-client.ts"]
    end

    subgraph Web["apps/web (servidor)"]
        Handler["Handler HTTP<br/>/api/auth/*"]
        Actions["Server Actions<br/>auth.actions.ts"]
        Session["session.ts<br/>requireSession"]
        StepUp["step-up.ts<br/>requireTotpStepUp"]
        Instance["auth.ts<br/>+ nextCookies"]
    end

    subgraph AuthPkg["packages/auth"]
        Core["Better Auth<br/>index.ts"]
        Guards["Guards<br/>anônimo e step-up"]
        Recovery["Plugin<br/>recovery-codes"]
    end

    DB[("Neon via Drizzle<br/>packages/db")]

    UI --> Client
    UI --> Actions
    Client --> Handler
    Handler --> Instance
    Actions --> Session
    Actions --> StepUp
    Actions --> Instance
    Session --> Instance
    StepUp --> Instance
    StepUp --> DB
    Instance --> Core
    Core --> Guards
    Core --> Recovery
    Core --> DB
    Recovery --> DB
```

### 2.1. Ordem dos plugins

A ordem registrada em `createAuth` é relevante porque os hooks `before` executam na ordem dos plugins:

```text
anonymous
anonymousAccountGuards
passkey
twoFactor
stepUpGuards
recoveryCodes
nextCookies (somente na instância web)
```

## 3. Configuração

### 3.1. Variáveis de ambiente

| Variável | Uso |
| --- | --- |
| `DATABASE_URL` | Conexão Neon usada pelo Drizzle/Better Auth |
| `BETTER_AUTH_SECRET` | Assina cookies, tokens e segredos criptografados do TOTP |
| `BETTER_AUTH_URL` | `baseURL` do Better Auth e origem esperada das passkeys |
| `CORS_ORIGIN` | Origem confiável principal (`trustedOrigins`) |

Origens desktop podem ser adicionadas via `createAuth(..., { desktopOrigins })`.

### 3.2. Sessão e cookies

| Item | Valor |
| --- | --- |
| Validade da sessão | 7 dias (`expiresIn: 60 * 60 * 24 * 7`) |
| Renovação automática | a cada 1 dia (`updateAge`) |
| Sessão "fresh" | 1 hora (`freshAge`), usada por middlewares sensíveis do Better Auth |
| Cache de cookie | desativado (`cookieCache.enabled: false`) |
| `httpOnly` | sempre |
| `sameSite` | `none` em produção; `lax` fora de produção |
| `secure` | `true` em produção |
| Step-up | 5 minutos, controlado por `session.step_up_at` |

`session.stepUpAt` é um campo adicional `date`, opcional e com `input: false`.

### 3.3. Campos adicionais

Usuário:

| Campo | Tipo | Observação |
| --- | --- | --- |
| `role` | `string` | Default `user`; `input: false` |
| `handle` | `string` | Único, opcional; `input: false` |
| `emailIsPlaceholder` | `boolean` | Indica e-mail sintético/removido; `input: false` |

Sessão:

| Campo | Tipo | Observação |
| --- | --- | --- |
| `stepUpAt` | `date` | Última confirmação TOTP da sessão; `input: false` |

### 3.4. E-mail e exclusão

- `emailAndPassword.enabled: false`.
- `user.changeEmail.enabled: true` e `updateEmailWithoutVerification: true`.
- `user.deleteUser.enabled: true`.
- A UI usa actions próprias para alterar/remover e-mail e excluir a conta, mas o endpoint nativo `/change-email` também está protegido por step-up.

## 4. Modelo de dados

### 4.1. Tabelas

| Tabela | Papel |
| --- | --- |
| `user` | Conta, papel, handle, flags de anonimato/placeholder e `twoFactorEnabled` |
| `session` | Sessões ativas, token, expiração, IP/UA e `step_up_at` |
| `account` | Contas de provedores do Better Auth; sem senha nos fluxos atuais |
| `verification` | Tokens temporários do Better Auth e tentativas de step-up |
| `two_factor` | Segredo TOTP criptografado, backup codes criptografados e estado de lockout do Better Auth |
| `recovery_code` | Hash SHA-256 dos códigos de recuperação, um registro por código |
| `passkey` | Credenciais WebAuthn/FIDO2 do usuário |

### 4.2. Relações principais

- `user 1:N session`
- `user 1:N account`
- `user 1:N passkey`
- `user 1:N two_factor`
- `user 1:N recovery_code`
- `session N:1 user`
- `passkey N:1 user`
- `two_factor N:1 user`
- `recovery_code N:1 user`

As FKs de `session`, `passkey`, `two_factor` e `recovery_code` usam `ON DELETE CASCADE`.

```mermaid
erDiagram
    user ||--o{ session : "tem"
    user ||--o{ account : "tem"
    user ||--o{ passkey : "tem"
    user ||--o{ two_factor : "tem"
    user ||--o{ recovery_code : "tem"

    user {
        string id PK
        string email UK
        string role
        string handle UK
        boolean isAnonymous
        boolean emailIsPlaceholder
        boolean twoFactorEnabled
    }
    session {
        string token
        date step_up_at
    }
    two_factor {
        string backup_codes "criptografados"
        int failedVerificationCount
        date lockedUntil
    }
    recovery_code {
        string code_hash UK "SHA-256"
    }
    verification {
        string identifier "step-up-attempts:userId"
        string value "JSON de tentativas"
    }
```

### 4.3. Migrations relacionadas

- `20261212005024_recovery_codes`: cria `recovery_code`.
- `20261212112510_step_up_at`: adiciona `session.step_up_at`.

Migrations não são aplicadas automaticamente pela aplicação. Para aplicar:

```bash
cd packages/db
bun run db:migrate
```

## 5. Estados de conta

| Estado | `isAnonymous` | `twoFactorEnabled` | Pode entrar com passkey | Pode ativar TOTP | Pode gerar recuperação |
| --- | --- | --- | --- | --- | --- |
| Anônima | `true` | `false` | Sim | Não | Não |
| Permanente sem TOTP | `false` | `false` | Sim | Sim | Sim |
| Permanente com TOTP | `false` | `true` | Sim | Não (já ativo) | Sim, com step-up |

```mermaid
stateDiagram-v2
    state "Anônima" as Anon
    state "Permanente sem TOTP" as Perm
    state "Permanente com TOTP" as Totp

    [*] --> Anon : signIn.anonymous
    Anon --> Perm : converter (exige passkey)
    Perm --> Totp : enable + verifyTotp
    Totp --> Perm : desativar (step-up)
    Anon --> [*] : excluir conta
    Perm --> [*] : excluir conta
    Totp --> [*] : excluir conta (step-up)
```

E-mails:

- Conta anônima: e-mail sintético `<algo>@anonymous.gauss.invalid`, `emailIsPlaceholder = true`.
- E-mail removido: `removed-<userId>@anonymous.gauss.invalid`, `emailIsPlaceholder = true`.
- E-mail real: `emailIsPlaceholder = false`; `emailVerified` permanece `false` porque não há fluxo de verificação por e-mail.

## 6. Fluxos

### 6.1. Criar sessão anônima

1. A UI chama `authClient.signIn.anonymous()`.
2. O plugin `anonymous` cria `user` + `session`.
3. O e-mail sintético usa `ANONYMOUS_EMAIL_DOMAIN = "anonymous.gauss.invalid"`.
4. O hook `databaseHooks.user.create.before` calcula `emailIsPlaceholder`.
5. A sessão é gravada no cookie pelo handler/nextCookies.
6. A conta pode navegar e jogar, mas há restrições:
   - não pode ativar TOTP (`ANONYMOUS_TOTP_NOT_ALLOWED`);
   - não pode gerar códigos de recuperação.

```mermaid
sequenceDiagram
    actor J as Jogador
    participant UI as UI / authClient
    participant BA as Better Auth
    participant DB as Banco

    J->>UI: Começar a jogar
    UI->>BA: signIn.anonymous()
    BA->>BA: Gera e-mail sintético
    BA->>BA: user.create.before define emailIsPlaceholder
    BA->>DB: Cria user e session
    BA-->>UI: Cookie de sessão
    UI-->>J: Sessão anônima ativa
```

### 6.2. Cadastrar passkey

1. A UI chama `authClient.passkey.addPasskey()`.
2. O cliente executa a cerimônia WebAuthn e o Better Auth usa:
   - `POST /passkey/generate-register-options`;
   - `POST /passkey/verify-registration`.
3. O endpoint de verificação grava a credencial em `passkey`.
4. Quando TOTP já está ativo, `/passkey/verify-registration` exige step-up recente (`STEP_UP_REQUIRED`).
5. Passkeys podem ter nome, ser listadas e removidas.

```mermaid
sequenceDiagram
    actor J as Jogador
    participant UI as UI / authClient
    participant A as Autenticador
    participant BA as Better Auth
    participant DB as Banco

    J->>UI: Cadastrar passkey
    UI->>BA: generate-register-options
    BA-->>UI: Challenge e opções
    UI->>A: Cerimônia WebAuthn
    A-->>J: Pede confirmação
    J->>A: Confirma
    A-->>UI: Credencial assinada
    UI->>BA: POST /passkey/verify-registration
    alt TOTP ativo sem step-up recente
        BA-->>UI: 403 STEP_UP_REQUIRED
    else Permitido
        BA->>DB: Grava em passkey
        BA-->>UI: Sucesso
    end
```

### 6.3. Converter conta anônima em permanente

1. A UI chama `convertAnonymousToPermanentAction`.
2. A action exige sessão.
3. Se a conta já é permanente, retorna sucesso sem alterações.
4. Se for anônima, exige **pelo menos uma passkey** cadastrada.
5. Atualiza `user.isAnonymous = false` mantendo o mesmo `user.id`.
6. O e-mail sintético permanece até o jogador definir um e-mail real.

A passkey é obrigatória para impedir que uma conta sem nenhum fator de autenticação se torne permanente.

```mermaid
flowchart TD
    A(["convertAnonymousToPermanentAction"]) --> B{"Há sessão?"}
    B -- Não --> E1["401 unauthorized"]
    B -- Sim --> C{"Conta anônima?"}
    C -- Não --> OK1["Sucesso sem alterações"]
    C -- Sim --> D{"Tem pelo menos<br/>uma passkey?"}
    D -- Não --> E2["Erro: conversão recusada"]
    D -- Sim --> F["isAnonymous = false<br/>mesmo user.id"]
    F --> OK2["Conta permanente"]
```

### 6.4. Login com passkey

1. A UI chama `authClient.signIn.passkey()`.
2. O Better Auth executa a cerimônia de autenticação WebAuthn.
3. Em caso de sucesso, uma nova sessão é criada e o cookie é atualizado.
4. O login é discoverable: não exige informar e-mail previamente.

```mermaid
sequenceDiagram
    actor J as Jogador
    participant UI as UI / authClient
    participant A as Autenticador
    participant BA as Better Auth
    participant DB as Banco

    J->>UI: Entrar com passkey
    UI->>BA: signIn.passkey() pede opções
    BA-->>UI: Challenge
    UI->>A: Cerimônia WebAuthn (discoverable)
    J->>A: Escolhe a passkey e confirma
    A-->>UI: Asserção assinada
    UI->>BA: Envia asserção
    BA->>DB: Busca passkey e valida
    alt Válida
        BA->>DB: Cria nova session
        BA-->>UI: Cookie atualizado
    else Inválida
        BA-->>UI: Erro
    end
```

### 6.5. Definir, alterar ou remover e-mail

Fluxo da UI: `updateEmailAction` / `removeEmailAction`.

`updateEmailAction`:

1. Valida o e-mail com Zod.
2. Executa `requireTotpStepUp` (quando TOTP está ativo).
3. Rejeita o domínio reservado `@anonymous.gauss.invalid`.
4. Se o e-mail não mudou, retorna sucesso.
5. Verifica duplicidade em `user.email`.
6. Atualiza `email`, `emailVerified = false` e `emailIsPlaceholder = false`.
7. Conflito de unicidade é convertido em `ConflictError` (`409`).

`removeEmailAction`:

1. Executa `requireTotpStepUp`.
2. Define o e-mail como `removed-<userId>@anonymous.gauss.invalid`.
3. Marca `emailIsPlaceholder = true` e `emailVerified = false`.

O endpoint nativo `/change-email` também está na lista de step-up; a UI prioriza as actions para manter validações e mensagens consistentes.

```mermaid
flowchart TD
    U(["updateEmailAction"]) --> V{"E-mail válido?<br/>(Zod)"}
    V -- Não --> E422["422 validation_error"]
    V -- Sim --> S{"requireTotpStepUp"}
    S -- Falha --> ES["Erro de step-up"]
    S -- OK --> D{"Domínio reservado?"}
    D -- Sim --> ER["Rejeita"]
    D -- Não --> M{"E-mail mudou?"}
    M -- Não --> OK["Sucesso"]
    M -- Sim --> DUP{"Já está em uso?"}
    DUP -- Sim --> E409["409 conflict"]
    DUP -- Não --> UP["Atualiza email<br/>emailVerified = false<br/>emailIsPlaceholder = false"]
    UP --> OK

    R(["removeEmailAction"]) --> S2{"requireTotpStepUp"}
    S2 -- Falha --> ES
    S2 -- OK --> RM["E-mail placeholder removed-userId<br/>emailIsPlaceholder = true<br/>emailVerified = false"]
    RM --> OK
```

### 6.6. Ativar TOTP

1. A conta precisa ser permanente.
2. A UI chama `authClient.twoFactor.enable({ method: "totp" })` (endpoint `/two-factor/enable`).
3. O servidor gera segredo, URI `otpauth://` e backup codes.
4. A UI renderiza o QR code com `qrcode.react` e mostra o URI.
5. O jogador confirma com `authClient.twoFactor.verifyTotp({ code })`.
6. O Better Auth marca `two_factor.verified = true` e `user.twoFactorEnabled = true`.
7. O after hook de `stepUpGuards` grava `session.stepUpAt` **somente se a verificação retornou sucesso**.
8. Quando o enrollment rotaciona a sessão, o hook grava o `stepUpAt` na nova sessão (`ctx.context.newSession?.session ?? session.session`).

Restrições:

- Conta anônima: `ANONYMOUS_TOTP_NOT_ALLOWED`.
- TOTP já ativo: `/two-factor/enable` e `/two-factor/get-totp-uri` retornam `TOTP_URI_LOCKED`.
- Para reconfigurar, é necessário desativar o TOTP atual primeiro.

```mermaid
sequenceDiagram
    actor J as Jogador
    participant UI as UI / authClient
    participant BA as Better Auth + guards
    participant DB as Banco

    J->>UI: Ativar TOTP
    UI->>BA: POST /two-factor/enable
    alt Conta anônima
        BA-->>UI: 400 ANONYMOUS_TOTP_NOT_ALLOWED
    else TOTP já ativo
        BA-->>UI: 403 TOTP_URI_LOCKED
    else Permitido
        BA->>DB: Grava segredo e backup codes criptografados
        BA-->>UI: URI otpauth e backup codes
        UI-->>J: QR code (qrcode.react)
        J->>UI: Código de 6 dígitos
        UI->>BA: verifyTotp(code)
        alt Código válido
            BA->>DB: verified = true e twoFactorEnabled = true
            BA->>DB: after hook grava stepUpAt na sessão atual ou nova
            BA-->>UI: TOTP ativo
        else Código inválido
            BA-->>UI: 401 INVALID_CODE (sem stepUpAt)
        end
    end
```

### 6.7. Step-up (confirmação sensível)

O step-up é exigido quando `user.twoFactorEnabled = true` e a sessão não tem `stepUpAt` recente (até 5 minutos).

No servidor (`requireTotpStepUp`):

1. Exige sessão válida.
2. Sem TOTP ativo, libera imediatamente.
3. Com `stepUpAt` recente, libera sem pedir novo código.
4. Valida se o código tem 6 dígitos.
5. Adquire atomicamente uma licença de verificação (advisory lock + lease) e rejeita se o lockout já estiver ativo.
6. Executa `auth.api.verifyTOTP` **fora de qualquer transação**, sem segurar conexão do pool durante a verificação.
7. Em caso de falha, finaliza a licença e incrementa a tentativa de forma atômica.
8. Em caso de sucesso, finaliza a licença e limpa as tentativas.

```mermaid
flowchart TD
    A(["requireTotpStepUp"]) --> B{"Sessão válida?"}
    B -- Não --> E401["401 unauthorized"]
    B -- Sim --> C{"TOTP ativo?"}
    C -- Não --> OK(["Libera"])
    C -- Sim --> D{"stepUpAt com<br/>até 5 minutos?"}
    D -- Sim --> OK
    D -- Não --> F{"Código com<br/>6 dígitos?"}
    F -- Não --> E422["422 validation_error"]
    F -- Sim --> G["Transação curta<br/>advisory lock + lease"]
    G --> H{"Lockout ativo ou<br/>verificação em andamento?"}
    H -- Sim --> E403["Rejeita"]
    H -- Não --> I["auth.api.verifyTOTP<br/>fora de transação"]
    I --> J{"Código válido?"}
    J -- Não --> K["Finaliza licença<br/>incrementa tentativas"]
    K --> L{"5 falhas?"}
    L -- Sim --> M["Bloqueia por 15 minutos"]
    L -- Não --> ERR["Erro"]
    M --> ERR
    J -- Sim --> N["Finaliza licença<br/>limpa tentativas"]
    N --> OK
```

`verifyStepUpAction` é a exceção ao atalho dos 5 minutos: ela força uma nova validação do código.

Lockout de step-up:

- Máximo: 5 falhas.
- Bloqueio: 15 minutos.
- Licença de verificação: 30 segundos; só existe uma verificação em andamento por usuário.
- Armazenamento: tabela `verification`, identificador `step-up-attempts:<userId>`, valor JSON `{ failed, lockedUntil, pendingUntil, lease }`.
- O lockout de step-up **não escreve** em `two_factor.failedVerificationCount`/`lockedUntil`; esses campos pertencem ao lockout do Better Auth em fluxos de sign-in. Isso evita dupla contagem e contenção na mesma linha.

Na UI:

- O card "Confirmação sensível" recebe o código TOTP.
- O botão "Confirmar código" chama `verifyStepUpAction`, que força uma nova validação TOTP e renova o `stepUpAt` mesmo quando a autorização atual ainda está dentro dos 5 minutos.
- As actions também aceitam o código diretamente, então o botão é conveniente para endpoints chamados direto pelo client (por exemplo, cadastro de passkey e backup codes).

### 6.8. Endpoints protegidos por step-up

| Endpoint | Operação |
| --- | --- |
| `POST /change-email` | Alteração nativa de e-mail do Better Auth |
| `POST /delete-user` | Exclusão da conta |
| `POST /passkey/verify-registration` | Cadastro de nova passkey |
| `POST /passkey/delete-passkey` | Remoção de passkey |
| `POST /recovery-codes/generate` | Geração de códigos de recuperação |
| `POST /recovery-codes/revoke` | Revogação de códigos de recuperação |
| `POST /two-factor/disable` | Desativação do TOTP |
| `POST /two-factor/generate-backup-codes` | Geração de novos backup codes |

Sem `stepUpAt` recente, todos retornam `403 STEP_UP_REQUIRED`.

```mermaid
flowchart TD
    A(["Requisição a /api/auth/*"]) --> B{"Rota na lista<br/>sensível?"}
    B -- Não --> OK(["Segue para o endpoint"])
    B -- Sim --> C{"TOTP ativo?"}
    C -- Não --> OK
    C -- Sim --> D{"stepUpAt recente?"}
    D -- Sim --> OK
    D -- Não --> E["403 STEP_UP_REQUIRED"]
```

O diagrama mostra apenas o guard de step-up; as demais regras de cada endpoint (sessão, conta anônima etc.) continuam valendo.

### 6.9. Backup codes do TOTP

- São gerados junto com o enrollment e retornados por `twoFactor.enable`.
- Podem ser regenerados via `generateBackupCodesAction`.
- A action exige step-up e chama `auth.api.generateBackupCodes`.
- O Better Auth armazena os códigos criptografados em `two_factor.backup_codes`.
- A geração de novos códigos invalida os anteriores.

### 6.10. Códigos de recuperação (plugin próprio)

Formato e armazenamento:

- 10 códigos por padrão (mínimo 1, máximo 20).
- Formato `XXXXX-XXXXX`.
- Alfabeto sem caracteres ambíguos: `23456789ABCDEFGHJKLMNPQRSTUVWXYZ`.
- Normalização remove separadores e caracteres ambíguos (`[^2-9A-HJ-NP-Z]`).
- Persistência: apenas `sha256(normalized)` em `recovery_code.code_hash` (único).
- Consumo: `consumeOne` garante uso único.

Endpoints:

| Endpoint | Comportamento |
| --- | --- |
| `POST /recovery-codes/generate` | Bloqueado para anônimos; apaga os códigos antigos e grava os novos em transação |
| `GET /recovery-codes/status` | Retorna `remaining` |
| `POST /recovery-codes/revoke` | Remove todos os códigos do usuário |
| `POST /recovery-codes/verify` | Valida e consome o código, cria uma nova sessão e atualiza o cookie |

O endpoint de verificação não exige sessão existente: ele é o mecanismo de login por recuperação. Um código já usado retorna erro.

```mermaid
flowchart TD
    A(["POST /recovery-codes/generate"]) --> B{"Conta anônima?"}
    B -- Sim --> E1["Bloqueado"]
    B -- Não --> C{"TOTP ativo sem<br/>step-up recente?"}
    C -- Sim --> E2["403 STEP_UP_REQUIRED"]
    C -- Não --> D["Gera códigos XXXXX-XXXXX"]
    D --> F["Transação: apaga antigos<br/>e grava hashes SHA-256"]
    F --> G["Retorna os códigos ao jogador"]
```

### 6.11. Login com código de recuperação

1. Na tela `/auth`, o jogador informa o código.
2. A UI chama `$fetch("/recovery-codes/verify", { method: "POST", body: { code } })`.
3. O plugin normaliza e faz hash do código.
4. `consumeOne` localiza e remove o registro.
5. O usuário é carregado e uma nova sessão é criada.
6. O cookie de sessão é atualizado.
7. A UI chama `refetch`/`refreshLists` para carregar o estado autenticado.

```mermaid
sequenceDiagram
    actor J as Jogador
    participant UI as Tela /auth
    participant P as Plugin recoveryCodes
    participant DB as Banco

    J->>UI: Informa o código
    UI->>P: POST /recovery-codes/verify
    P->>P: Normaliza e calcula SHA-256
    P->>DB: consumeOne(hash)
    alt Código encontrado
        DB-->>P: Registro removido
        P->>DB: Carrega user e cria session
        P-->>UI: Cookie atualizado
        UI->>UI: refetch e refreshLists
    else Inválido ou já usado
        P-->>UI: Erro
    end
```

### 6.12. Desativar TOTP

1. A UI chama `disableTotpAction` com o código de step-up.
2. A action executa `requireTotpStepUp`.
3. Chama `auth.api.disableTwoFactor`.
4. O Better Auth remove o registro de `two_factor`, marca `user.twoFactorEnabled = false` e rotaciona a sessão.
5. A UI limpa o setup local e recarrega a sessão.

```mermaid
sequenceDiagram
    participant UI as UI
    participant Ac as disableTotpAction
    participant S as requireTotpStepUp
    participant BA as Better Auth
    participant DB as Banco

    UI->>Ac: Código TOTP
    Ac->>S: Verifica step-up
    alt Negado
        S-->>Ac: Erro
        Ac-->>UI: ok false
    else Liberado
        S-->>Ac: OK
        Ac->>BA: auth.api.disableTwoFactor
        BA->>DB: Remove two_factor e twoFactorEnabled = false
        BA->>DB: Rotaciona a sessão
        Ac-->>UI: ok true
        UI->>UI: Limpa setup e recarrega sessão
    end
```

### 6.13. Excluir conta

1. A UI pede confirmação.
2. `deleteAccountAction` executa `requireTotpStepUp`.
3. Chama `auth.api.deleteUser`.
4. O usuário é removido e as FKs em cascata limpam sessões, passkeys, TOTP e códigos de recuperação.

```mermaid
flowchart TD
    A(["Excluir conta"]) --> B{"Jogador confirma?"}
    B -- Não --> X["Cancela"]
    B -- Sim --> C["deleteAccountAction"]
    C --> D{"requireTotpStepUp"}
    D -- Negado --> E["Erro"]
    D -- Liberado --> F["auth.api.deleteUser"]
    F --> G["Remove user"]
    G --> H["CASCADE: session, passkey,<br/>two_factor, recovery_code"]
```

### 6.14. Gerenciar sessões

A tela `/auth` expõe:

- `authClient.listSessions()`;
- `authClient.revokeSession({ token })`;
- `authClient.revokeOtherSessions()`;
- `authClient.signOut()`.

O step-up não é exigido para listar/revogar sessões na UI atual. A revogação de outras sessões não concede step-up à sessão restante.

## 7. Guards e erros

### 7.1. Guards

| Guard | Regra | Erro |
| --- | --- | --- |
| `anonymousAccountGuards` | `POST /two-factor/enable` com `user.isAnonymous` | `400 ANONYMOUS_TOTP_NOT_ALLOWED` |
| `stepUpGuards` (TOTP ativo) | `/two-factor/enable` ou `/two-factor/get-totp-uri` com `user.twoFactorEnabled` | `403 TOTP_URI_LOCKED` |
| `stepUpGuards` (rotas sensíveis) | Rota da lista + TOTP ativo + `stepUpAt` ausente/expirado | `403 STEP_UP_REQUIRED` |
| after hook de `verify-totp` | Só grava `stepUpAt` quando `ctx.context.returned` não é `APIError` | — |

### 7.2. Códigos de erro relevantes

| Código | HTTP | Origem |
| --- | --- | --- |
| `STEP_UP_REQUIRED` | 403 | Guard de endpoints sensíveis |
| `TOTP_URI_LOCKED` | 403 | TOTP já ativo |
| `ANONYMOUS_TOTP_NOT_ALLOWED` | 400 | Conta anônima tentando ativar TOTP |
| `INVALID_CODE` | 401 | Código TOTP inválido no `verifyTOTP` |
| `INVALID_TWO_FACTOR_COOKIE` | 401 | Fluxo de sign-in 2FA sem cookie válido |
| `unauthorized` | 401 | `UnauthorizedError` das actions/sessão |
| `forbidden` | 403 | `ForbiddenError` (lockout de step-up, etc.) |
| `conflict` | 409 | E-mail já em uso |
| `validation_error` | 422 | Dados inválidos/código malformado |
| `internal_error` | 500 | Erro inesperado nas actions |

As Server Actions retornam `{ ok: true, data }` ou `{ ok: false, error: { code, message } }`, nunca lançam erros de negócio para o cliente.

## 8. Actions de autenticação

| Action | Step-up | Efeito |
| --- | --- | --- |
| `updateEmailAction` | Sim, com TOTP ativo | Define e-mail real, valida domínio/unicidade |
| `removeEmailAction` | Sim, com TOTP ativo | Define e-mail placeholder de removido |
| `convertAnonymousToPermanentAction` | Não | Exige passkey e marca `isAnonymous = false` |
| `disableTotpAction` | Sim, com TOTP ativo | Desativa TOTP |
| `generateBackupCodesAction` | Sim, com TOTP ativo | Regenera backup codes do Better Auth |
| `verifyStepUpAction` | Sim, com TOTP ativo | Força a validação do código e renova `stepUpAt` |
| `deletePasskeyAction` | Sim, com TOTP ativo | Remove passkey via Better Auth |
| `generateRecoveryCodesAction` | Sim, com TOTP ativo | Gera códigos de recuperação |
| `getRecoveryCodeStatusAction` | Não | Consulta códigos restantes |
| `revokeRecoveryCodesAction` | Sim, com TOTP ativo | Revoga códigos de recuperação |
| `deleteAccountAction` | Sim, com TOTP ativo | Exclui a conta |

Observação: `requireTotpStepUp` libera automaticamente quando `stepUpAt` ainda é recente, então o código só é exigido depois de 5 minutos ou em uma sessão nova.

## 9. Client e tela de teste

`authClient` registra:

- `anonymousClient()`;
- `passkeyClient()`;
- `twoFactorClient()`;
- `inferAdditionalFields<typeof auth>()`.

A tela `/auth` (`auth-tester.tsx`) exercita:

- sessão anônima, passkey sign-in e sign-out;
- cadastro/listagem/remoção de passkeys;
- enrollment de TOTP com QR code;
- confirmação de step-up;
- backup codes e códigos de recuperação;
- login por código de recuperação;
- alteração/remoção de e-mail;
- conversão de conta anônima;
- listagem/revogação de sessões;
- exclusão de conta.

A tela reseta o estado quando `userId`/`isAnonymous` muda, descarta respostas antigas por época de request e usa a action de desativação de TOTP em vez de chamar o endpoint direto.

## 10. Testes e validação

Os fluxos são cobertos por `apps/web/src/server/auth-flows.test.ts` usando `memoryAdapter` do Better Auth (sem tocar no Neon):

- normalização/hash de códigos de recuperação;
- geração, consumo único, regeneração e revogação;
- bloqueio de recuperação para anônimos;
- bloqueio de TOTP para anônimos;
- enrollment de TOTP;
- bloqueio de `get-totp-uri` e de novo `enable` com TOTP ativo;
- step-up obrigatório em endpoints sensíveis;
- chamadas HTTP diretas a `generate`/`revoke` de recuperação sem step-up;
- `get-totp-uri` e novo `enable` via HTTP não expõem semente com TOTP ativo;
- código TOTP errado **não** concede step-up;
- verifyTOTP válido libera `disableTwoFactor`;
- geração de recuperação exige step-up quando TOTP está ativo.

Comandos:

```bash
cd apps/web
bun test
bun run check-types
bun run build

cd ../../packages/auth
bun run check-types

cd ../db
bun run check-types
```

## 11. Decisões e cuidados

- **Sem senha:** não há recuperação por senha, reset por e-mail ou credencial `credential` com `password`.
- **Passkey obrigatória para conversão:** evita conta permanente sem fator de autenticação.
- **TOTP reconfigurável apenas após desativar:** impede substituir o segredo de um fator ativo sem prova de posse.
- **Step-up por sessão:** uma confirmação em um dispositivo não libera outro.
- **`stepUpAt` somente no servidor:** `input: false` impede gravação pelo client.
- **After hook só em sucesso:** um código errado não pode liberar a sessão.
- **Tentativas de step-up separadas de `two_factor`:** evita dupla contagem com o lockout do Better Auth e evita contenção na mesma linha.
- **`verifyTOTP` fora da transação:** o lockout é atualizado depois da verificação, sem manter transação/conexão aberta durante chamadas do Better Auth.
- **Admissão atômica:** o lockout e a licença de verificação são checados/gravados em transação curta com advisory lock; não há duas verificações concorrentes do mesmo usuário.
- **Recuperação com hash + uso único:** o valor em texto claro nunca é persistido.
- **E-mail placeholder reservado:** o domínio `anonymous.gauss.invalid` não pode ser escolhido como e-mail real.
- **Auth tables sem RLS:** decisão intencional documentada na migration de RLS; o isolamento de dados de domínio continua via `withDbContext`.

## 12. Arquivos de referência

| Arquivo | Conteúdo |
| --- | --- |
| `packages/auth/src/index.ts` | Configuração, plugins, sessão, cookies e hooks de usuário |
| `packages/auth/src/step-up-guards.ts` | Rotas sensíveis, TTL de 5 minutos e hook de `stepUpAt` |
| `packages/auth/src/anonymous-guards.ts` | Bloqueio de TOTP anônimo |
| `packages/auth/src/recovery-codes.ts` | Plugin de códigos de recuperação |
| `apps/web/src/server/step-up.ts` | `requireTotpStepUp`, lockout e tentativas |
| `apps/web/src/server/actions/auth.actions.ts` | Actions de e-mail, passkey, TOTP, recuperação e conta |
| `apps/web/src/server/session.ts` | Sessão cacheada e `requireSession` |
| `apps/web/src/server/auth.ts` | Instância web com `nextCookies` |
| `apps/web/src/app/api/auth/[...all]/route.ts` | Handler HTTP do Better Auth |
| `apps/web/src/lib/auth-client.ts` | Client Better Auth |
| `apps/web/src/components/auth-tester.tsx` | UI de teste de todos os fluxos |
| `apps/web/src/server/auth-flows.test.ts` | Testes de auth com `memoryAdapter` |
| `packages/db/src/schema/auth.ts` | Schema das tabelas de autenticação |

## 13. Sobre os e-mails

Atualmente, os endereços de e-mail possuem caráter provisório no fluxo de autenticação. Embora possam ser cadastrados ou alterados, ainda não são utilizados como mecanismo de verificação ou recuperação de contas.

Quando um provedor de envio for implementado, todos os usuários que cadastraram um endereço de e-mail real deverão realizar sua verificação por meio de OTP ou link de confirmação.

A verificação de e-mail é independente da existência de uma passkey. São mecanismos distintos que comprovam o controle de canais diferentes de autenticação.

**Política futura de recuperação de contas:**

- Usuários que possuírem um e-mail real cadastrado deverão verificá-lo para habilitar sua utilização como mecanismo de recuperação.
- Usuários que não possuírem um e-mail real deverão adicionar e verificar um endereço para habilitar esse mecanismo.
- A recuperação por e-mail será uma alternativa para situações em que o usuário perder o acesso às suas passkeys, códigos de recuperação e ao TOTP.

A implementação dessa política ocorrerá após a integração com um provedor de envio de e-mails.

## 14. Próximos passos sugeridos

1. Adicionar verificação de e-mail real quando houver provedor de envio.
2. Avaliar rate limiting dedicado para `/recovery-codes/verify` e `/two-factor/verify-totp`.
3. Adicionar testes de lockout de step-up (5 falhas → 15 minutos).
4. Avaliar step-up também para revogação de outras sessões e alteração de passkey.
5. Documentar a política de retenção de `verification` usada pelo step-up e pelo Better Auth.