-- CreateTable
CREATE TABLE "Disease" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL DEFAULT 'teal',
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Disease_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Disease_name_key" ON "Disease"("name");

-- CreateIndex
CREATE INDEX "Disease_active_sortOrder_idx" ON "Disease"("active", "sortOrder");

-- الأمراض الافتراضية (كانت ثابتة في الكود سابقاً)
INSERT INTO "Disease" ("id", "name", "color", "sortOrder") VALUES
  ('dis_diabetes',    'سكري',          'sky',     1),
  ('dis_pressure',    'ضغط',           'rose',    2),
  ('dis_heart',       'قلب',           'red',     3),
  ('dis_asthma',      'ربو',           'teal',    4),
  ('dis_thyroid',     'غدة درقية',     'violet',  5),
  ('dis_epilepsy',    'صرع',           'indigo',  6),
  ('dis_kidney',      'كلى',           'amber',   7),
  ('dis_rheumatism',  'روماتيزم',      'orange',  8),
  ('dis_cholesterol', 'كوليسترول',     'lime',    9),
  ('dis_neuro',       'نفسية وعصبية',  'pink',    10),
  ('dis_other',       'أخرى',          'slate',   11)
ON CONFLICT ("name") DO NOTHING;

-- أي مرض مستخدم عند المرضى وغير موجود في القائمة يُضاف حتى لا يضيع
INSERT INTO "Disease" ("id", "name", "color", "sortOrder")
SELECT 'dis_' || md5(d), d, 'slate', 100
FROM (SELECT DISTINCT unnest("diseases") AS d FROM "Patient") x
WHERE d <> ''
ON CONFLICT ("name") DO NOTHING;
