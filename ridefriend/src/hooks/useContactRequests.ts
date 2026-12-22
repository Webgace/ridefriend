// Ficheiro: src/hooks/useContactRequests.ts | Função: pedidos de contacto partilhados entre o separador Rede e o ecrã de pedidos
import { useCallback, useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  acceptContactRequest,
  declineContactRequest,
  listContactRequests,
  type ContactRequest,
} from '@services/contactRequests.service';
import { useAuthStore } from '@store/authStore';
import type { ContactGroup } from '../types';

const NO_REQUESTS: ContactRequest[] = [];

export interface UseContactRequestsResult {
  pending: ContactRequest[];
  declined: ContactRequest[];
  isLoading: boolean;
  isError: boolean;
  /** Verdadeiro enquanto um pedido está a ser aceite ou recusado. */
  isSubmitting: boolean;
  refresh: () => Promise<void>;
  accept: (requesterId: string, group: ContactGroup) => Promise<void>;
  decline: (requesterId: string) => Promise<void>;
}

export function useContactRequests(): UseContactRequestsResult {
  const userId = useAuthStore((s) => s.user?.id ?? null);
  const queryClient = useQueryClient();
  // A chave inclui o utilizador para nunca mostrar pedidos de outra conta.
  const queryKey = useMemo(() => ['contact-requests', userId], [userId]);

  const query = useQuery({
    queryKey,
    queryFn: listContactRequests,
    enabled: userId !== null,
    retry: 1,
  });

  // Também actualiza quando falha: o pedido pode ter sido retirado entretanto.
  const onSettled = () => queryClient.invalidateQueries({ queryKey });
  const acceptMutation = useMutation({
    mutationFn: (v: { requesterId: string; group: ContactGroup }) =>
      acceptContactRequest(v.requesterId, v.group),
    onSettled,
  });
  const declineMutation = useMutation({ mutationFn: declineContactRequest, onSettled });

  const requests = query.data ?? NO_REQUESTS;
  const pending = useMemo(() => requests.filter((r) => !r.isDeclined), [requests]);
  const declined = useMemo(() => requests.filter((r) => r.isDeclined), [requests]);

  const { refetch } = query;
  const refresh = useCallback(async () => {
    await refetch();
  }, [refetch]);

  const { mutateAsync: acceptAsync } = acceptMutation;
  const { mutateAsync: decline } = declineMutation;
  const accept = useCallback(
    (requesterId: string, group: ContactGroup) => acceptAsync({ requesterId, group }),
    [acceptAsync],
  );

  return {
    pending,
    declined,
    isLoading: query.isLoading,
    isError: query.isError,
    isSubmitting: acceptMutation.isPending || declineMutation.isPending,
    refresh,
    accept,
    decline,
  };
}
