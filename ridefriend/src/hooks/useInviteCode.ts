// Ficheiro: src/hooks/useInviteCode.ts | Função: o meu código de convite + mensagem pronta a enviar
import { useCallback } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getMyInviteCode } from '@services/inviteCodes.service';
import { useAuthStore } from '@store/authStore';
import { useAppConfig } from '@hooks/useAppConfig';
import { useT } from '@hooks/useT';
import { APP_DOWNLOAD_URL, formatInviteCode } from '@utils/invite';

export interface UseInviteCodeResult {
  /** Formatado para mostrar ("ABCD-EFGH"); null enquanto não houver código. */
  code: string | null;
  isError: boolean;
  isRenewing: boolean;
  retry: () => void;
  /** Troca o código; o anterior deixa de funcionar. */
  renew: () => Promise<void>;
  /** Mensagem em nome do utilizador; null enquanto não houver código. */
  buildMessage: (friendName?: string) => string | null;
  /** Página de instalação (definida pelo admin, ou a Play Store). */
  downloadUrl: string;
}

export function useInviteCode(): UseInviteCodeResult {
  const { t } = useT('ride');
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const myName = useAuthStore((s) => s.user?.name ?? '');
  const { config } = useAppConfig();
  const downloadUrl = config.app_download_url || APP_DOWNLOAD_URL;
  const queryClient = useQueryClient();
  const queryKey = ['invite-code', userId];

  const query = useQuery({
    queryKey,
    queryFn: () => getMyInviteCode(),
    enabled: userId !== null,
    retry: 1,
    staleTime: 5 * 60 * 1000,
  });
  const renewMutation = useMutation({
    mutationFn: () => getMyInviteCode(true),
    onSuccess: (code) => queryClient.setQueryData(queryKey, code),
  });

  const code = query.data ? formatInviteCode(query.data) : null;

  const buildMessage = useCallback(
    (friendName?: string) => {
      if (!code) return null;
      const greeting = friendName
        ? t('invite_greeting_name', { friend: friendName })
        : t('invite_greeting');
      const intro = myName ? ` ${t('invite_intro', { name: myName })}` : '';
      return `${greeting}${intro} ${t('invite_message', { url: downloadUrl, code })}`;
    },
    [code, downloadUrl, myName, t],
  );

  return {
    code,
    isError: query.isError && !code,
    isRenewing: renewMutation.isPending,
    retry: () => void query.refetch(),
    renew: async () => {
      await renewMutation.mutateAsync();
    },
    buildMessage,
    downloadUrl,
  };
}
