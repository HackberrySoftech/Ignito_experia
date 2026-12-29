-- Biology & Microbiology Virtual Laboratory: content catalogue and student records.
-- Additive: creates biology_* tables only and never alters or drops an existing table.
-- NOT run at API startup. Apply once with: node scripts/create_biology_tables.mjs
-- Saved cases use the existing table biology_saved_sessions (010_biology_lab.sql).

-- ---------- Core catalogue ----------

CREATE TABLE IF NOT EXISTS `biology_learning_levels` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(80) NOT NULL,
  `slug` VARCHAR(80) NOT NULL,
  `description` TEXT NULL,
  `display_order` INT NOT NULL DEFAULT 0,
  `status` ENUM('active','inactive') NOT NULL DEFAULT 'active',
  `seed_hash` CHAR(40) NULL COMMENT 'Content hash of the built-in row',
  `updated_by` VARCHAR(64) NULL COMMENT 'Set when an owner edits the row; the seed then leaves it alone',
  UNIQUE KEY `UQ_bio_lvl` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `biology_categories` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `parent_id` INT NULL,
  `name` VARCHAR(120) NOT NULL,
  `slug` VARCHAR(120) NOT NULL,
  `description` TEXT NULL,
  `icon` VARCHAR(64) NULL,
  `thumbnail_url` VARCHAR(500) NULL,
  `display_order` INT NOT NULL DEFAULT 0,
  `status` ENUM('active','inactive') NOT NULL DEFAULT 'active',
  `seed_hash` CHAR(40) NULL COMMENT 'Content hash of the built-in row',
  `updated_by` VARCHAR(64) NULL COMMENT 'Set when an owner edits the row; the seed then leaves it alone',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `UQ_bio_cat` (`slug`),
  INDEX `IDX_bio_cat_parent_id` (`parent_id`),
  CONSTRAINT `FK_bio_cat_parent_id` FOREIGN KEY (`parent_id`) REFERENCES `biology_categories` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- 3D models ----------

CREATE TABLE IF NOT EXISTS `biology_3d_models` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `model_name` VARCHAR(200) NOT NULL,
  `model_slug` VARCHAR(160) NOT NULL,
  `model_type` VARCHAR(40) NOT NULL,
  `category_id` INT NULL,
  `file_url` VARCHAR(500) NULL COMMENT 'NULL for a procedural model',
  `thumbnail_url` VARCHAR(500) NULL,
  `file_format` ENUM('glb','gltf','procedural') NOT NULL DEFAULT 'procedural',
  `file_size` BIGINT NULL,
  `model_version` VARCHAR(20) NOT NULL DEFAULT '1',
  `compression_type` VARCHAR(20) NULL,
  `is_animated` TINYINT(1) NOT NULL DEFAULT 0,
  `animation_config` JSON NULL,
  `camera_config` JSON NULL,
  `material_config` JSON NULL,
  `metadata` JSON NULL COMMENT 'Procedural builder and parameters, or the inspected GLB contents',
  `status` ENUM('active','inactive') NOT NULL DEFAULT 'active',
  `seed_hash` CHAR(40) NULL COMMENT 'Content hash of the built-in row',
  `updated_by` VARCHAR(64) NULL COMMENT 'Set when an owner edits the row; the seed then leaves it alone',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `UQ_bio_mdl` (`model_slug`),
  INDEX `IDX_bio_mdl_category_id` (`category_id`),
  CONSTRAINT `FK_bio_mdl_category_id` FOREIGN KEY (`category_id`) REFERENCES `biology_categories` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `biology_model_layers` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `model_id` INT NOT NULL,
  `layer_name` VARCHAR(120) NOT NULL,
  `mesh_names` JSON NOT NULL,
  `default_visibility` TINYINT(1) NOT NULL DEFAULT 1,
  `display_order` INT NOT NULL DEFAULT 0,
  UNIQUE KEY `UQ_bio_mly` (`model_id`, `layer_name`),
  CONSTRAINT `FK_bio_mly_model_id` FOREIGN KEY (`model_id`) REFERENCES `biology_3d_models` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `biology_model_animations` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `model_id` INT NOT NULL,
  `animation_name` VARCHAR(120) NOT NULL,
  `animation_clip` VARCHAR(160) NOT NULL,
  `description` TEXT NULL,
  `playback_config` JSON NULL,
  UNIQUE KEY `UQ_bio_man` (`model_id`, `animation_name`),
  CONSTRAINT `FK_bio_man_model_id` FOREIGN KEY (`model_id`) REFERENCES `biology_3d_models` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Topics ----------

CREATE TABLE IF NOT EXISTS `biology_topics` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `category_id` INT NULL,
  `parent_topic_id` INT NULL,
  `level_id` INT NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `slug` VARCHAR(160) NOT NULL,
  `description` TEXT NULL,
  `learning_objectives` JSON NULL,
  `theory` MEDIUMTEXT NULL,
  `safety_notes` TEXT NULL,
  `link_config` JSON NULL COMMENT 'Activities of the topic: [{view, id, label}]',
  `thumbnail_url` VARCHAR(500) NULL,
  `display_order` INT NOT NULL DEFAULT 0,
  `status` ENUM('active','inactive') NOT NULL DEFAULT 'active',
  `seed_hash` CHAR(40) NULL COMMENT 'Content hash of the built-in row',
  `updated_by` VARCHAR(64) NULL COMMENT 'Set when an owner edits the row; the seed then leaves it alone',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `UQ_bio_top` (`slug`),
  INDEX `IDX_bio_top_category_id` (`category_id`),
  INDEX `IDX_bio_top_parent_topic_id` (`parent_topic_id`),
  INDEX `IDX_bio_top_level_id` (`level_id`),
  CONSTRAINT `FK_bio_top_category_id` FOREIGN KEY (`category_id`) REFERENCES `biology_categories` (`id`) ON DELETE SET NULL,
  CONSTRAINT `FK_bio_top_parent_topic_id` FOREIGN KEY (`parent_topic_id`) REFERENCES `biology_topics` (`id`) ON DELETE SET NULL,
  CONSTRAINT `FK_bio_top_level_id` FOREIGN KEY (`level_id`) REFERENCES `biology_learning_levels` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Organisms, blood cells and other microscopic specimens ----------

CREATE TABLE IF NOT EXISTS `biology_organisms` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `category_id` INT NOT NULL,
  `level_id` INT NULL,
  `scientific_name` VARCHAR(200) NOT NULL,
  `common_name` VARCHAR(200) NULL,
  `slug` VARCHAR(160) NOT NULL,
  `organism_type` VARCHAR(40) NOT NULL,
  `morphology` VARCHAR(300) NULL,
  `shape` VARCHAR(80) NULL,
  `gram_reaction` VARCHAR(80) NULL,
  `size_description` VARCHAR(160) NULL,
  `classification` VARCHAR(300) NULL,
  `description` TEXT NULL,
  `characteristics` JSON NULL,
  `habitat` VARCHAR(400) NULL,
  `educational_notes` TEXT NULL,
  `thumbnail_url` VARCHAR(500) NULL,
  `display_order` INT NOT NULL DEFAULT 0,
  `status` ENUM('active','inactive') NOT NULL DEFAULT 'active',
  `seed_hash` CHAR(40) NULL COMMENT 'Content hash of the built-in row',
  `updated_by` VARCHAR(64) NULL COMMENT 'Set when an owner edits the row; the seed then leaves it alone',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `UQ_bio_org` (`slug`),
  INDEX `IDX_bio_org_category_id` (`category_id`),
  INDEX `IDX_bio_org_level_id` (`level_id`),
  INDEX `IDX_bio_org_x0` (`organism_type`, `status`),
  INDEX `IDX_bio_org_x1` (`scientific_name`),
  CONSTRAINT `FK_bio_org_category_id` FOREIGN KEY (`category_id`) REFERENCES `biology_categories` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_bio_org_level_id` FOREIGN KEY (`level_id`) REFERENCES `biology_learning_levels` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `biology_taxonomy` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `organism_id` INT NOT NULL,
  `domain` VARCHAR(120) NULL,
  `kingdom` VARCHAR(120) NULL,
  `phylum` VARCHAR(120) NULL,
  `class_name` VARCHAR(120) NULL,
  `order_name` VARCHAR(120) NULL,
  `family` VARCHAR(120) NULL,
  `genus` VARCHAR(120) NULL,
  `species` VARCHAR(120) NULL,
  `subspecies` VARCHAR(120) NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `UQ_bio_tax` (`organism_id`),
  CONSTRAINT `FK_bio_tax_organism_id` FOREIGN KEY (`organism_id`) REFERENCES `biology_organisms` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `biology_organism_structures` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `organism_id` INT NOT NULL,
  `structure_name` VARCHAR(160) NOT NULL,
  `scientific_description` TEXT NULL,
  `biological_function` TEXT NULL,
  `mesh_name` VARCHAR(160) NULL COMMENT 'Part of the 3D model this row describes',
  `position` ENUM('external','internal') NOT NULL DEFAULT 'external',
  `display_order` INT NOT NULL DEFAULT 0,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `UQ_bio_ost` (`organism_id`, `structure_name`),
  CONSTRAINT `FK_bio_ost_organism_id` FOREIGN KEY (`organism_id`) REFERENCES `biology_organisms` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `biology_organism_models` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `organism_id` INT NOT NULL,
  `model_id` INT NOT NULL,
  `representation_type` ENUM('whole-organism','cross-section','internal-structure','external-structure','animation','microscopic-appearance') NOT NULL DEFAULT 'whole-organism',
  `is_primary` TINYINT(1) NOT NULL DEFAULT 1,
  `display_order` INT NOT NULL DEFAULT 0,
  UNIQUE KEY `UQ_bio_omd` (`organism_id`, `model_id`, `representation_type`),
  INDEX `IDX_bio_omd_model_id` (`model_id`),
  CONSTRAINT `FK_bio_omd_organism_id` FOREIGN KEY (`organism_id`) REFERENCES `biology_organisms` (`id`) ON DELETE CASCADE,
  CONSTRAINT `FK_bio_omd_model_id` FOREIGN KEY (`model_id`) REFERENCES `biology_3d_models` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Anatomy ----------

CREATE TABLE IF NOT EXISTS `biology_body_systems` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(120) NOT NULL,
  `slug` VARCHAR(120) NOT NULL,
  `description` TEXT NULL,
  `thumbnail_url` VARCHAR(500) NULL,
  `model_id` INT NULL,
  `display_order` INT NOT NULL DEFAULT 0,
  `status` ENUM('active','inactive') NOT NULL DEFAULT 'active',
  `seed_hash` CHAR(40) NULL COMMENT 'Content hash of the built-in row',
  `updated_by` VARCHAR(64) NULL COMMENT 'Set when an owner edits the row; the seed then leaves it alone',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `UQ_bio_sys` (`slug`),
  INDEX `IDX_bio_sys_model_id` (`model_id`),
  CONSTRAINT `FK_bio_sys_model_id` FOREIGN KEY (`model_id`) REFERENCES `biology_3d_models` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `biology_organs` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `body_system_id` INT NOT NULL,
  `name` VARCHAR(160) NOT NULL,
  `slug` VARCHAR(120) NOT NULL,
  `description` TEXT NULL,
  `function` TEXT NULL,
  `anatomy_details` JSON NULL,
  `model_id` INT NULL,
  `thumbnail_url` VARCHAR(500) NULL,
  `display_order` INT NOT NULL DEFAULT 0,
  `status` ENUM('active','inactive') NOT NULL DEFAULT 'active',
  `seed_hash` CHAR(40) NULL COMMENT 'Content hash of the built-in row',
  `updated_by` VARCHAR(64) NULL COMMENT 'Set when an owner edits the row; the seed then leaves it alone',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `UQ_bio_ogn` (`slug`),
  INDEX `IDX_bio_ogn_body_system_id` (`body_system_id`),
  INDEX `IDX_bio_ogn_model_id` (`model_id`),
  CONSTRAINT `FK_bio_ogn_body_system_id` FOREIGN KEY (`body_system_id`) REFERENCES `biology_body_systems` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_bio_ogn_model_id` FOREIGN KEY (`model_id`) REFERENCES `biology_3d_models` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `biology_anatomical_structures` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `organ_id` INT NOT NULL,
  `parent_structure_id` INT NULL,
  `structure_name` VARCHAR(160) NOT NULL,
  `mesh_name` VARCHAR(160) NULL,
  `description` TEXT NULL,
  `function` TEXT NULL,
  `anatomical_layer` VARCHAR(80) NULL,
  `annotation_position` JSON NULL COMMENT 'Point and normal on the organ surface: [x,y,z,nx,ny,nz]',
  `display_order` INT NOT NULL DEFAULT 0,
  UNIQUE KEY `UQ_bio_ast` (`organ_id`, `structure_name`),
  INDEX `IDX_bio_ast_parent_structure_id` (`parent_structure_id`),
  CONSTRAINT `FK_bio_ast_organ_id` FOREIGN KEY (`organ_id`) REFERENCES `biology_organs` (`id`) ON DELETE CASCADE,
  CONSTRAINT `FK_bio_ast_parent_structure_id` FOREIGN KEY (`parent_structure_id`) REFERENCES `biology_anatomical_structures` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `biology_model_annotations` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `model_id` INT NOT NULL,
  `structure_id` INT NULL COMMENT 'Anatomical structure, for organ models',
  `annotation_name` VARCHAR(160) NOT NULL,
  `mesh_name` VARCHAR(160) NULL,
  `position_x` DOUBLE NULL,
  `position_y` DOUBLE NULL,
  `position_z` DOUBLE NULL,
  `description` TEXT NULL,
  `function` TEXT NULL,
  `display_order` INT NOT NULL DEFAULT 0,
  UNIQUE KEY `UQ_bio_mnt` (`model_id`, `annotation_name`),
  INDEX `IDX_bio_mnt_structure_id` (`structure_id`),
  CONSTRAINT `FK_bio_mnt_model_id` FOREIGN KEY (`model_id`) REFERENCES `biology_3d_models` (`id`) ON DELETE CASCADE,
  CONSTRAINT `FK_bio_mnt_structure_id` FOREIGN KEY (`structure_id`) REFERENCES `biology_anatomical_structures` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Diseases ----------

CREATE TABLE IF NOT EXISTS `biology_diseases` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(200) NOT NULL,
  `slug` VARCHAR(160) NOT NULL,
  `disease_category` VARCHAR(80) NOT NULL,
  `description` TEXT NULL,
  `symptoms_overview` JSON NULL,
  `transmission_overview` TEXT NULL,
  `pathophysiology` TEXT NULL,
  `diagnostic_concepts` TEXT NULL,
  `prevention` TEXT NULL,
  `thumbnail_url` VARCHAR(500) NULL,
  `status` ENUM('active','inactive') NOT NULL DEFAULT 'active',
  `seed_hash` CHAR(40) NULL COMMENT 'Content hash of the built-in row',
  `updated_by` VARCHAR(64) NULL COMMENT 'Set when an owner edits the row; the seed then leaves it alone',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `UQ_bio_dis` (`slug`),
  INDEX `IDX_bio_dis_x0` (`disease_category`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `biology_organism_diseases` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `organism_id` INT NOT NULL,
  `disease_id` INT NOT NULL,
  `relationship_type` VARCHAR(40) NOT NULL DEFAULT 'causes',
  `notes` VARCHAR(500) NULL,
  UNIQUE KEY `UQ_bio_ods` (`organism_id`, `disease_id`),
  INDEX `IDX_bio_ods_disease_id` (`disease_id`),
  CONSTRAINT `FK_bio_ods_organism_id` FOREIGN KEY (`organism_id`) REFERENCES `biology_organisms` (`id`) ON DELETE CASCADE,
  CONSTRAINT `FK_bio_ods_disease_id` FOREIGN KEY (`disease_id`) REFERENCES `biology_diseases` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `biology_disease_states` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `disease_id` INT NOT NULL,
  `organ_id` INT NOT NULL,
  `disease_model_id` INT NULL,
  `visual_configuration` JSON NULL,
  `pathology_description` TEXT NULL,
  `baseline_state` JSON NULL,
  `status` ENUM('active','inactive') NOT NULL DEFAULT 'active',
  UNIQUE KEY `UQ_bio_dst` (`disease_id`, `organ_id`),
  INDEX `IDX_bio_dst_organ_id` (`organ_id`),
  INDEX `IDX_bio_dst_disease_model_id` (`disease_model_id`),
  CONSTRAINT `FK_bio_dst_disease_id` FOREIGN KEY (`disease_id`) REFERENCES `biology_diseases` (`id`) ON DELETE CASCADE,
  CONSTRAINT `FK_bio_dst_organ_id` FOREIGN KEY (`organ_id`) REFERENCES `biology_organs` (`id`) ON DELETE CASCADE,
  CONSTRAINT `FK_bio_dst_disease_model_id` FOREIGN KEY (`disease_model_id`) REFERENCES `biology_3d_models` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `biology_disease_models` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `disease_id` INT NOT NULL,
  `model_id` INT NOT NULL,
  `organ_id` INT NULL,
  `visual_effect_config` JSON NULL,
  `display_order` INT NOT NULL DEFAULT 0,
  UNIQUE KEY `UQ_bio_dmd` (`disease_id`, `model_id`),
  INDEX `IDX_bio_dmd_model_id` (`model_id`),
  INDEX `IDX_bio_dmd_organ_id` (`organ_id`),
  CONSTRAINT `FK_bio_dmd_disease_id` FOREIGN KEY (`disease_id`) REFERENCES `biology_diseases` (`id`) ON DELETE CASCADE,
  CONSTRAINT `FK_bio_dmd_model_id` FOREIGN KEY (`model_id`) REFERENCES `biology_3d_models` (`id`) ON DELETE CASCADE,
  CONSTRAINT `FK_bio_dmd_organ_id` FOREIGN KEY (`organ_id`) REFERENCES `biology_organs` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Instruments, staining, microscope ----------

CREATE TABLE IF NOT EXISTS `biology_instruments` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(160) NOT NULL,
  `slug` VARCHAR(120) NOT NULL,
  `instrument_category` VARCHAR(80) NOT NULL,
  `description` TEXT NULL,
  `purpose` TEXT NULL,
  `components` JSON NULL,
  `model_id` INT NULL,
  `animation_config` JSON NULL,
  `safety_notes` TEXT NULL,
  `display_order` INT NOT NULL DEFAULT 0,
  `status` ENUM('active','inactive') NOT NULL DEFAULT 'active',
  `seed_hash` CHAR(40) NULL COMMENT 'Content hash of the built-in row',
  `updated_by` VARCHAR(64) NULL COMMENT 'Set when an owner edits the row; the seed then leaves it alone',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `UQ_bio_ins` (`slug`),
  INDEX `IDX_bio_ins_model_id` (`model_id`),
  CONSTRAINT `FK_bio_ins_model_id` FOREIGN KEY (`model_id`) REFERENCES `biology_3d_models` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `biology_staining_methods` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(120) NOT NULL,
  `slug` VARCHAR(120) NOT NULL,
  `description` TEXT NULL,
  `scientific_principle` TEXT NULL,
  `staining_category` VARCHAR(60) NULL,
  `colour_configuration` JSON NULL,
  `educational_notes` TEXT NULL,
  `display_order` INT NOT NULL DEFAULT 0,
  `status` ENUM('active','inactive') NOT NULL DEFAULT 'active',
  `seed_hash` CHAR(40) NULL COMMENT 'Content hash of the built-in row',
  `updated_by` VARCHAR(64) NULL COMMENT 'Set when an owner edits the row; the seed then leaves it alone',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `UQ_bio_stm` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `biology_staining_steps` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `staining_method_id` INT NOT NULL,
  `step_number` INT NOT NULL,
  `title` VARCHAR(160) NOT NULL,
  `description` TEXT NULL,
  `visual_configuration` JSON NULL,
  `expected_observation` TEXT NULL,
  UNIQUE KEY `UQ_bio_sts` (`staining_method_id`, `step_number`),
  CONSTRAINT `FK_bio_sts_staining_method_id` FOREIGN KEY (`staining_method_id`) REFERENCES `biology_staining_methods` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `biology_microscopes` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(160) NOT NULL,
  `slug` VARCHAR(120) NOT NULL,
  `microscope_type` VARCHAR(60) NOT NULL,
  `model_id` INT NULL,
  `eyepiece_magnification` INT NOT NULL DEFAULT 10,
  `objective_configuration` JSON NOT NULL,
  `lighting_configuration` JSON NULL,
  `focus_configuration` JSON NULL,
  `settings` JSON NULL,
  `status` ENUM('active','inactive') NOT NULL DEFAULT 'active',
  `seed_hash` CHAR(40) NULL COMMENT 'Content hash of the built-in row',
  `updated_by` VARCHAR(64) NULL COMMENT 'Set when an owner edits the row; the seed then leaves it alone',
  UNIQUE KEY `UQ_bio_mic` (`slug`),
  INDEX `IDX_bio_mic_model_id` (`model_id`),
  CONSTRAINT `FK_bio_mic_model_id` FOREIGN KEY (`model_id`) REFERENCES `biology_3d_models` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `biology_specimens` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(200) NOT NULL,
  `slug` VARCHAR(160) NOT NULL,
  `specimen_type` VARCHAR(60) NOT NULL,
  `category_id` INT NULL,
  `organism_id` INT NULL,
  `blood_cell_type` VARCHAR(80) NULL,
  `model_id` INT NULL,
  `thumbnail_url` VARCHAR(500) NULL,
  `description` TEXT NULL,
  `magnification_config` JSON NULL,
  `staining_method_id` INT NULL,
  `specimen_config` JSON NOT NULL COMMENT 'What the microscope field shows (synthetic)',
  `display_order` INT NOT NULL DEFAULT 0,
  `status` ENUM('active','inactive') NOT NULL DEFAULT 'active',
  `seed_hash` CHAR(40) NULL COMMENT 'Content hash of the built-in row',
  `updated_by` VARCHAR(64) NULL COMMENT 'Set when an owner edits the row; the seed then leaves it alone',
  UNIQUE KEY `UQ_bio_spc` (`slug`),
  INDEX `IDX_bio_spc_category_id` (`category_id`),
  INDEX `IDX_bio_spc_organism_id` (`organism_id`),
  INDEX `IDX_bio_spc_model_id` (`model_id`),
  INDEX `IDX_bio_spc_staining_method_id` (`staining_method_id`),
  CONSTRAINT `FK_bio_spc_category_id` FOREIGN KEY (`category_id`) REFERENCES `biology_categories` (`id`) ON DELETE SET NULL,
  CONSTRAINT `FK_bio_spc_organism_id` FOREIGN KEY (`organism_id`) REFERENCES `biology_organisms` (`id`) ON DELETE SET NULL,
  CONSTRAINT `FK_bio_spc_model_id` FOREIGN KEY (`model_id`) REFERENCES `biology_3d_models` (`id`) ON DELETE SET NULL,
  CONSTRAINT `FK_bio_spc_staining_method_id` FOREIGN KEY (`staining_method_id`) REFERENCES `biology_staining_methods` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `biology_specimen_observations` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `specimen_id` INT NOT NULL,
  `magnification` INT NOT NULL,
  `observation_description` TEXT NOT NULL,
  `visual_configuration` JSON NULL,
  `display_order` INT NOT NULL DEFAULT 0,
  UNIQUE KEY `UQ_bio_spo` (`specimen_id`, `magnification`),
  CONSTRAINT `FK_bio_spo_specimen_id` FOREIGN KEY (`specimen_id`) REFERENCES `biology_specimens` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Experiments ----------

CREATE TABLE IF NOT EXISTS `biology_experiments` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `category_id` INT NOT NULL,
  `topic_id` INT NULL,
  `level_id` INT NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `slug` VARCHAR(160) NOT NULL,
  `experiment_code` VARCHAR(30) NOT NULL,
  `short_description` VARCHAR(500) NULL,
  `detailed_description` TEXT NULL,
  `theory` MEDIUMTEXT NULL,
  `learning_objectives` JSON NULL,
  `safety_notes` TEXT NULL,
  `estimated_duration` INT NOT NULL DEFAULT 20,
  `difficulty` INT NOT NULL DEFAULT 1,
  `simulation_type` VARCHAR(60) NOT NULL,
  `thumbnail_url` VARCHAR(500) NULL,
  `display_order` INT NOT NULL DEFAULT 0,
  `status` ENUM('active','inactive') NOT NULL DEFAULT 'active',
  `seed_hash` CHAR(40) NULL COMMENT 'Content hash of the built-in row',
  `updated_by` VARCHAR(64) NULL COMMENT 'Set when an owner edits the row; the seed then leaves it alone',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `UQ_bio_exp` (`slug`),
  UNIQUE KEY `UQ_bio_exp1` (`experiment_code`),
  INDEX `IDX_bio_exp_category_id` (`category_id`),
  INDEX `IDX_bio_exp_topic_id` (`topic_id`),
  INDEX `IDX_bio_exp_level_id` (`level_id`),
  CONSTRAINT `FK_bio_exp_category_id` FOREIGN KEY (`category_id`) REFERENCES `biology_categories` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `FK_bio_exp_topic_id` FOREIGN KEY (`topic_id`) REFERENCES `biology_topics` (`id`) ON DELETE SET NULL,
  CONSTRAINT `FK_bio_exp_level_id` FOREIGN KEY (`level_id`) REFERENCES `biology_learning_levels` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `biology_experiment_steps` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `experiment_id` INT NOT NULL,
  `step_number` INT NOT NULL,
  `title` VARCHAR(200) NOT NULL,
  `description` TEXT NULL,
  `instruction` TEXT NOT NULL,
  `expected_observation` TEXT NULL,
  `interaction_type` VARCHAR(40) NOT NULL DEFAULT 'manual',
  `animation_config` JSON NULL,
  `interaction_config` JSON NULL COMMENT '{event}: simulation event that completes the step',
  `display_order` INT NOT NULL DEFAULT 0,
  UNIQUE KEY `UQ_bio_exs` (`experiment_id`, `step_number`),
  CONSTRAINT `FK_bio_exs_experiment_id` FOREIGN KEY (`experiment_id`) REFERENCES `biology_experiments` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `biology_experiment_models` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `experiment_id` INT NOT NULL,
  `model_id` INT NOT NULL,
  `model_role` VARCHAR(60) NOT NULL DEFAULT 'subject',
  `display_order` INT NOT NULL DEFAULT 0,
  UNIQUE KEY `UQ_bio_exm` (`experiment_id`, `model_id`),
  INDEX `IDX_bio_exm_model_id` (`model_id`),
  CONSTRAINT `FK_bio_exm_experiment_id` FOREIGN KEY (`experiment_id`) REFERENCES `biology_experiments` (`id`) ON DELETE CASCADE,
  CONSTRAINT `FK_bio_exm_model_id` FOREIGN KEY (`model_id`) REFERENCES `biology_3d_models` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `biology_experiment_materials` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `experiment_id` INT NOT NULL,
  `material_name` VARCHAR(160) NOT NULL,
  `material_type` VARCHAR(60) NULL,
  `description` TEXT NULL,
  `model_id` INT NULL,
  `display_order` INT NOT NULL DEFAULT 0,
  UNIQUE KEY `UQ_bio_ema` (`experiment_id`, `material_name`),
  INDEX `IDX_bio_ema_model_id` (`model_id`),
  CONSTRAINT `FK_bio_ema_experiment_id` FOREIGN KEY (`experiment_id`) REFERENCES `biology_experiments` (`id`) ON DELETE CASCADE,
  CONSTRAINT `FK_bio_ema_model_id` FOREIGN KEY (`model_id`) REFERENCES `biology_3d_models` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `biology_experiment_organisms` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `experiment_id` INT NOT NULL,
  `organism_id` INT NOT NULL,
  `relationship_type` VARCHAR(40) NOT NULL DEFAULT 'specimen',
  UNIQUE KEY `UQ_bio_exo` (`experiment_id`, `organism_id`),
  INDEX `IDX_bio_exo_organism_id` (`organism_id`),
  CONSTRAINT `FK_bio_exo_experiment_id` FOREIGN KEY (`experiment_id`) REFERENCES `biology_experiments` (`id`) ON DELETE CASCADE,
  CONSTRAINT `FK_bio_exo_organism_id` FOREIGN KEY (`organism_id`) REFERENCES `biology_organisms` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `biology_experiment_instruments` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `experiment_id` INT NOT NULL,
  `instrument_id` INT NOT NULL,
  `purpose` VARCHAR(300) NULL,
  `display_order` INT NOT NULL DEFAULT 0,
  UNIQUE KEY `UQ_bio_exi` (`experiment_id`, `instrument_id`),
  INDEX `IDX_bio_exi_instrument_id` (`instrument_id`),
  CONSTRAINT `FK_bio_exi_experiment_id` FOREIGN KEY (`experiment_id`) REFERENCES `biology_experiments` (`id`) ON DELETE CASCADE,
  CONSTRAINT `FK_bio_exi_instrument_id` FOREIGN KEY (`instrument_id`) REFERENCES `biology_instruments` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Simulation templates ----------

CREATE TABLE IF NOT EXISTS `biology_simulation_templates` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `name` VARCHAR(160) NOT NULL,
  `slug` VARCHAR(80) NOT NULL,
  `simulation_type` VARCHAR(60) NOT NULL,
  `description` TEXT NULL,
  `engine_type` VARCHAR(80) NOT NULL COMMENT 'Module in backend/biology/engines',
  `default_configuration` JSON NULL,
  `status` ENUM('active','inactive') NOT NULL DEFAULT 'active',
  `seed_hash` CHAR(40) NULL COMMENT 'Content hash of the built-in row',
  `updated_by` VARCHAR(64) NULL COMMENT 'Set when an owner edits the row; the seed then leaves it alone',
  UNIQUE KEY `UQ_bio_tpl` (`slug`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `biology_simulation_parameters` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `template_id` INT NOT NULL,
  `parameter_name` VARCHAR(80) NOT NULL,
  `parameter_type` VARCHAR(30) NOT NULL,
  `default_value` VARCHAR(200) NULL,
  `min_value` DOUBLE NULL,
  `max_value` DOUBLE NULL,
  `configuration` JSON NULL,
  UNIQUE KEY `UQ_bio_tpp` (`template_id`, `parameter_name`),
  CONSTRAINT `FK_bio_tpp_template_id` FOREIGN KEY (`template_id`) REFERENCES `biology_simulation_templates` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `biology_experiment_simulations` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `experiment_id` INT NOT NULL,
  `template_id` INT NOT NULL,
  `configuration` JSON NULL,
  `initial_state` JSON NULL,
  UNIQUE KEY `UQ_bio_exx` (`experiment_id`),
  INDEX `IDX_bio_exx_template_id` (`template_id`),
  CONSTRAINT `FK_bio_exx_experiment_id` FOREIGN KEY (`experiment_id`) REFERENCES `biology_experiments` (`id`) ON DELETE CASCADE,
  CONSTRAINT `FK_bio_exx_template_id` FOREIGN KEY (`template_id`) REFERENCES `biology_simulation_templates` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ---------- Student data. student_id is Users.UserId; like the other virtual labs it has no foreign key to Users ----------

CREATE TABLE IF NOT EXISTS `biology_sessions` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `tenant_id` VARCHAR(64) NOT NULL,
  `student_id` INT NOT NULL,
  `experiment_id` INT NOT NULL,
  `session_type` VARCHAR(30) NOT NULL DEFAULT 'experiment',
  `current_state` JSON NULL,
  `started_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `completed_at` DATETIME NULL,
  `status` ENUM('active','completed','abandoned') NOT NULL DEFAULT 'active',
  INDEX `IDX_bio_ses_experiment_id` (`experiment_id`),
  INDEX `IDX_bio_ses_x0` (`student_id`, `status`, `started_at`),
  CONSTRAINT `FK_bio_ses_experiment_id` FOREIGN KEY (`experiment_id`) REFERENCES `biology_experiments` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `biology_student_progress` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `tenant_id` VARCHAR(64) NOT NULL,
  `student_id` INT NOT NULL,
  `experiment_id` INT NOT NULL,
  `current_step` INT NOT NULL DEFAULT 0,
  `progress_percentage` INT NOT NULL DEFAULT 0,
  `started_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `completed_at` DATETIME NULL,
  `status` ENUM('in-progress','completed') NOT NULL DEFAULT 'in-progress',
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  UNIQUE KEY `UQ_bio_prg` (`student_id`, `experiment_id`),
  INDEX `IDX_bio_prg_experiment_id` (`experiment_id`),
  CONSTRAINT `FK_bio_prg_experiment_id` FOREIGN KEY (`experiment_id`) REFERENCES `biology_experiments` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `biology_observations` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `tenant_id` VARCHAR(64) NOT NULL,
  `student_id` INT NOT NULL,
  `session_id` INT NULL,
  `experiment_id` INT NULL,
  `specimen_id` INT NULL,
  `observation_data` JSON NULL,
  `observation_notes` TEXT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  INDEX `IDX_bio_obs_session_id` (`session_id`),
  INDEX `IDX_bio_obs_experiment_id` (`experiment_id`),
  INDEX `IDX_bio_obs_specimen_id` (`specimen_id`),
  INDEX `IDX_bio_obs_x0` (`student_id`, `created_at`),
  CONSTRAINT `FK_bio_obs_session_id` FOREIGN KEY (`session_id`) REFERENCES `biology_sessions` (`id`) ON DELETE SET NULL,
  CONSTRAINT `FK_bio_obs_experiment_id` FOREIGN KEY (`experiment_id`) REFERENCES `biology_experiments` (`id`) ON DELETE SET NULL,
  CONSTRAINT `FK_bio_obs_specimen_id` FOREIGN KEY (`specimen_id`) REFERENCES `biology_specimens` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `biology_procedure_logs` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `session_id` INT NOT NULL,
  `action_type` VARCHAR(60) NOT NULL,
  `instrument_id` INT NULL,
  `target_identifier` VARCHAR(160) NULL,
  `action_data` JSON NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  INDEX `IDX_bio_plg_session_id` (`session_id`),
  INDEX `IDX_bio_plg_instrument_id` (`instrument_id`),
  CONSTRAINT `FK_bio_plg_session_id` FOREIGN KEY (`session_id`) REFERENCES `biology_sessions` (`id`) ON DELETE CASCADE,
  CONSTRAINT `FK_bio_plg_instrument_id` FOREIGN KEY (`instrument_id`) REFERENCES `biology_instruments` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS `biology_favourites` (
  `id` INT NOT NULL AUTO_INCREMENT PRIMARY KEY,
  `tenant_id` VARCHAR(64) NOT NULL,
  `student_id` INT NOT NULL,
  `entity_type` ENUM('organism','organ','disease','experiment','specimen') NOT NULL,
  `entity_id` INT NOT NULL,
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY `UQ_bio_fav` (`student_id`, `entity_type`, `entity_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
