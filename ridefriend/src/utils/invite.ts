// Ficheiro: src/utils/invite.ts | Função: link da loja e formato do código de convite
// O link não leva o id do utilizador nem parâmetros de seguimento: quem recebe vê um
// endereço normal da Play Store, e o convite é o código (ver inviteCodes.service.ts).
// Quando ridefriend.app tiver landing page e Universal/App Links, trocar por esse domínio.

const ANDROID_PACKAGE = 'com.friendride.app';
export const APP_DOWNLOAD_URL = `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`;

export const INVITE_CODE_LENGTH = 8;

/** Limpa o que o utilizador escreveu ou colou: "abcd-efgh" → "ABCDEFGH". */
export function normalizeInviteCode(input: string): string {
  return input
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, INVITE_CODE_LENGTH);
}

/** "ABCDEFGH" → "ABCD-EFGH", também enquanto se escreve. */
export function formatInviteCode(input: string): string {
  const code = normalizeInviteCode(input);
  return code.length > 4 ? `${code.slice(0, 4)}-${code.slice(4)}` : code;
}
