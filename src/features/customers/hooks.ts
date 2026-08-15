import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { fetchCustomers, updateCustomer, setCustomerLocked, deleteCustomer, adminSetCustomerPassword } from '@/lib/backend'
import type { Customer } from '@/types'

export function useCustomers() {
  return useQuery({ queryKey: ['customers'], queryFn: fetchCustomers })
}

export function useUpdateCustomer() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, patch }: { id: string; patch: Partial<Customer> }) => updateCustomer(id, patch),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['customers'] }),
  })
}

export function useSetCustomerLocked() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, locked }: { id: string; locked: boolean }) => setCustomerLocked(id, locked),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['customers'] }),
  })
}

export function useDeleteCustomer() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteCustomer(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['customers'] }),
  })
}

export function useSetCustomerPassword() {
  return useMutation({
    mutationFn: ({ id, password }: { id: string; password: string }) => adminSetCustomerPassword(id, password),
  })
}
