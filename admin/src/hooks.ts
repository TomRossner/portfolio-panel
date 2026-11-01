import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api, errorMessage, type Project, type Technology } from './api';

export const useProjects = () => useQuery({ queryKey: ['projects'], queryFn: api.projects });
export const useTechnologies = () => useQuery({ queryKey: ['technologies'], queryFn: api.technologies });

/** Optimistically reorder a cached list, then persist; roll back on failure. */
export function useReorder<T extends { id: string }>(queryKey: 'projects' | 'technologies', persist: (ids: string[]) => Promise<unknown>) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (items: T[]) => persist(items.map((i) => i.id)),
    onMutate: async (items) => {
      await qc.cancelQueries({ queryKey: [queryKey] });
      const previous = qc.getQueryData<T[]>([queryKey]);
      qc.setQueryData([queryKey], items);
      return { previous };
    },
    onError: (err, _items, ctx) => {
      if (ctx?.previous) qc.setQueryData([queryKey], ctx.previous);
      toast.error(`Couldn't save the new order: ${errorMessage(err)}`);
    },
    onSuccess: () => toast.success('Order saved'),
    onSettled: () => qc.invalidateQueries({ queryKey: [queryKey] }),
  });
}

export const useReorderProjects = () => useReorder<Project>('projects', api.reorderProjects);
export const useReorderTechnologies = () => useReorder<Technology>('technologies', api.reorderTechnologies);
