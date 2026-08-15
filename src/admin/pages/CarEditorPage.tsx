import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Loader2, Save, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { EditorPage } from '@/admin/components/editor-page'
import { CarForm } from '@/features/cars/components/car-form'

const FORM_ID = 'car-form'

/**
 * Trang thêm/sửa xe.
 * Nút Lưu & Đóng nằm trên thanh tiêu đề - thanh này luôn hiện nên không phải
 * cuộn xuống đáy mới lưu được. Nút Lưu nối vào form bằng thuộc tính form=.
 */
export function CarEditorPage() {
  const { id } = useParams()
  const isNew = !id || id === 'new'
  const navigate = useNavigate()
  const [dirty, setDirty] = useState(false)
  const [saving, setSaving] = useState(false)

  const back = () => { setDirty(false); navigate('/admin/cars') }

  return (
    <EditorPage
      backTo="/admin/cars"
      backLabel="Danh sách xe"
      title={isNew ? 'Thêm xe mới' : 'Sửa thông tin xe'}
      subtitle={isNew
        ? 'Nhập thông số, giá thuê, ảnh và tiện ích cho xe mới.'
        : 'Cập nhật thông số, giá thuê, ảnh và tiện ích của xe.'}
      dirty={dirty}
      maxWidth="max-w-[1600px]"
      actions={
        <>
          <Button type="button" variant="outline" size="sm" onClick={back} disabled={saving}>
            <X className="size-4" /> Đóng
          </Button>
          <Button type="submit" form={FORM_ID} variant="brand" size="sm" disabled={saving}>
            {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />}
            {saving ? 'Đang lưu…' : isNew ? 'Tạo xe' : 'Lưu thay đổi'}
          </Button>
        </>
      }
    >
      <CarForm
        mode={isNew ? 'create' : 'edit'}
        carId={isNew ? undefined : id}
        formId={FORM_ID}
        onDone={back}
        onDirtyChange={setDirty}
        onSubmittingChange={setSaving}
      />
    </EditorPage>
  )
}
