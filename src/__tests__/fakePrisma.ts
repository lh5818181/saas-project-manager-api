// Fake em memória do PrismaClient, cobrindo apenas as operações que os
// services da API usam (user e project). Permite testar rotas e regras de
// negócio sem um PostgreSQL de verdade.

export interface FakeUser {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  emailVerified: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface FakeProject {
  id: string;
  name: string;
  description: string | null;
  color: string;
  status: string;
  ownerId: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface FakeMember {
  id: string;
  projectId: string;
  userId: string;
  role: string;
  joinedAt: Date;
}

export function createFakePrisma() {
  const users: FakeUser[] = [];
  const projects: FakeProject[] = [];
  const members: FakeMember[] = [];
  let seq = 1;
  const nextId = () => `fake-${seq++}`;

  const user = {
    findUnique: async ({ where }: any) => {
      if (where.email) return users.find((u) => u.email === where.email) ?? null;
      if (where.id) return users.find((u) => u.id === where.id) ?? null;
      return null;
    },
    create: async ({ data, select }: any) => {
      const created: FakeUser = {
        id: nextId(),
        name: data.name,
        email: data.email,
        passwordHash: data.passwordHash,
        emailVerified: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      users.push(created);
      if (!select) return created;
      const out: Record<string, unknown> = {};
      for (const key of Object.keys(select)) {
        if (select[key]) out[key] = (created as unknown as Record<string, unknown>)[key];
      }
      return out;
    },
    update: async ({ where, data }: any) => {
      const found = users.find((u) => u.id === where.id);
      if (!found) throw new Error('Record to update not found.');
      Object.assign(found, data, { updatedAt: new Date() });
      return found;
    },
  };

  const project = {
    create: async ({ data }: any) => {
      const created: FakeProject = {
        id: nextId(),
        name: data.name,
        description: data.description ?? null,
        color: '#3B82F6',
        status: 'active',
        ownerId: data.ownerId,
        createdAt: new Date(),
        updatedAt: new Date(),
      };
      projects.push(created);
      const member = data.members?.create;
      if (member) {
        members.push({
          id: nextId(),
          projectId: created.id,
          userId: member.userId,
          role: member.role ?? 'member',
          joinedAt: new Date(),
        });
      }
      return created;
    },
    findMany: async ({ where, orderBy }: any) => {
      let list = projects;
      if (where?.OR) {
        list = projects.filter((p) =>
          where.OR.some((cond: any) => {
            if (cond.ownerId) return p.ownerId === cond.ownerId;
            if (cond.members?.some) {
              return members.some(
                (m) => m.projectId === p.id && m.userId === cond.members.some.userId,
              );
            }
            return false;
          }),
        );
      }
      if (orderBy?.createdAt === 'desc') {
        list = [...list].sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
      }
      return list;
    },
    update: async ({ where, data }: any) => {
      const found = projects.find((p) => p.id === where.id && p.ownerId === where.ownerId);
      if (!found) throw new Error('Record to update not found.');
      Object.assign(found, data, { updatedAt: new Date() });
      return found;
    },
    delete: async ({ where }: any) => {
      const index = projects.findIndex(
        (p) => p.id === where.id && p.ownerId === where.ownerId,
      );
      if (index === -1) throw new Error('Record to delete does not exist.');
      const [removed] = projects.splice(index, 1);
      return removed;
    },
  };

  const prisma = {
    user,
    project,
    $queryRaw: async () => [{ '?column?': 1 }],
  };

  return { prisma, store: { users, projects, members } };
}

export type FakePrisma = ReturnType<typeof createFakePrisma>;
