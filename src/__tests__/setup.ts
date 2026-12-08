import { vi } from 'vitest';

// Segredos só para os testes (nunca usados em produção).
process.env.JWT_SECRET = 'test-jwt-secret';
process.env.JWT_REFRESH_SECRET = 'test-jwt-refresh-secret';
process.env.DATABASE_URL =
  'postgresql://test:test@localhost:5432/test?schema=public';
process.env.NODE_ENV = 'test';

// O AuthService simula o envio do e-mail de verificação com console.log
// (incluindo o token); silencia para não poluir a saída dos testes.
vi.spyOn(console, 'log').mockImplementation(() => {});
