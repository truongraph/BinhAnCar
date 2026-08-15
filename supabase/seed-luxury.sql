-- =====================================================================
-- Bổ sung HÃNG XE SANG / SIÊU XE + các mẫu xe.
-- Chạy trong Supabase SQL Editor. An toàn chạy lại (on conflict).
-- =====================================================================

-- 1) HÃNG (logo dùng chung CDN car-logos-dataset; nếu logo lỗi vẫn hiện chữ cái đầu)
insert into public.brands (name, logo, sort_order) values
  ('Porsche',       'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/porsche.png', 40),
  ('Lamborghini',   'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/lamborghini.png', 41),
  ('Ferrari',       'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/ferrari.png', 42),
  ('Lexus',         'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/lexus.png', 43),
  ('Bentley',       'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/bentley.png', 44),
  ('Rolls-Royce',   'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/rolls-royce.png', 45),
  ('Maserati',      'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/maserati.png', 46),
  ('Aston Martin',  'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/aston-martin.png', 47),
  ('McLaren',       'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/mclaren.png', 48),
  ('Jaguar',        'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/jaguar.png', 49),
  ('Volvo',         'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/volvo.png', 50),
  ('MINI',          'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/mini.png', 51),
  ('Genesis',       'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/genesis.png', 52),
  ('Cadillac',      'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/cadillac.png', 53),
  ('Lincoln',       'https://cdn.jsdelivr.net/gh/filippofilip95/car-logos-dataset@master/logos/optimized/lincoln.png', 54)
on conflict (name) do update set logo = excluded.logo, sort_order = excluded.sort_order;

-- 2) MẪU XE
insert into public.car_models (brand_id, name, segment)
select b.id, m.name, m.segment
from (values
  -- Porsche
  ('Porsche','911','Coupe'),
  ('Porsche','718 Cayman','Coupe'),
  ('Porsche','718 Boxster','Convertible'),
  ('Porsche','Cayenne','SUV'),
  ('Porsche','Macan','SUV'),
  ('Porsche','Panamera','Sedan'),
  ('Porsche','Taycan','Sedan'),
  -- Lamborghini
  ('Lamborghini','Urus','SUV'),
  ('Lamborghini','Huracán','Coupe'),
  ('Lamborghini','Aventador','Coupe'),
  ('Lamborghini','Revuelto','Coupe'),
  -- Ferrari
  ('Ferrari','488','Coupe'),
  ('Ferrari','F8 Tributo','Coupe'),
  ('Ferrari','Roma','Coupe'),
  ('Ferrari','Portofino','Convertible'),
  ('Ferrari','SF90 Stradale','Coupe'),
  ('Ferrari','296 GTB','Coupe'),
  ('Ferrari','812 Superfast','Coupe'),
  ('Ferrari','Purosangue','SUV'),
  -- Lexus
  ('Lexus','ES','Sedan'),
  ('Lexus','IS','Sedan'),
  ('Lexus','LS','Sedan'),
  ('Lexus','UX','SUV'),
  ('Lexus','NX','SUV'),
  ('Lexus','RX','SUV'),
  ('Lexus','GX','SUV'),
  ('Lexus','LX','SUV'),
  ('Lexus','RC','Coupe'),
  ('Lexus','LC','Coupe'),
  ('Lexus','LM','MPV'),
  -- Bentley
  ('Bentley','Continental GT','Coupe'),
  ('Bentley','Flying Spur','Sedan'),
  ('Bentley','Bentayga','SUV'),
  -- Rolls-Royce
  ('Rolls-Royce','Ghost','Sedan'),
  ('Rolls-Royce','Phantom','Sedan'),
  ('Rolls-Royce','Cullinan','SUV'),
  ('Rolls-Royce','Wraith','Coupe'),
  ('Rolls-Royce','Spectre','Coupe'),
  -- Maserati
  ('Maserati','Ghibli','Sedan'),
  ('Maserati','Quattroporte','Sedan'),
  ('Maserati','Levante','SUV'),
  ('Maserati','Grecale','SUV'),
  ('Maserati','MC20','Coupe'),
  ('Maserati','GranTurismo','Coupe'),
  -- Aston Martin
  ('Aston Martin','DB11','Coupe'),
  ('Aston Martin','DB12','Coupe'),
  ('Aston Martin','Vantage','Coupe'),
  ('Aston Martin','DBS','Coupe'),
  ('Aston Martin','DBX','SUV'),
  -- McLaren
  ('McLaren','720S','Coupe'),
  ('McLaren','750S','Coupe'),
  ('McLaren','Artura','Coupe'),
  ('McLaren','GT','Coupe'),
  -- Jaguar
  ('Jaguar','XE','Sedan'),
  ('Jaguar','XF','Sedan'),
  ('Jaguar','E-Pace','SUV'),
  ('Jaguar','F-Pace','SUV'),
  ('Jaguar','I-Pace','SUV'),
  ('Jaguar','F-Type','Coupe'),
  -- Volvo
  ('Volvo','S60','Sedan'),
  ('Volvo','S90','Sedan'),
  ('Volvo','XC40','SUV'),
  ('Volvo','XC60','SUV'),
  ('Volvo','XC90','SUV'),
  ('Volvo','C40','SUV'),
  -- MINI
  ('MINI','Cooper','Hatchback'),
  ('MINI','Clubman','Hatchback'),
  ('MINI','Countryman','SUV'),
  -- Genesis
  ('Genesis','G70','Sedan'),
  ('Genesis','G80','Sedan'),
  ('Genesis','G90','Sedan'),
  ('Genesis','GV70','SUV'),
  ('Genesis','GV80','SUV'),
  -- Cadillac
  ('Cadillac','CT5','Sedan'),
  ('Cadillac','Escalade','SUV'),
  ('Cadillac','XT5','SUV'),
  ('Cadillac','Lyriq','SUV'),
  -- Lincoln
  ('Lincoln','Navigator','SUV'),
  ('Lincoln','Aviator','SUV'),
  ('Lincoln','Nautilus','SUV'),
  ('Lincoln','Corsair','SUV')
) as m(brand, name, segment)
join public.brands b on b.name = m.brand
on conflict (brand_id, name) do update set segment = excluded.segment;

-- 3) LOẠI XE bổ sung cho xe sang / siêu xe (Coupe, Mui trần, Siêu xe)
insert into public.vehicle_types (name, slug, seats, sort_order) values
  ('Coupe (Thể thao)',      'coupe',       4, 20),
  ('Mui trần (Convertible)', 'convertible', 2, 21),
  ('Siêu xe',               'supercar',    2, 22)
on conflict (slug) do update set name = excluded.name, seats = excluded.seats, sort_order = excluded.sort_order;

-- 4) SỐ GHẾ bổ sung: 2 chỗ (siêu xe / coupe) - và 9 chỗ (limousine) nếu cần
insert into public.catalog_options ("group", value, label, icon, sort_order) values
  ('SEATS', '2', '2 chỗ', 'Users', 0),
  ('SEATS', '9', '9 chỗ', 'Users', 5)
on conflict ("group", value) do nothing;
