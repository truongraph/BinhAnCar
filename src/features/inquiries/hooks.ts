import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { fetchInquiries, updateInquiryStatus, deleteInquiry, cancelInquiry } from '@/lib/backend'

export function useInquiries() {
  return useQuery({ queryKey: ['inquiries'], queryFn: fetchInquiries })
}

export function useUpdateInquiryStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) => updateInquiryStatus(id, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['inquiries'] }),
  })
}

export function useDeleteInquiry() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteInquiry(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['inquiries'] }),
  })
}

export function useCancelInquiry() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => cancelInquiry(id, reason),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['inquiries'] }),
  })
}
