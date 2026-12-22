// Ficheiro: src/utils/__tests__/configValue.test.ts | Função: validação dos campos do painel admin
import { configValueProblem } from '@utils/configValue';

it('só aceita links https e emails válidos', () => {
  expect(configValueProblem('terms_url', 'https://exemplo.pt/termos')).toBeNull();
  expect(configValueProblem('terms_url', '')).toBeNull();
  expect(configValueProblem('terms_url', 'javascript:alert(1)')).not.toBeNull();
  expect(configValueProblem('support_email', 'ajuda@exemplo.pt')).toBeNull();
  expect(configValueProblem('support_email', 'ajuda')).not.toBeNull();
});

it('não deixa a lista de admins vazia ou mal escrita', () => {
  expect(configValueProblem('admin_emails', 'a@b.pt, c@d.pt')).toBeNull();
  expect(configValueProblem('admin_emails', '')).not.toBeNull();
  expect(configValueProblem('admin_emails', 'a@b.pt;c@d.pt')).not.toBeNull();
});
