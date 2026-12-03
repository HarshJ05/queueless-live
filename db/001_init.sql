-- QueueLess Live schema. Applied once by scripts/migrate.ts (tracked in schema_migrations).

CREATE TYPE role AS ENUM ('STUDENT', 'VENDOR', 'ADMIN');
CREATE TYPE order_status AS ENUM ('PLACED', 'PREPARING', 'READY', 'COLLECTED', 'CANCELLED');

CREATE TABLE users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email         text NOT NULL UNIQUE,
  name          text NOT NULL,
  password_hash text NOT NULL,
  role          role NOT NULL DEFAULT 'STUDENT',
  created_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE menu_items (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name         text NOT NULL UNIQUE,
  description  text NOT NULL DEFAULT '',
  category     text NOT NULL,
  price_paise  integer NOT NULL CHECK (price_paise > 0),
  prep_minutes integer NOT NULL CHECK (prep_minutes > 0),
  veg          boolean NOT NULL DEFAULT true,
  available    boolean NOT NULL DEFAULT true,
  sort_order   integer NOT NULL DEFAULT 0
);

-- One 15-minute pickup window. booked only changes through a conditional UPDATE
-- (booked < capacity), and the CHECK makes overbooking impossible even by mistake.
CREATE TABLE slots (
  id        uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  starts_at timestamptz NOT NULL UNIQUE,
  capacity  integer NOT NULL CHECK (capacity > 0),
  booked    integer NOT NULL DEFAULT 0,
  CHECK (booked >= 0 AND booked <= capacity)
);

CREATE TABLE orders (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code         text NOT NULL UNIQUE,
  user_id      uuid NOT NULL REFERENCES users(id),
  slot_id      uuid NOT NULL REFERENCES slots(id),
  status       order_status NOT NULL DEFAULT 'PLACED',
  total_paise  integer NOT NULL CHECK (total_paise >= 0),
  note         text,
  is_demo      boolean NOT NULL DEFAULT false,
  created_at   timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),
  preparing_at timestamptz,
  ready_at     timestamptz,
  collected_at timestamptz
);
CREATE INDEX orders_user_idx ON orders (user_id, created_at DESC);
CREATE INDEX orders_status_idx ON orders (status, updated_at);
CREATE INDEX orders_slot_idx ON orders (slot_id);

CREATE TABLE order_items (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id     uuid NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  menu_item_id uuid NOT NULL REFERENCES menu_items(id),
  qty          integer NOT NULL CHECK (qty BETWEEN 1 AND 5),
  price_paise  integer NOT NULL
);
CREATE INDEX order_items_order_idx ON order_items (order_id);
