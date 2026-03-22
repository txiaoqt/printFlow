-- PrintFlow patch v3.3
-- Applies only the order file-list column and pricing catalog updates.
-- Run this after `supabase/printflow_schema_v3.sql`.

alter table public.print_orders
add column if not exists submission_files jsonb not null default '[]'::jsonb;

update public.print_orders
set submission_files = case
  when jsonb_typeof(submission_files) = 'array' and jsonb_array_length(submission_files) > 0
    then submission_files
  when coalesce(trim(submission_label), '') <> ''
    then jsonb_build_array(trim(submission_label))
  else '[]'::jsonb
end;

update public.print_option_values
set
  pricing = '{}'::jsonb,
  metadata = jsonb_build_object(
    'pricingNote',
    'Base print cost is controlled by color mode in the current pricing model.'
  )
where group_code = 'paper_size';

update public.print_option_values
set
  pricing = '{"perPage":4}'::jsonb,
  metadata = jsonb_build_object(
    'pricingMode', 'per_page',
    'priceRange', jsonb_build_object('min', 4, 'max', 4)
  ),
  description = 'Black and white printing at Php 4 per page.'
where group_code = 'color_mode'
  and code = 'bw';

update public.print_option_values
set
  pricing = '{"perPage":10}'::jsonb,
  metadata = jsonb_build_object(
    'pricingMode', 'per_page',
    'priceRange', jsonb_build_object('min', 10, 'max', 10)
  ),
  description = 'Colored printing at Php 10 per page.'
where group_code = 'color_mode'
  and code = 'colored';

update public.print_option_values
set
  pricing = '{"multiplier":1}'::jsonb,
  description = 'Single-sided printing keeps the standard per-page rate.'
where group_code = 'print_side'
  and code = 'single';

update public.print_option_values
set
  pricing = '{"multiplier":1}'::jsonb,
  description = 'Double-sided uses the same per-page rate as single-sided.'
where group_code = 'print_side'
  and code = 'double';

insert into public.print_option_values (
  group_code,
  code,
  label,
  description,
  pricing,
  metadata,
  is_default,
  sort_order,
  is_active
)
values
  (
    'finishing',
    'bind',
    'Coil / Ring Bind',
    'Estimated local shop range: Php 120 to Php 150 per copy.',
    '{"perCopy":120}'::jsonb,
    jsonb_build_object(
      'category', 'binding',
      'priceRange', jsonb_build_object('min', 120, 'max', 150)
    ),
    false,
    3,
    true
  ),
  (
    'finishing',
    'softbound',
    'Softbound',
    'Estimated local shop range: Php 130 to Php 200 per copy.',
    '{"perCopy":130}'::jsonb,
    jsonb_build_object(
      'category', 'binding',
      'priceRange', jsonb_build_object('min', 130, 'max', 200)
    ),
    false,
    4,
    true
  ),
  (
    'finishing',
    'hardbound',
    'Hardbound / Thesis',
    'Estimated local shop range: Php 300 to Php 400+ per copy.',
    '{"perCopy":300}'::jsonb,
    jsonb_build_object(
      'category', 'binding',
      'priceRange', jsonb_build_object('min', 300, 'max', 400)
    ),
    false,
    5,
    true
  ),
  (
    'finishing',
    'laminate',
    'Laminate',
    'Lamination estimate depends on paper size and is charged per sheet.',
    '{"perPage":35}'::jsonb,
    jsonb_build_object(
      'category', 'lamination',
      'paperSizePricing', jsonb_build_object(
        'short', 35,
        'a4', 35,
        'letter', 35,
        'long', 50,
        'legal', 50,
        'a3', 60
      ),
      'priceRange', jsonb_build_object('min', 15, 'max', 60)
    ),
    false,
    6,
    true
  )
on conflict (group_code, code) do update
set
  label = excluded.label,
  description = excluded.description,
  pricing = excluded.pricing,
  metadata = excluded.metadata,
  is_default = excluded.is_default,
  sort_order = excluded.sort_order,
  is_active = excluded.is_active;
