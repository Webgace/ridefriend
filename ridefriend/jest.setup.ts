// Ficheiro: jest.setup.ts | Função: env de teste para jest-expo (P11)
// jest-expo (via babel-preset-expo) faz inline das EXPO_PUBLIC_* em build time.
// Definir as variáveis aqui (antes do babel transform) garante que os módulos
// que lêem process.env.EXPO_PUBLIC_X recebem valores válidos durante os testes.
process.env.EXPO_PUBLIC_SUPABASE_URL = 'http://localhost:54321';
process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY = 'test-anon-key';
