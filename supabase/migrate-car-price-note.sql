-- ============================================================
--  BỔ SUNG GIÁ CHO XE: ghi chú giá + giá ngày lễ
--
--  1) price_note   - dùng khi xe không bán theo giá ngày thông thường, ví dụ
--                    xe chỉ nhận chạy có tài: "7.000.000đ / 100km / 10 tiếng".
--                    Bỏ trống giá ngày + bỏ trống ghi chú → website hiện "Liên hệ".
--  2) holiday_price - giá thuê ngày lễ, tết (cùng nhóm với giá cuối tuần / tháng).
--
--  Chạy được nhiều lần, không mất dữ liệu cũ.
-- ============================================================

alter table public.cars
  add column if not exists price_note text not null default '',
  add column if not exists holiday_price numeric;

comment on column public.cars.price_note is
  'Ghi chú giá hiển thị thay cho giá ngày (VD: 7.000.000đ / 100km / 10 tiếng). Trống thì dùng giá ngày.';

comment on column public.cars.holiday_price is
  'Giá thuê ngày lễ / tết (đồng/ngày).';
