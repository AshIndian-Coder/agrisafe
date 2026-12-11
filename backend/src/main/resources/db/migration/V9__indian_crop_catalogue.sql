-- V9: Replace the mixed product list with a crop-first Indian agricultural
-- catalogue. Each product is a crop; product_varieties holds its varieties.

-- Processed goods are not crops a farmer registers in the field.
UPDATE products SET active = FALSE WHERE product_code IN ('MILK-001', 'OIL-001');

-- Upsert the crop catalogue. Existing rows keep their id (lots reference it).
INSERT INTO products
    (uuid, product_code, product_name, category, sub_category, default_unit,
     requires_packaging, requires_manufacturing, fssai_applicable,
     regulatory_standard_type, description, active)
VALUES
    (UUID(), 'RICE-001',       'Rice',            'Cereals',         'Rice',            'Kg', TRUE, FALSE, TRUE,  'FSSAI',    'Rice / paddy produce', TRUE),
    (UUID(), 'WHEAT-001',      'Wheat',           'Cereals',         'Wheat',           'Kg', TRUE, FALSE, TRUE,  'FSSAI',    'Wheat grain', TRUE),
    (UUID(), 'MAIZE-001',      'Maize',           'Cereals',         'Maize',           'Kg', TRUE, FALSE, TRUE,  'FSSAI',    'Maize / corn', TRUE),
    (UUID(), 'JOWAR-001',      'Jowar',           'Cereals',         'Sorghum',         'Kg', TRUE, FALSE, TRUE,  'FSSAI',    'Sorghum grain', TRUE),
    (UUID(), 'BAJRA-001',      'Bajra',           'Cereals',         'Pearl Millet',    'Kg', TRUE, FALSE, TRUE,  'FSSAI',    'Pearl millet grain', TRUE),
    (UUID(), 'RAGI-001',       'Ragi',            'Cereals',         'Finger Millet',   'Kg', TRUE, FALSE, TRUE,  'FSSAI',    'Finger millet grain', TRUE),
    (UUID(), 'DAL-001',        'Dal (Pulses)',    'Pulses',          'Legumes',         'Kg', TRUE, FALSE, TRUE,  'FSSAI',    'Pulses and legumes', TRUE),
    (UUID(), 'GROUNDNUT-001',  'Groundnut',       'Oilseeds',        'Groundnut',       'Kg', TRUE, FALSE, TRUE,  'FSSAI',    'Groundnut / peanut', TRUE),
    (UUID(), 'SOYBEAN-001',    'Soybean',         'Oilseeds',        'Soybean',         'Kg', TRUE, FALSE, TRUE,  'FSSAI',    'Soybean seed', TRUE),
    (UUID(), 'MUSTARD-001',    'Mustard',         'Oilseeds',        'Mustard',         'Kg', TRUE, FALSE, TRUE,  'FSSAI',    'Mustard seed', TRUE),
    (UUID(), 'SUNFLOWER-001',  'Sunflower',       'Oilseeds',        'Sunflower',       'Kg', TRUE, FALSE, TRUE,  'FSSAI',    'Sunflower seed', TRUE),
    (UUID(), 'COTTON-001',     'Cotton',          'Fibre Crop',      'Raw Cotton',      'Kg', TRUE, FALSE, FALSE, 'NON_FOOD', 'Raw cotton', TRUE),
    (UUID(), 'SUGARCANE-001',  'Sugarcane',       'Commercial Crop', 'Sugarcane',       'Kg', TRUE, FALSE, TRUE,  'FSSAI',    'Sugarcane', TRUE),
    (UUID(), 'TURMERIC-001',   'Turmeric',        'Spices',          'Turmeric',        'Kg', TRUE, FALSE, TRUE,  'FSSAI',    'Turmeric rhizome', TRUE),
    (UUID(), 'CHILLI-001',     'Chilli',          'Spices',          'Chilli',          'Kg', TRUE, FALSE, TRUE,  'FSSAI',    'Chilli', TRUE),
    (UUID(), 'PEPPER-001',     'Black Pepper',    'Spices',          'Black Pepper',    'Kg', TRUE, FALSE, TRUE,  'FSSAI',    'Black pepper', TRUE),
    (UUID(), 'TEA-001',        'Tea',             'Plantation',      'Tea Leaves',      'Kg', TRUE, TRUE,  TRUE,  'FSSAI',    'Tea leaves', TRUE),
    (UUID(), 'COFFEE-001',     'Coffee',          'Plantation',      'Coffee Beans',    'Kg', TRUE, TRUE,  TRUE,  'FSSAI',    'Coffee beans', TRUE),
    (UUID(), 'RUBBER-001',     'Rubber',          'Plantation',      'Natural Rubber',  'Kg', TRUE, TRUE,  FALSE, 'NON_FOOD', 'Natural rubber', TRUE),
    (UUID(), 'COCONUT-001',    'Coconut',         'Plantation',      'Coconut',         'Kg', TRUE, FALSE, TRUE,  'FSSAI',    'Coconut', TRUE),
    (UUID(), 'WOOL-001',       'Wool',            'Fibre Crop',      'Sheep Wool',      'Kg', TRUE, FALSE, FALSE, 'NON_FOOD', 'Raw wool', TRUE),
    (UUID(), 'JUTE-001',       'Jute',            'Fibre Crop',      'Jute',            'Kg', TRUE, FALSE, FALSE, 'NON_FOOD', 'Jute fibre', TRUE)
ON DUPLICATE KEY UPDATE
    product_name = VALUES(product_name),
    category = VALUES(category),
    sub_category = VALUES(sub_category),
    default_unit = VALUES(default_unit),
    requires_packaging = VALUES(requires_packaging),
    requires_manufacturing = VALUES(requires_manufacturing),
    fssai_applicable = VALUES(fssai_applicable),
    regulatory_standard_type = VALUES(regulatory_standard_type),
    description = VALUES(description),
    active = VALUES(active);

-- Varieties per crop. Inserted only when the code is missing, so this is safe
-- to run over a database that already has V3's variety rows.
INSERT INTO product_varieties (uuid, product_id, variety_code, variety_name, active)
SELECT UUID(), p.id, v.variety_code, v.variety_name, TRUE
FROM products p
JOIN (
              SELECT 'RICE-001' AS product_code, 'RICE-BASM' AS variety_code, 'Basmati Rice' AS variety_name
    UNION ALL SELECT 'RICE-001', 'RICE-SONA', 'Sona Masoori Rice'
    UNION ALL SELECT 'RICE-001', 'RICE-PONN', 'Ponni Rice'
    UNION ALL SELECT 'RICE-001', 'RICE-IR20', 'IR-20 Rice'
    UNION ALL SELECT 'RICE-001', 'RICE-KOLA', 'Kolam Rice'
    UNION ALL SELECT 'WHEAT-001', 'WHT-SHAR', 'Sharbati Wheat'
    UNION ALL SELECT 'WHEAT-001', 'WHT-LOKW', 'Lokwan Wheat'
    UNION ALL SELECT 'WHEAT-001', 'WHT-DWR', 'DWR Wheat'
    UNION ALL SELECT 'WHEAT-001', 'WHT-HD29', 'HD-2967 Wheat'
    UNION ALL SELECT 'MAIZE-001', 'MAIZE-YEL', 'Yellow Maize'
    UNION ALL SELECT 'MAIZE-001', 'MAIZE-WHT', 'White Maize'
    UNION ALL SELECT 'MAIZE-001', 'MAIZE-SWT', 'Sweet Corn'
    UNION ALL SELECT 'JOWAR-001', 'JWR-MLT', 'Maldandi Jowar'
    UNION ALL SELECT 'JOWAR-001', 'JWR-SHN', 'Shallu Jowar'
    UNION ALL SELECT 'BAJRA-001', 'BJR-HYB', 'Hybrid Bajra'
    UNION ALL SELECT 'BAJRA-001', 'BJR-LOC', 'Local Bajra'
    UNION ALL SELECT 'RAGI-001', 'RAGI-GPU', 'GPU-28 Ragi'
    UNION ALL SELECT 'RAGI-001', 'RAGI-ML3', 'ML-365 Ragi'
    UNION ALL SELECT 'DAL-001', 'DAL-TOOR', 'Toor Dal / Pigeon Pea'
    UNION ALL SELECT 'DAL-001', 'DAL-MOONG', 'Moong Dal / Green Gram'
    UNION ALL SELECT 'DAL-001', 'DAL-URAD', 'Urad Dal / Black Gram'
    UNION ALL SELECT 'DAL-001', 'DAL-CHANA', 'Chana Dal / Bengal Gram'
    UNION ALL SELECT 'DAL-001', 'DAL-MASOOR', 'Masoor Dal / Red Lentil'
    UNION ALL SELECT 'GROUNDNUT-001', 'GN-BOLD', 'Bold Groundnut'
    UNION ALL SELECT 'GROUNDNUT-001', 'GN-JAVA', 'Java Groundnut'
    UNION ALL SELECT 'GROUNDNUT-001', 'GN-KADI', 'Kadiri Groundnut'
    UNION ALL SELECT 'SOYBEAN-001', 'SOY-JS33', 'JS-335 Soybean'
    UNION ALL SELECT 'SOYBEAN-001', 'SOY-DSB', 'DSb-21 Soybean'
    UNION ALL SELECT 'MUSTARD-001', 'MUS-PUSA', 'Pusa Bold Mustard'
    UNION ALL SELECT 'MUSTARD-001', 'MUS-RH74', 'RH-749 Mustard'
    UNION ALL SELECT 'SUNFLOWER-001', 'SUN-KBSH', 'KBSH-44 Sunflower'
    UNION ALL SELECT 'SUNFLOWER-001', 'SUN-DRSH', 'DRSH-1 Sunflower'
    UNION ALL SELECT 'COTTON-001', 'COT-BT', 'Bt Cotton'
    UNION ALL SELECT 'COTTON-001', 'COT-ORG', 'Organic Cotton'
    UNION ALL SELECT 'COTTON-001', 'COT-DESI', 'Desi Cotton'
    UNION ALL SELECT 'SUGARCANE-001', 'SUG-86032', 'Co-86032 Sugarcane'
    UNION ALL SELECT 'SUGARCANE-001', 'SUG-0238', 'Co-0238 Sugarcane'
    UNION ALL SELECT 'TURMERIC-001', 'TUR-ALLE', 'Alleppey Turmeric'
    UNION ALL SELECT 'TURMERIC-001', 'TUR-EROD', 'Erode Turmeric'
    UNION ALL SELECT 'TURMERIC-001', 'TUR-SALEM', 'Salem Turmeric'
    UNION ALL SELECT 'TURMERIC-001', 'TUR-LAKA', 'Lakadong Turmeric'
    UNION ALL SELECT 'CHILLI-001', 'CHI-GUNT', 'Guntur Sannam Chilli'
    UNION ALL SELECT 'CHILLI-001', 'CHI-BYAD', 'Byadgi Chilli'
    UNION ALL SELECT 'CHILLI-001', 'CHI-TEJA', 'Teja Chilli'
    UNION ALL SELECT 'PEPPER-001', 'PEP-MAL', 'Malabar Pepper'
    UNION ALL SELECT 'PEPPER-001', 'PEP-TELL', 'Tellicherry Pepper'
    UNION ALL SELECT 'TEA-001', 'TEA-ASM', 'Assam Tea'
    UNION ALL SELECT 'TEA-001', 'TEA-DARJ', 'Darjeeling Tea'
    UNION ALL SELECT 'TEA-001', 'TEA-NILG', 'Nilgiri Tea'
    UNION ALL SELECT 'COFFEE-001', 'COF-ARAB', 'Arabica Coffee'
    UNION ALL SELECT 'COFFEE-001', 'COF-ROBU', 'Robusta Coffee'
    UNION ALL SELECT 'RUBBER-001', 'RUB-RRII', 'RRII-105 Rubber'
    UNION ALL SELECT 'RUBBER-001', 'RUB-GT1', 'GT-1 Rubber'
    UNION ALL SELECT 'COCONUT-001', 'COC-WCT', 'West Coast Tall Coconut'
    UNION ALL SELECT 'COCONUT-001', 'COC-KERA', 'Kera Coconut'
    UNION ALL SELECT 'WOOL-001', 'WOL-MERI', 'Merino Wool'
    UNION ALL SELECT 'WOOL-001', 'WOL-BIKA', 'Bikaneri Wool'
    UNION ALL SELECT 'WOOL-001', 'WOL-DECC', 'Deccani Wool'
    UNION ALL SELECT 'JUTE-001', 'JUT-TOSSA', 'Tossa Jute'
    UNION ALL SELECT 'JUTE-001', 'JUT-WHITE', 'White Jute'
) v ON v.product_code = p.product_code
WHERE p.active = TRUE
  AND NOT EXISTS (
      SELECT 1 FROM product_varieties existing
      WHERE existing.product_id = p.id AND existing.variety_code = v.variety_code
  );
