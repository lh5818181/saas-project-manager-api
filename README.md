# SaaS Project Manager - API 🚀

API robusta para gerenciamento de projetos e tarefas (Kanban), construída com Node.js, TypeScript e Prisma.

## 🛠️ Tecnologias
- **Node.js** & **Express**
- **TypeScript**
- **Prisma ORM** (PostgreSQL via Docker)
- **Zod** (Validação)
- **JWT** (Autenticação)
- **BcryptJS** (Segurança)

## 🏗️ Como rodar o projeto
1. Clone o repositório.
2. Configure o seu `.env` (baseado no `.env.example` — os valores de banco já batem com o `docker-compose.yml`).
3. Suba o banco de dados: `docker-compose up -d`.
4. Rode as migrações: `npx prisma migrate dev`.
5. Inicie o servidor em desenvolvimento: `npm run dev`.

### Produção
```bash
npm run build   # compila TypeScript para dist/
npm start       # roda node dist/server.js
```

### Scripts
| Comando | O que faz |
|---|---|
| `npm run dev` | Servidor em desenvolvimento (ts-node-dev) |
| `npm run build` | Compila o TypeScript (`tsc`) |
| `npm start` | Roda a versão compilada (`node dist/server.js`) |
| `npm test` | Roda os testes (Vitest + Supertest) |
| `npm run test:watch` | Testes em modo watch |

### Testes
Os testes usam um fake em memória do Prisma (`src/__tests__/fakePrisma.ts`), então **não precisam de PostgreSQL**: cobrem autenticação (registro, login, verificação de e-mail, acesso a rotas protegidas) e projetos (CRUD e permissões de dono).

## 🚀 Funcionalidades Implementadas (Fase 1)

- **Autenticação Segura:**
  - [x] Registro de usuários com senhas criptografadas (Bcrypt).
  - [x] Login com geração de Access Token (JWT) e Refresh Token.
  - [x] Verificação de e-mail via link único (Simulado via console).
  - [x] Logout funcional para sinalização ao cliente.
- **Segurança e Validação:**
  - [x] Validação de dados de entrada com Zod.
  - [x] Middleware de Autenticação para proteção de rotas.
  - [x] Middleware de Verificação para exigir e-mail validado.
- **Banco de Dados:**
  - [x] Modelagem completa via Prisma (User, Project, Task, Member, etc).

- **Gerenciamento de Projetos (CRUD):**
  - [x] Criação de projetos vinculados ao usuário.
  - [x] Listagem apenas de projetos onde o usuário é dono ou membro.
  - [x] Edição e Exclusão protegidas (apenas o dono pode realizar).

- **Gerenciamento de Tarefas & Status Kanban:**
  - [x] Criação de tarefas vinculadas a um projeto específico.
  - [x] Listagem de todas as tarefas pertencentes a um projeto.
  - [x] Atualização dinâmica de tarefas (mudança de título, descrição e prioridade).
  - [x] Movimentação de status no Kanban (simulação de fluxo de *Todo* para *Doing*/*Done*).
  - [x] Exclusão completa de tarefas do projeto.