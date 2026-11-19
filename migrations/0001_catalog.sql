-- Public catalog only. No login credentials, contact details, or order data.
CREATE TABLE sellers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 100),
  initials TEXT NOT NULL CHECK(length(initials) BETWEEN 1 AND 8),
  location TEXT NOT NULL CHECK(length(trim(location)) BETWEEN 1 AND 100),
  bio TEXT NOT NULL DEFAULT '',
  is_sample INTEGER NOT NULL DEFAULT 1 CHECK(is_sample IN (0,1)),
  is_public INTEGER NOT NULL DEFAULT 0 CHECK(is_public IN (0,1)),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;

CREATE TABLE products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  seller_id INTEGER NOT NULL REFERENCES sellers(id) ON DELETE RESTRICT,
  title TEXT NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 180),
  price INTEGER NOT NULL CHECK(price >= 0 AND price <= 9007199254740991),
  weight TEXT NOT NULL,
  category TEXT NOT NULL CHECK(category IN ('cow','sheep','goat','horse','camel','dairy')),
  image TEXT NOT NULL CHECK(image LIKE '/images/%' AND image NOT LIKE '%..%'),
  note TEXT NOT NULL DEFAULT '',
  is_sample INTEGER NOT NULL DEFAULT 1 CHECK(is_sample IN (0,1)),
  status TEXT NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','published','archived')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
) STRICT;

CREATE INDEX products_public_id ON products(status,id);
CREATE INDEX products_seller ON products(seller_id,status,id);
CREATE INDEX sellers_public_id ON sellers(is_public,id);

-- Preserve the existing demonstration data. These are not verified real listings.
INSERT INTO sellers(id,name,initials,location,bio,is_public) VALUES
 (1,'Бат-Эрдэнэ','БЭ','Хөвсгөл','Малчин · Загвар',1),
 (2,'Ганболд','Г','Архангай','Малчин · Загвар',1),
 (3,'Энхтөр','Э','Төв','Малчин · Загвар',1),
 (4,'Саранзаяа','С','Баянхонгор','Малчин · Загвар',1);

INSERT INTO products(id,seller_id,title,price,weight,category,image,note,status) VALUES
 (1,1,'Үхрийн мах (бүтэн)',2800000,'450–500 кг','cow','/images/marketplace/product-beef.webp','Малчны өөрийн үхэр · Бүтнээр авах боломжтой','published'),
 (2,2,'Хонины мах (хагас)',950000,'120–150 кг','sheep','/images/marketplace/product-lamb.webp','Малчны өөрийн мал · Хагас сонголттой','published'),
 (3,3,'Адууны мах (хагас)',1600000,'250–300 кг','horse','/images/marketplace/product-horse.webp','Малчны өөрийн мал · Өвлийн идэш','published'),
 (4,4,'Ааруул (цагаан)',25000,'1 кг','dairy','/images/marketplace/product-aaruul.webp','Сүү, цагаан идээ · Загвар бүтээгдэхүүн','published');
