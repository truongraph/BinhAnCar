import { create } from 'zustand'

/** Trạng thái UI khu vực tài khoản - mở popup đổi mật khẩu từ nhiều nơi. */
interface AccountUi {
  changePassOpen: boolean
  openChangePass: () => void
  setChangePassOpen: (v: boolean) => void
}

export const useAccountUi = create<AccountUi>((set) => ({
  changePassOpen: false,
  openChangePass: () => set({ changePassOpen: true }),
  setChangePassOpen: (v) => set({ changePassOpen: v }),
}))
