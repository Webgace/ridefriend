// Ficheiro: src/utils/configValue.ts | Função: valida links e emails escritos no painel admin
const EMAIL = /^[^\s@,]+@[^\s@,]+\.[^\s@,]+$/;

/** Mensagem de erro para o admin, ou null se o valor servir. Vazio é aceite (limpa o campo). */
export function configValueProblem(key: string, value: string): string | null {
  if (key === 'admin_emails') {
    const emails = value.split(',').map((e) => e.trim());
    return emails.every((e) => EMAIL.test(e)) ? null : 'Escreve emails válidos, separados por vírgula.';
  }
  if (value === '') return null;
  if (key.endsWith('_email')) return EMAIL.test(value) ? null : 'Este email não é válido.';
  if (key.endsWith('_url')) {
    return /^https:\/\/[^\s/]+\.[^\s]+$/.test(value) ? null : 'O link tem de começar por https://';
  }
  return null;
}
