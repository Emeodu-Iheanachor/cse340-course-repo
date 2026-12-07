/* ============================================================
   SERVICE NETWORK PREMIUM MARKETPLACE

   MASTER DATABASE SEED
   Version: 2.0

   Database:
   Erci_db

   Table:
   public.service_categories

   PURPOSE:
   Populate the marketplace with comprehensive categories
   covering domestic, commercial, professional, engineering,
   transportation, maritime, industrial and technical services.

   FEATURES:
   1. Preserves existing category IDs.
   2. Prevents duplicate category slugs.
   3. Updates existing category descriptions.
   4. Inserts missing categories.
   5. Reactivates seeded categories.
   6. Supports repeated execution.
   7. Does not delete existing categories.

============================================================ */


BEGIN;


/* ============================================================
   1. TEMPORARY CATEGORY SEED TABLE
============================================================ */


CREATE TEMPORARY TABLE marketplace_category_seed (

    category_name VARCHAR(150) NOT NULL,

    description TEXT NOT NULL,

    slug VARCHAR(180) NOT NULL PRIMARY KEY

) ON COMMIT DROP;


/* ============================================================
   2. MASTER MARKETPLACE CATEGORIES
============================================================ */


INSERT INTO marketplace_category_seed (

    category_name,
    description,
    slug

)

VALUES

/* ------------------------------------------------------------
   01. HOME SERVICES
------------------------------------------------------------ */

(
    'Home Services',

    'Residential and domestic services including household assistance, carpentry, painting, furniture assembly and installation, home improvement, household repairs and general property upkeep.',


    'home-services'
),


/* ------------------------------------------------------------
   02. EDUCATION AND TUTORING
------------------------------------------------------------ */

(
    'Education and Tutoring',

    'Academic tutoring, private lessons, online teaching, examination preparation, professional training, vocational education, educational consultancy, coaching and instructional support.',

    'education-tutoring'
),


/* ------------------------------------------------------------
   03. INFORMATION TECHNOLOGY
------------------------------------------------------------ */

(
    'Information Technology',

    'Professional IT services including IT support, computer networking, cybersecurity, database administration, cloud computing, systems administration, IT infrastructure management and technology consultancy.',

    'information-technology'
),


/* ------------------------------------------------------------
   04. WEB AND SOFTWARE DEVELOPMENT
------------------------------------------------------------ */

(
    'Web and Software Development',

    'Website development, frontend engineering, backend development, full-stack software engineering, mobile application development, API development, database development, software testing and digital application solutions.',

    'web-software-development'
),


/* ------------------------------------------------------------
   05. GRAPHICS AND CREATIVE DESIGN
------------------------------------------------------------ */

(
    'Graphics and Creative Design',

    'Graphic design, branding, logo creation, illustration, photography, animation, video editing, UI and UX design, digital artwork and professional creative services.',

    'graphics-creative-design'
),


/* ------------------------------------------------------------
   06. BUSINESS AND CONSULTING
------------------------------------------------------------ */

(
    'Business and Consulting',

    'Business advisory, management consulting, entrepreneurship support, business development, project management, human resource management, strategic planning and administrative consultancy.',

    'business-consulting'
),


/* ------------------------------------------------------------
   07. ACCOUNTING AND FINANCE
------------------------------------------------------------ */

(
    'Accounting and Finance',

    'Bookkeeping, accounting, financial management, auditing, tax preparation, payroll administration, financial reporting, budgeting, financial planning and accounting consultancy.',

    'accounting-finance'
),


/* ------------------------------------------------------------
   08. HEALTH AND WELLNESS
------------------------------------------------------------ */

(
    'Health and Wellness',

    'Wellness support, fitness coaching, physiotherapy, rehabilitation support, nutrition guidance, health education and appropriately qualified non-emergency health-related services.',

    'health-wellness'
),


/* ------------------------------------------------------------
   09. TRANSPORTATION AND LOGISTICS
------------------------------------------------------------ */

(
    'Transportation and Logistics',

    'General passenger and goods transportation, local delivery, moving services, transport coordination, fleet administration, route planning, logistics support and transportation consultancy. Dedicated app-based ride-hailing and freight-haulage services are covered by their specialised categories.',

    'transportation-logistics'
),


/* ------------------------------------------------------------
   10. CLEANING AND MAINTENANCE
------------------------------------------------------------ */

(
    'Cleaning and Maintenance',

    'Residential cleaning, commercial cleaning, office cleaning, industrial cleaning, sanitation, laundry, fumigation, pest control, deep cleaning and property maintenance.',

    'cleaning-maintenance'
),


/* ------------------------------------------------------------
   11. AGRICULTURE AND FARMING
------------------------------------------------------------ */

(
    'Agriculture and Farming',

    'Agricultural support, crop production, livestock farming, poultry farming, fisheries, aquaculture, farm management, agricultural consultancy, irrigation and agricultural equipment services.',

    'agriculture-farming'
),


/* ------------------------------------------------------------
   12. EVENTS AND ENTERTAINMENT
------------------------------------------------------------ */

(
    'Events and Entertainment',

    'Event planning, event coordination, entertainment management, event decoration, photography, videography, DJs, sound engineering, event equipment rental and entertainment services.',

    'events-entertainment'
),


/* ------------------------------------------------------------
   13. BEAUTY AND PERSONAL CARE
------------------------------------------------------------ */

(
    'Beauty and Personal Care',

    'Hair styling, barbing, makeup artistry, beauty treatments, skincare, nail care, massage services, grooming, personal care and professional beauty consultancy.',

    'beauty-personal-care'
),


/* ------------------------------------------------------------
   14. REPAIRS AND TECHNICAL SUPPORT
------------------------------------------------------------ */

(
    'Repairs and Technical Support',

    'Equipment repairs, appliance maintenance, computer repairs, mobile phone repairs, electronic troubleshooting, technical installations, machinery maintenance and professional technical support.',

    'repairs-technical-support'
),


/* ------------------------------------------------------------
   15. OTHER SERVICES
------------------------------------------------------------ */

(
    'Other Services',

    'Additional legitimate professional, commercial, domestic, technical, specialised and community services that do not fall within the other available marketplace categories.',

    'other-services'
),


/* ============================================================
   ADDITIONAL COMMERCIAL AND SPECIALISED CATEGORIES
============================================================ */


/* ------------------------------------------------------------
   16. COMMERCIAL DRIVING AND RIDE-HAILING
------------------------------------------------------------ */

(
    'Commercial Driving and Ride-Hailing',

    'Professional commercial driving services including Bolt-style ride-hailing operations, app-based transportation, taxi services, private hire drivers, executive chauffeurs, corporate drivers, passenger transportation and vehicle fleet operations.',

    'commercial-driving-ride-hailing'
),


/* ------------------------------------------------------------
   17. MARINE AND MARITIME ENGINEERING
------------------------------------------------------------ */

(
    'Marine and Maritime Engineering',

    'Marine engineering, maritime engineering consultancy, vessel maintenance, ship repairs, marine mechanical engineering, marine electrical systems, offshore engineering support, vessel inspection and maritime technical services.',

    'marine-maritime-engineering'
),


/* ------------------------------------------------------------
   18. MARINE TRANSPORT AND BOAT SERVICES
------------------------------------------------------------ */

(
    'Marine Transport and Boat Services',

    'Commercial boat transportation, passenger boat services, ferry operations, waterway transportation, boat operators, vessel chartering, marine cargo transportation, boat rentals and inland waterway logistics.',

    'marine-transport-boat-services'
),


/* ------------------------------------------------------------
   19. MECHANICAL ENGINEERING
------------------------------------------------------------ */

(
    'Mechanical Engineering',

    'Professional mechanical engineering services including machine design, industrial equipment installation, mechanical maintenance, machine repairs, engineering fabrication, manufacturing equipment servicing and mechanical systems inspection.',

    'mechanical-engineering'
),


/* ------------------------------------------------------------
   20. CATERING AND FOOD SERVICES
------------------------------------------------------------ */

(
    'Catering and Food Services',

    'Professional catering services including event catering, corporate catering, industrial catering, private chefs, home cooking, food preparation, restaurant services, baking, confectionery and food delivery.',

    'catering-food-services'
),


/* ------------------------------------------------------------
   21. PLUMBING AND WATER ENGINEERING
------------------------------------------------------------ */

(
    'Plumbing and Water Engineering',

    'Residential and commercial plumbing, pipe installation, plumbing repairs, borehole drilling, water treatment, water distribution systems, drainage installation, sewage management and water pump maintenance.',

    'plumbing-water-engineering'
),


/* ------------------------------------------------------------
   22. AUTOMOTIVE SERVICES
------------------------------------------------------------ */

(
    'Automotive Services',

    'Automobile engineering, vehicle servicing, auto mechanics, engine repairs, vehicle diagnostics, transmission repairs, auto electrical services, tyre services, panel beating, vehicle inspection and automobile maintenance.',

    'automotive-services'
),


/* ------------------------------------------------------------
   23. FREIGHT AND HAULAGE
------------------------------------------------------------ */

(
    'Freight and Haulage',

    'Commercial freight transportation, heavy-duty truck operations, cargo haulage, goods transportation, freight forwarding, courier services, warehouse logistics, cargo handling and supply-chain transportation.',

    'freight-haulage-delivery'
),


/* ------------------------------------------------------------
   24. ELECTRICAL AND ELECTRONICS ENGINEERING
------------------------------------------------------------ */

(
    'Electrical and Electronics Engineering',

    'Electrical engineering, electrical installations, industrial electrical maintenance, generator repairs, solar energy systems, inverter installations, electronics repairs, automation and electrical safety inspections.',

    'electrical-electronics-engineering'
),


/* ------------------------------------------------------------
   25. CIVIL AND STRUCTURAL ENGINEERING
------------------------------------------------------------ */

(
    'Civil and Structural Engineering',

    'Civil engineering, structural design, building engineering, road construction, bridge engineering, foundation design, infrastructure development, construction supervision and engineering consultancy.',

    'civil-structural-engineering'
),


/* ------------------------------------------------------------
   26. CONSTRUCTION AND BUILDING SERVICES
------------------------------------------------------------ */

(
    'Construction and Building Services',

    'Building construction, general contracting, masonry, bricklaying, roofing, tiling, plastering, concrete works, painting, renovation, architectural construction and property development.',

    'construction-building-services'
),


/* ------------------------------------------------------------
   27. MANUFACTURING AND INDUSTRIAL SERVICES
------------------------------------------------------------ */

(
    'Manufacturing and Industrial Services',

    'Industrial production, manufacturing engineering, welding, metal fabrication, machining, industrial equipment installation, factory maintenance, production consultancy and industrial automation.',

    'manufacturing-industrial-services'
),


/* ------------------------------------------------------------
   28. HOSPITALITY AND ACCOMMODATION
------------------------------------------------------------ */

(
    'Hospitality and Accommodation',

    'Hotel services, guesthouse management, short-stay accommodation, hospitality management, accommodation administration, hospitality consultancy and customer hospitality services.',

    'hospitality-accommodation'
),


/* ------------------------------------------------------------
   29. LEGAL AND ADMINISTRATIVE SERVICES
------------------------------------------------------------ */

(
    'Legal and Administrative Services',

    'Administrative assistance, business and corporate documentation, contract documentation support and compliance administration. Legal advice and representation must be provided only by appropriately qualified and authorised legal practitioners.',

    'legal-administrative-services'
),


/* ------------------------------------------------------------
   30. REAL ESTATE AND PROPERTY SERVICES
------------------------------------------------------------ */

(
    'Real Estate and Property Services',

    'Estate agency, property management, facility management, property inspection, property maintenance, real estate consultancy, property administration and property development support.',

    'real-estate-property-services'
),


/* ------------------------------------------------------------
   31. MARKETING AND MEDIA SERVICES
------------------------------------------------------------ */

(
    'Marketing and Media Services',

    'Digital marketing, social media management, advertising, content creation, search engine optimisation, public relations, media production, brand promotion and marketing consultancy.',

    'marketing-media-services'
),


/* ------------------------------------------------------------
   32. ENVIRONMENTAL AND WASTE MANAGEMENT
------------------------------------------------------------ */

(
    'Environmental and Waste Management',

    'Waste collection, waste disposal, recycling, environmental sanitation, environmental consultancy, pollution management, drainage maintenance and environmental management services.',

    'environmental-waste-management'
),


/* ------------------------------------------------------------
   33. SECURITY AND SAFETY SERVICES
------------------------------------------------------------ */

(
    'Security and Safety Services',

    'Security consultancy, CCTV installation, access control systems, alarm installation, security equipment maintenance, workplace safety consultancy and security risk assessment.',

    'security-safety-services'
);


/* ============================================================
   3. UPDATE EXISTING CATEGORIES

   Existing IDs remain unchanged.

   This protects existing references from:
   user_services
   service_requests
   service_matches
============================================================ */


UPDATE public.service_categories AS existing

SET

    category_name = seed.category_name,

    description = seed.description,

    is_active = TRUE

FROM marketplace_category_seed AS seed

WHERE existing.slug = seed.slug;


/* ============================================================
   4. INSERT MISSING CATEGORIES

   Existing category slugs are not duplicated.

   PostgreSQL generates new category IDs automatically.
============================================================ */


INSERT INTO public.service_categories (

    category_name,

    description,

    slug,

    is_active

)

SELECT

    seed.category_name,

    seed.description,

    seed.slug,

    TRUE

FROM marketplace_category_seed AS seed

WHERE NOT EXISTS (

    SELECT 1

    FROM public.service_categories AS existing

    WHERE existing.slug = seed.slug

);


/* ============================================================
   5. VERIFY CATEGORY SEED
============================================================ */


DO $$

DECLARE

    expected_count INTEGER;

    actual_count INTEGER;

BEGIN

    SELECT COUNT(*)

    INTO expected_count

    FROM marketplace_category_seed;


    SELECT COUNT(*)

    INTO actual_count

    FROM public.service_categories

    WHERE slug IN (

        SELECT slug

        FROM marketplace_category_seed

    );


    IF actual_count <> expected_count THEN

        RAISE EXCEPTION

            'Category seed verification failed. Expected %, found %.',

            expected_count,

            actual_count;

    END IF;


    RAISE NOTICE

        'SUCCESS: % marketplace categories have been verified.',

        actual_count;

END $$;


/* ============================================================
   6. DISPLAY ALL SEEDED CATEGORIES
============================================================ */


SELECT

    service_category_id,

    category_name,

    slug,

    is_active,

    created_at

FROM public.service_categories

WHERE slug IN (

    SELECT slug

    FROM marketplace_category_seed

)

ORDER BY

    category_name ASC;


/* ============================================================
   7. COMMIT TRANSACTION
============================================================ */


COMMIT;


/* ============================================================
   END OF MASTER MARKETPLACE SEED
============================================================ */




/* ============================================================
   SERVICE NETWORK MARKETPLACE
   STAGE 2: SEED CATEGORY-SPECIFIC SERVICE OPTIONS

   - Preserves all existing categories.
   - Does not modify category descriptions.
   - Allows duplicate option names across different categories.
   - Prevents duplicate option names within the same category.
   - Validates all 33 categories before inserting.
   ============================================================ */

BEGIN;


/* ============================================================
   1. CREATE TEMPORARY SEED TABLE
   ============================================================ */

CREATE TEMP TABLE seed_service_options (
    service_category_id INTEGER NOT NULL,
    category_slug VARCHAR(120) NOT NULL,
    keyword_name VARCHAR(150) NOT NULL,
    display_order INTEGER NOT NULL,

    PRIMARY KEY (
        service_category_id,
        display_order
    ),

    CHECK (LENGTH(BTRIM(keyword_name)) > 0),
    CHECK (display_order > 0)
) ON COMMIT DROP;


/* ============================================================
   2. INSERT CURATED CATEGORY-SPECIFIC OPTIONS
   ============================================================ */

INSERT INTO seed_service_options (
    service_category_id,
    category_slug,
    keyword_name,
    display_order
)
VALUES

/* 1. HOME SERVICES */
(1, 'home-services', 'Carpentry', 1),
(1, 'home-services', 'Painting', 2),
(1, 'home-services', 'Furniture assembly and installation', 3),
(1, 'home-services', 'Home improvement', 4),
(1, 'home-services', 'Door and window repairs', 5),
(1, 'home-services', 'Household fixture installation', 6),
(1, 'home-services', 'Minor household repairs', 7),

/* 2. EDUCATION AND TUTORING */
(2, 'education-tutoring', 'Academic tutoring', 1),
(2, 'education-tutoring', 'Private lessons', 2),
(2, 'education-tutoring', 'Online teaching', 3),
(2, 'education-tutoring', 'Examination preparation', 4),
(2, 'education-tutoring', 'Vocational training', 5),
(2, 'education-tutoring', 'Educational consultancy', 6),
(2, 'education-tutoring', 'Language instruction', 7),

/* 3. INFORMATION TECHNOLOGY */
(3, 'information-technology', 'Computer networking', 1),
(3, 'information-technology', 'Cybersecurity', 2),
(3, 'information-technology', 'Database administration', 3),
(3, 'information-technology', 'Cloud computing', 4),
(3, 'information-technology', 'Systems administration', 5),
(3, 'information-technology', 'IT support', 6),
(3, 'information-technology', 'IT infrastructure management', 7),

/* 4. WEB AND SOFTWARE DEVELOPMENT */
(4, 'web-software-development', 'Website development', 1),
(4, 'web-software-development', 'Frontend development', 2),
(4, 'web-software-development', 'Backend development', 3),
(4, 'web-software-development', 'Full-stack development', 4),
(4, 'web-software-development', 'Mobile application development', 5),
(4, 'web-software-development', 'API development', 6),
(4, 'web-software-development', 'Database development', 7),
(4, 'web-software-development', 'Software testing', 8),

/* 5. GRAPHICS AND CREATIVE DESIGN */
(5, 'graphics-creative-design', 'Graphic design', 1),
(5, 'graphics-creative-design', 'Brand identity design', 2),
(5, 'graphics-creative-design', 'Logo creation', 3),
(5, 'graphics-creative-design', 'Illustration', 4),
(5, 'graphics-creative-design', 'Photography', 5),
(5, 'graphics-creative-design', 'Animation', 6),
(5, 'graphics-creative-design', 'Video editing', 7),
(5, 'graphics-creative-design', 'UI and UX design', 8),

/* 6. BUSINESS AND CONSULTING */
(6, 'business-consulting', 'Business advisory', 1),
(6, 'business-consulting', 'Management consulting', 2),
(6, 'business-consulting', 'Entrepreneurship support', 3),
(6, 'business-consulting', 'Business development', 4),
(6, 'business-consulting', 'Project management', 5),
(6, 'business-consulting', 'Human resource management', 6),
(6, 'business-consulting', 'Strategic planning', 7),

/* 7. ACCOUNTING AND FINANCE */
(7, 'accounting-finance', 'Bookkeeping', 1),
(7, 'accounting-finance', 'Accounting', 2),
(7, 'accounting-finance', 'Financial management', 3),
(7, 'accounting-finance', 'Auditing', 4),
(7, 'accounting-finance', 'Tax preparation', 5),
(7, 'accounting-finance', 'Payroll administration', 6),
(7, 'accounting-finance', 'Financial reporting', 7),
(7, 'accounting-finance', 'Budgeting', 8),

/* 8. HEALTH AND WELLNESS */
(8, 'health-wellness', 'Wellness support', 1),
(8, 'health-wellness', 'Fitness coaching', 2),
(8, 'health-wellness', 'Physiotherapy', 3),
(8, 'health-wellness', 'Rehabilitation support', 4),
(8, 'health-wellness', 'Nutrition guidance', 5),
(8, 'health-wellness', 'Health education', 6),
(8, 'health-wellness', 'Personal fitness training', 7),

/* 9. TRANSPORTATION AND LOGISTICS */
(9, 'transportation-logistics', 'Passenger transportation', 1),
(9, 'transportation-logistics', 'Goods transportation', 2),
(9, 'transportation-logistics', 'Local delivery', 3),
(9, 'transportation-logistics', 'Moving services', 4),
(9, 'transportation-logistics', 'Transport coordination', 5),
(9, 'transportation-logistics', 'Fleet administration', 6),
(9, 'transportation-logistics', 'Route planning', 7),

/* 10. CLEANING AND MAINTENANCE */
(10, 'cleaning-maintenance', 'Residential cleaning', 1),
(10, 'cleaning-maintenance', 'Commercial cleaning', 2),
(10, 'cleaning-maintenance', 'Office cleaning', 3),
(10, 'cleaning-maintenance', 'Industrial cleaning', 4),
(10, 'cleaning-maintenance', 'Sanitation', 5),
(10, 'cleaning-maintenance', 'Laundry services', 6),
(10, 'cleaning-maintenance', 'Fumigation', 7),
(10, 'cleaning-maintenance', 'Pest control', 8),
(10, 'cleaning-maintenance', 'Deep cleaning', 9),

/* 11. AGRICULTURE AND FARMING */
(11, 'agriculture-farming', 'Agricultural support', 1),
(11, 'agriculture-farming', 'Crop production', 2),
(11, 'agriculture-farming', 'Livestock farming', 3),
(11, 'agriculture-farming', 'Poultry farming', 4),
(11, 'agriculture-farming', 'Fisheries', 5),
(11, 'agriculture-farming', 'Aquaculture', 6),
(11, 'agriculture-farming', 'Farm management', 7),
(11, 'agriculture-farming', 'Agricultural consultancy', 8),
(11, 'agriculture-farming', 'Irrigation services', 9),

/* 12. EVENTS AND ENTERTAINMENT */
(12, 'events-entertainment', 'Event planning', 1),
(12, 'events-entertainment', 'Event coordination', 2),
(12, 'events-entertainment', 'Entertainment management', 3),
(12, 'events-entertainment', 'Event decoration', 4),
(12, 'events-entertainment', 'Photography', 5),
(12, 'events-entertainment', 'Videography', 6),
(12, 'events-entertainment', 'DJ services', 7),
(12, 'events-entertainment', 'Sound engineering', 8),
(12, 'events-entertainment', 'Event equipment rental', 9),

/* 13. BEAUTY AND PERSONAL CARE */
(13, 'beauty-personal-care', 'Hair styling', 1),
(13, 'beauty-personal-care', 'Barbing', 2),
(13, 'beauty-personal-care', 'Makeup artistry', 3),
(13, 'beauty-personal-care', 'Beauty treatments', 4),
(13, 'beauty-personal-care', 'Skincare', 5),
(13, 'beauty-personal-care', 'Nail care', 6),
(13, 'beauty-personal-care', 'Massage services', 7),
(13, 'beauty-personal-care', 'Personal grooming', 8),

/* 14. REPAIRS AND TECHNICAL SUPPORT */
(14, 'repairs-technical-support', 'Equipment repairs', 1),
(14, 'repairs-technical-support', 'Appliance maintenance', 2),
(14, 'repairs-technical-support', 'Computer repairs', 3),
(14, 'repairs-technical-support', 'Mobile phone repairs', 4),
(14, 'repairs-technical-support', 'Electronic troubleshooting', 5),
(14, 'repairs-technical-support', 'Technical installations', 6),
(14, 'repairs-technical-support', 'Machinery maintenance', 7),

/* 15. OTHER SERVICES */
(15, 'other-services', 'Tailoring and clothing alterations', 1),
(15, 'other-services', 'Translation services', 2),
(15, 'other-services', 'Errand services', 3),
(15, 'other-services', 'Personal assistance', 4),
(15, 'other-services', 'Community support services', 5),
(15, 'other-services', 'Specialised professional services', 6),
(15, 'other-services', 'General assistance services', 7),

/* 16. COMMERCIAL DRIVING AND RIDE-HAILING */
(16, 'commercial-driving-ride-hailing', 'App-based transportation', 1),
(16, 'commercial-driving-ride-hailing', 'Taxi services', 2),
(16, 'commercial-driving-ride-hailing', 'Private hire driving', 3),
(16, 'commercial-driving-ride-hailing', 'Executive chauffeur services', 4),
(16, 'commercial-driving-ride-hailing', 'Corporate driving', 5),
(16, 'commercial-driving-ride-hailing', 'Passenger transportation', 6),
(16, 'commercial-driving-ride-hailing', 'Vehicle fleet operations', 7),

/* 17. MARINE AND MARITIME ENGINEERING */
(17, 'marine-maritime-engineering', 'Marine engineering', 1),
(17, 'marine-maritime-engineering', 'Maritime engineering consultancy', 2),
(17, 'marine-maritime-engineering', 'Vessel maintenance', 3),
(17, 'marine-maritime-engineering', 'Ship repairs', 4),
(17, 'marine-maritime-engineering', 'Marine mechanical engineering', 5),
(17, 'marine-maritime-engineering', 'Marine electrical systems', 6),
(17, 'marine-maritime-engineering', 'Offshore engineering support', 7),
(17, 'marine-maritime-engineering', 'Vessel inspection', 8),

/* 18. MARINE TRANSPORT AND BOAT SERVICES */
(18, 'marine-transport-boat-services', 'Commercial boat transportation', 1),
(18, 'marine-transport-boat-services', 'Passenger boat services', 2),
(18, 'marine-transport-boat-services', 'Ferry operations', 3),
(18, 'marine-transport-boat-services', 'Waterway transportation', 4),
(18, 'marine-transport-boat-services', 'Boat operators', 5),
(18, 'marine-transport-boat-services', 'Vessel chartering', 6),
(18, 'marine-transport-boat-services', 'Marine cargo transportation', 7),
(18, 'marine-transport-boat-services', 'Boat rentals', 8),

/* 19. MECHANICAL ENGINEERING */
(19, 'mechanical-engineering', 'Machine design', 1),
(19, 'mechanical-engineering', 'Industrial equipment installation', 2),
(19, 'mechanical-engineering', 'Mechanical maintenance', 3),
(19, 'mechanical-engineering', 'Machine repairs', 4),
(19, 'mechanical-engineering', 'Engineering fabrication', 5),
(19, 'mechanical-engineering', 'Manufacturing equipment servicing', 6),
(19, 'mechanical-engineering', 'Mechanical systems inspection', 7),

/* 20. CATERING AND FOOD SERVICES */
(20, 'catering-food-services', 'Event catering', 1),
(20, 'catering-food-services', 'Corporate catering', 2),
(20, 'catering-food-services', 'Industrial catering', 3),
(20, 'catering-food-services', 'Private chefs', 4),
(20, 'catering-food-services', 'Home cooking', 5),
(20, 'catering-food-services', 'Food preparation', 6),
(20, 'catering-food-services', 'Restaurant services', 7),
(20, 'catering-food-services', 'Baking', 8),
(20, 'catering-food-services', 'Food delivery', 9),

/* 21. PLUMBING AND WATER ENGINEERING */
(21, 'plumbing-water-engineering', 'Residential plumbing', 1),
(21, 'plumbing-water-engineering', 'Commercial plumbing', 2),
(21, 'plumbing-water-engineering', 'Pipe installation', 3),
(21, 'plumbing-water-engineering', 'Plumbing repairs', 4),
(21, 'plumbing-water-engineering', 'Borehole drilling', 5),
(21, 'plumbing-water-engineering', 'Water treatment', 6),
(21, 'plumbing-water-engineering', 'Water distribution systems', 7),
(21, 'plumbing-water-engineering', 'Drainage installation', 8),
(21, 'plumbing-water-engineering', 'Water pump maintenance', 9),

/* 22. AUTOMOTIVE SERVICES */
(22, 'automotive-services', 'Automobile engineering', 1),
(22, 'automotive-services', 'Vehicle servicing', 2),
(22, 'automotive-services', 'Auto mechanics', 3),
(22, 'automotive-services', 'Engine repairs', 4),
(22, 'automotive-services', 'Vehicle diagnostics', 5),
(22, 'automotive-services', 'Transmission repairs', 6),
(22, 'automotive-services', 'Auto electrical services', 7),
(22, 'automotive-services', 'Tyre services', 8),
(22, 'automotive-services', 'Panel beating', 9),
(22, 'automotive-services', 'Vehicle inspection', 10),

/* 23. FREIGHT AND HAULAGE */
(23, 'freight-haulage-delivery', 'Commercial freight transportation', 1),
(23, 'freight-haulage-delivery', 'Heavy-duty truck operations', 2),
(23, 'freight-haulage-delivery', 'Cargo haulage', 3),
(23, 'freight-haulage-delivery', 'Goods transportation', 4),
(23, 'freight-haulage-delivery', 'Freight forwarding', 5),
(23, 'freight-haulage-delivery', 'Courier services', 6),
(23, 'freight-haulage-delivery', 'Warehouse logistics', 7),
(23, 'freight-haulage-delivery', 'Cargo handling', 8),

/* 24. ELECTRICAL AND ELECTRONICS ENGINEERING */
(24, 'electrical-electronics-engineering', 'Electrical engineering', 1),
(24, 'electrical-electronics-engineering', 'Electrical installations', 2),
(24, 'electrical-electronics-engineering', 'Industrial electrical maintenance', 3),
(24, 'electrical-electronics-engineering', 'Generator repairs', 4),
(24, 'electrical-electronics-engineering', 'Solar energy systems', 5),
(24, 'electrical-electronics-engineering', 'Inverter installations', 6),
(24, 'electrical-electronics-engineering', 'Electronics repairs', 7),
(24, 'electrical-electronics-engineering', 'Electrical safety inspections', 8),
(24, 'electrical-electronics-engineering', 'Automation systems', 9),

/* 25. CIVIL AND STRUCTURAL ENGINEERING */
(25, 'civil-structural-engineering', 'Civil engineering', 1),
(25, 'civil-structural-engineering', 'Structural design', 2),
(25, 'civil-structural-engineering', 'Building engineering', 3),
(25, 'civil-structural-engineering', 'Road construction', 4),
(25, 'civil-structural-engineering', 'Bridge engineering', 5),
(25, 'civil-structural-engineering', 'Foundation design', 6),
(25, 'civil-structural-engineering', 'Infrastructure development', 7),
(25, 'civil-structural-engineering', 'Construction supervision', 8),

/* 26. CONSTRUCTION AND BUILDING SERVICES */
(26, 'construction-building-services', 'Building construction', 1),
(26, 'construction-building-services', 'General contracting', 2),
(26, 'construction-building-services', 'Masonry', 3),
(26, 'construction-building-services', 'Bricklaying', 4),
(26, 'construction-building-services', 'Roofing', 5),
(26, 'construction-building-services', 'Tiling', 6),
(26, 'construction-building-services', 'Plastering', 7),
(26, 'construction-building-services', 'Concrete works', 8),
(26, 'construction-building-services', 'Painting', 9),
(26, 'construction-building-services', 'Renovation', 10),

/* 27. MANUFACTURING AND INDUSTRIAL SERVICES */
(27, 'manufacturing-industrial-services', 'Industrial production', 1),
(27, 'manufacturing-industrial-services', 'Manufacturing engineering', 2),
(27, 'manufacturing-industrial-services', 'Welding', 3),
(27, 'manufacturing-industrial-services', 'Metal fabrication', 4),
(27, 'manufacturing-industrial-services', 'Machining', 5),
(27, 'manufacturing-industrial-services', 'Industrial equipment installation', 6),
(27, 'manufacturing-industrial-services', 'Factory maintenance', 7),
(27, 'manufacturing-industrial-services', 'Industrial automation', 8),

/* 28. HOSPITALITY AND ACCOMMODATION */
(28, 'hospitality-accommodation', 'Hotel services', 1),
(28, 'hospitality-accommodation', 'Guesthouse management', 2),
(28, 'hospitality-accommodation', 'Short-stay accommodation', 3),
(28, 'hospitality-accommodation', 'Hospitality management', 4),
(28, 'hospitality-accommodation', 'Accommodation administration', 5),
(28, 'hospitality-accommodation', 'Hospitality consultancy', 6),
(28, 'hospitality-accommodation', 'Guest services', 7),

/* 29. LEGAL AND ADMINISTRATIVE SERVICES */
(29, 'legal-administrative-services', 'Administrative assistance', 1),
(29, 'legal-administrative-services', 'Business documentation', 2),
(29, 'legal-administrative-services', 'Corporate documentation', 3),
(29, 'legal-administrative-services', 'Contract documentation support', 4),
(29, 'legal-administrative-services', 'Compliance administration', 5),
(29, 'legal-administrative-services', 'Document preparation', 6),
(29, 'legal-administrative-services', 'Records management', 7),

/* 30. REAL ESTATE AND PROPERTY SERVICES */
(30, 'real-estate-property-services', 'Estate agency', 1),
(30, 'real-estate-property-services', 'Property management', 2),
(30, 'real-estate-property-services', 'Facility management', 3),
(30, 'real-estate-property-services', 'Property inspection', 4),
(30, 'real-estate-property-services', 'Property maintenance', 5),
(30, 'real-estate-property-services', 'Real estate consultancy', 6),
(30, 'real-estate-property-services', 'Property administration', 7),
(30, 'real-estate-property-services', 'Property development support', 8),

/* 31. MARKETING AND MEDIA SERVICES */
(31, 'marketing-media-services', 'Digital marketing', 1),
(31, 'marketing-media-services', 'Social media management', 2),
(31, 'marketing-media-services', 'Advertising', 3),
(31, 'marketing-media-services', 'Content creation', 4),
(31, 'marketing-media-services', 'Search engine optimisation', 5),
(31, 'marketing-media-services', 'Public relations', 6),
(31, 'marketing-media-services', 'Media production', 7),
(31, 'marketing-media-services', 'Brand promotion', 8),
(31, 'marketing-media-services', 'Marketing consultancy', 9),

/* 32. ENVIRONMENTAL AND WASTE MANAGEMENT */
(32, 'environmental-waste-management', 'Waste collection', 1),
(32, 'environmental-waste-management', 'Waste disposal', 2),
(32, 'environmental-waste-management', 'Recycling', 3),
(32, 'environmental-waste-management', 'Environmental sanitation', 4),
(32, 'environmental-waste-management', 'Environmental consultancy', 5),
(32, 'environmental-waste-management', 'Pollution management', 6),
(32, 'environmental-waste-management', 'Drainage maintenance', 7),
(32, 'environmental-waste-management', 'Environmental management', 8),

/* 33. SECURITY AND SAFETY SERVICES */
(33, 'security-safety-services', 'Security consultancy', 1),
(33, 'security-safety-services', 'CCTV installation', 2),
(33, 'security-safety-services', 'Access control systems', 3),
(33, 'security-safety-services', 'Alarm installation', 4),
(33, 'security-safety-services', 'Security equipment maintenance', 5),
(33, 'security-safety-services', 'Workplace safety consultancy', 6),
(33, 'security-safety-services', 'Security risk assessment', 7),
(33, 'security-safety-services', 'Fire safety inspections', 8);


/* ============================================================
   3. VALIDATE ALL 33 CATEGORY REFERENCES
   ============================================================ */

DO $$
DECLARE
    category_count INTEGER;
    invalid_count INTEGER;
BEGIN

    SELECT COUNT(DISTINCT service_category_id)
    INTO category_count
    FROM seed_service_options;

    IF category_count <> 33 THEN
        RAISE EXCEPTION
            'Seed validation failed: expected 33 categories, found %.',
            category_count;
    END IF;

    SELECT COUNT(*)
    INTO invalid_count
    FROM (
        SELECT DISTINCT
            service_category_id,
            category_slug
        FROM seed_service_options
    ) AS expected
    LEFT JOIN public.service_categories AS actual
        ON actual.service_category_id = expected.service_category_id
       AND actual.slug = expected.category_slug
       AND actual.is_active = TRUE
    WHERE actual.service_category_id IS NULL;

    IF invalid_count > 0 THEN
        RAISE EXCEPTION
            'Seed validation failed: % category references are missing, inactive, or have incorrect slugs.',
            invalid_count;
    END IF;

    RAISE NOTICE
        'SUCCESS: All 33 category references passed validation.';

END $$;


/* ============================================================
   4. INSERT CATEGORY OPTIONS
   ============================================================ */

INSERT INTO public.service_category_keywords (
    service_category_id,
    keyword_name,
    display_order,
    is_active
)
SELECT
    seed.service_category_id,
    BTRIM(seed.keyword_name),
    seed.display_order,
    TRUE
FROM seed_service_options AS seed
WHERE NOT EXISTS (
    SELECT 1
    FROM public.service_category_keywords AS existing
    WHERE existing.service_category_id = seed.service_category_id
      AND LOWER(BTRIM(existing.keyword_name)) =
          LOWER(BTRIM(seed.keyword_name))
);


/* ============================================================
   5. VERIFY THE SEEDED OPTIONS
   ============================================================ */

DO $$
DECLARE
    seeded_count INTEGER;
    category_count INTEGER;
BEGIN

    SELECT COUNT(*)
    INTO seeded_count
    FROM public.service_category_keywords;

    SELECT COUNT(DISTINCT service_category_id)
    INTO category_count
    FROM public.service_category_keywords
    WHERE is_active = TRUE;

    IF category_count <> 33 THEN
        RAISE EXCEPTION
            'Final validation failed: expected options in 33 categories, found %.',
            category_count;
    END IF;

    IF seeded_count = 0 THEN
        RAISE EXCEPTION
            'Final validation failed: no category options were inserted.';
    END IF;

    RAISE NOTICE
        'SUCCESS: % category options are stored across % categories.',
        seeded_count,
        category_count;

END $$;


COMMIT;