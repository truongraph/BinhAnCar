import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Loader2, Save, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { ConfirmDialog } from '@/components/ui/confirm-dialog'
import { DatePicker } from '@/components/ui/date-picker'
import { Field } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { EditorPage } from '@/admin/components/editor-page'
import { deleteGalleryImage, fetchGallery, updateGalleryImage, type GalleryImage } from '@/features/content/api'

export function GalleryImagePage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const backTo = '/admin/gallery'

  const [image, setImage] = useState<GalleryImage | null>(null)
  const [loading, setLoading] = useState(true)
  const [caption, setCaption] = useState('')
  const [takenAt, setTakenAt] = useState('')
  const [sortOrder, setSortOrder] = useState('0')
  const [saving, setSaving] = useState(false)
  const [removing, setRemoving] = useState(false)

  useEffect(() => {
    let alive = true
    fetchGallery()
      .then((list) => {
        if (!alive) return
        const img = list.find((x) => x.id === id) ?? null
        setImage(img)
        if (img) {
          setCaption(img.caption)
          setTakenAt(img.takenAt ?? '')
          setSortOrder(String(img.sortOrder))
        }
      })
      .catch(() => alive && setImage(null))
      .finally(() => alive && setLoading(false))
    return () => { alive = false }
  }, [id])

  const dirty = !!image && (
    caption !== image.caption || takenAt !== (image.takenAt ?? '') || sortOrder !== String(image.sortOrder)
  )

  const submit = async () => {
    if (!image) return
    setSaving(true)
    try {
      await updateGalleryImage(image.id, {
        caption,
        takenAt: takenAt || null,
        sortOrder: Number(sortOrder) || 0,
      })
      toast.success('Đã lưu thông tin ảnh')
      navigate(backTo)
    } catch (e) {
      toast.error((e as { message?: string }).message ?? 'Lưu thất bại')
    } finally {
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <EditorPage backTo={backTo} backLabel="Hình ảnh hoạt động" title="Đang tải ảnh…">
        <Card><CardContent className="space-y-4 p-5"><Skeleton className="h-64 w-full" /><Skeleton className="h-10 w-full" /></CardContent></Card>
      </EditorPage>
    )
  }

  if (!image) {
    return (
      <EditorPage backTo={backTo} backLabel="Hình ảnh hoạt động" title="Không tìm thấy ảnh">
        <Card><CardContent className="text-muted-foreground py-16 text-center text-sm">Ảnh không tồn tại hoặc đã bị xoá.</CardContent></Card>
      </EditorPage>
    )
  }

  return (
    <EditorPage
      backTo={backTo}
      backLabel="Hình ảnh hoạt động"
      title="Thông tin ảnh"
      subtitle="Chú thích hiện dưới ảnh ở trang /thu-vien-anh."
      dirty={dirty}
      maxWidth="max-w-3xl"
      actions={
        <>
          <Button variant="outline" size="sm" onClick={() => setRemoving(true)}>
            <Trash2 className="text-destructive size-4" /> Xoá ảnh
          </Button>
          <Button variant="brand" size="sm" onClick={() => void submit()} disabled={saving}>
            {saving ? <Loader2 className="size-4 animate-spin" /> : <Save className="size-4" />} Lưu
          </Button>
        </>
      }
    >
      <Card>
        <CardContent className="space-y-4 p-5">
          <div className="bg-muted overflow-hidden rounded-xl">
            <img src={image.url} alt={image.caption} className="max-h-[420px] w-full object-contain" />
          </div>
          <Field label="Chú thích" hint="VD: Giao xe Toyota Vios cho anh Minh tại Quận 7.">
            <Input value={caption} onChange={(e) => setCaption(e.target.value)} placeholder="Mô tả ngắn về ảnh…" autoFocus />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Ngày chụp / ngày giao xe">
              <DatePicker value={takenAt} onChange={setTakenAt} placeholder="Chọn ngày" />
            </Field>
            <Field label="Thứ tự hiển thị" hint="Số nhỏ hiện trước.">
              <Input type="number" value={sortOrder} onChange={(e) => setSortOrder(e.target.value)} />
            </Field>
          </div>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={removing}
        onOpenChange={setRemoving}
        title="Xoá ảnh này khỏi thư viện?"
        description="Ảnh sẽ không còn hiển thị trên website. Hành động này không thể hoàn tác."
        onConfirm={async () => {
          try {
            await deleteGalleryImage(image.id)
            toast.success('Đã xoá ảnh')
            navigate(backTo)
          } catch (e) {
            toast.error((e as { message?: string }).message ?? 'Xoá thất bại')
          }
        }}
      />
    </EditorPage>
  )
}
