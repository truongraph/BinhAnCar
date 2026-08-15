import { Combobox } from '@/components/ui/combobox'
import { useProvinces, useWards } from '@/features/address/hooks'

export interface AddressValue {
  provinceCode: string
  provinceName: string
  wardCode: string
  wardName: string
  detail: string
}

export const emptyAddress: AddressValue = {
  provinceCode: '', provinceName: '', wardCode: '', wardName: '', detail: '',
}

/** Ghép địa chỉ thành chuỗi hiển thị. */
export function formatAddress(a: AddressValue): string {
  return [a.detail, a.wardName, a.provinceName].filter(Boolean).join(', ')
}

/** Bộ chọn địa chỉ Tỉnh/Thành → Phường/Xã + địa chỉ chi tiết (dữ liệu provinces.open-api.vn). */
export function AddressPicker({
  value,
  onChange,
}: {
  value: AddressValue
  onChange: (v: AddressValue) => void
}) {
  const { data: provinces = [] } = useProvinces()
  const { data: wards = [] } = useWards(value.provinceCode || undefined)

  const inputCls =
    'border-border bg-white focus:border-primary w-full rounded-xl border p-2.5 text-sm outline-none'

  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="text-muted-foreground mb-1 block text-xs">Tỉnh/Thành phố</label>
          <Combobox
            options={provinces.map((p) => ({ value: p.code, label: p.name }))}
            value={value.provinceCode}
            onChange={(v) =>
              onChange({
                ...value,
                provinceCode: v,
                provinceName: provinces.find((p) => p.code === v)?.name ?? '',
                wardCode: '',
                wardName: '',
              })
            }
            placeholder="Chọn Tỉnh/Thành phố"
          />
        </div>
        <div>
          <label className="text-muted-foreground mb-1 block text-xs">Phường/Xã</label>
          <Combobox
            options={wards.map((w) => ({ value: w.code, label: w.name }))}
            value={value.wardCode}
            onChange={(v) => onChange({ ...value, wardCode: v, wardName: wards.find((w) => w.code === v)?.name ?? '' })}
            disabled={!value.provinceCode}
            placeholder={value.provinceCode ? 'Chọn Phường/Xã' : 'Chọn tỉnh trước'}
          />
        </div>
      </div>
      <div>
        <label className="text-muted-foreground mb-1 block text-xs">Số nhà, tên đường…</label>
        <input
          value={value.detail}
          onChange={(e) => onChange({ ...value, detail: e.target.value })}
          placeholder=""
          className={inputCls}
        />
      </div>
    </div>
  )
}
