-- =====================================================================
-- AgriSafe FINAL database schema (consolidated, MySQL 8)
-- Source: live database after Flyway migrations V1..V20 (2026-12-18)
-- Contents: structure for all 45 tables + flyway_schema_history
--   (V1-V20 recorded as applied) + reference seed data only:
--   roles, organizations, products, product_varieties, product_units,
--   test_definitions, test_profiles, profile_test_mapping,
--   food_standards, standard_requirements, mock_aadhaar_registry,
--   mock_pf_registry, mock_government_employees.
-- Deliberately excluded: users/user_roles (create the admin with
--   ADMIN_EMAIL/ADMIN_PIN on first boot; add other participants via
--   the admin console or signup) and all transactional/demo data.
-- RECOMMENDED provisioning: create an EMPTY database and let the app
--   apply Flyway V1..V20 itself on first boot (seeds included).
--   Use this file only for manual provisioning or inspection.
-- =====================================================================
-- MySQL dump 10.13  Distrib 8.0.46, for Win64 (x86_64)
--
-- Host: localhost    Database: agrisafe
-- ------------------------------------------------------
-- Server version	8.0.46

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `agent_trips`
--

DROP TABLE IF EXISTS `agent_trips`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `agent_trips` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `agent_uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `nodal_center_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `capacity_kg` decimal(12,3) NOT NULL DEFAULT '1000.000',
  `total_kg` decimal(12,3) NOT NULL DEFAULT '0.000',
  `status` varchar(16) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'OPEN',
  `otp_hash` varchar(128) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `otp_expires_at` datetime(6) DEFAULT NULL,
  `otp_verified_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `otp_verified_at` datetime(6) DEFAULT NULL,
  `delivered_at` datetime(6) DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `created_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_agent_trips_uuid` (`uuid`),
  KEY `idx_agent_trips_agent` (`agent_uuid`,`status`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `audit_logs`
--

DROP TABLE IF EXISTS `audit_logs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `audit_logs` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `actor_uuid` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `actor_role` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `action` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `entity_type` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `entity_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `details` text COLLATE utf8mb4_unicode_ci,
  `timestamp` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `ip_address` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `trace_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `correlation_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `data_classification` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_al_actor` (`actor_uuid`),
  KEY `idx_al_action` (`action`),
  KEY `idx_al_timestamp` (`timestamp`),
  KEY `idx_al_entity` (`entity_type`,`entity_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `blockchain_outbox`
--

DROP TABLE IF EXISTS `blockchain_outbox`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `blockchain_outbox` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `event_type` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `aggregate_type` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `aggregate_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `payload_json` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING',
  `retry_count` int NOT NULL DEFAULT '0',
  `max_retries` int NOT NULL DEFAULT '5',
  `last_error` text COLLATE utf8mb4_unicode_ci,
  `blockchain_tx_hash` varchar(128) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `blockchain_ref` varchar(128) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uuid` (`uuid`),
  KEY `idx_bo_status` (`status`),
  KEY `idx_bo_type` (`event_type`),
  KEY `idx_bo_aggregate` (`aggregate_type`,`aggregate_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `bundle_items`
--

DROP TABLE IF EXISTS `bundle_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `bundle_items` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `bundle_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `item_number` int NOT NULL,
  `item_qr_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `created_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  KEY `idx_bundle_items_bundle` (`bundle_id`),
  KEY `idx_bundle_items_qr` (`item_qr_id`)
) ENGINE=InnoDB AUTO_INCREMENT=21 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `bundle_load_items`
--

DROP TABLE IF EXISTS `bundle_load_items`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `bundle_load_items` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `load_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `bundle_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `created_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_bundle_load_items_uuid` (`uuid`),
  KEY `idx_bundle_load_items_load` (`load_id`),
  KEY `idx_bundle_load_items_bundle` (`bundle_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `bundle_loads`
--

DROP TABLE IF EXISTS `bundle_loads`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `bundle_loads` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `load_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `qr_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `leg` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_by_uuid` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `carrier_uuid` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `receiver_uuid` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `receiver_role` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `total_bundles` int NOT NULL DEFAULT '0',
  `capacity_kg` decimal(12,3) DEFAULT NULL,
  `notes` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `created_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_bundle_loads_uuid` (`uuid`),
  UNIQUE KEY `uk_bundle_loads_load_id` (`load_id`),
  KEY `idx_bundle_loads_qr` (`qr_id`),
  KEY `idx_bundle_loads_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `bundle_units`
--

DROP TABLE IF EXISTS `bundle_units`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `bundle_units` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `bundle_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `product_unit_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uuid` (`uuid`),
  KEY `idx_bu_bundle` (`bundle_id`),
  KEY `idx_bu_unit` (`product_unit_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `bundles`
--

DROP TABLE IF EXISTS `bundles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `bundles` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `bundle_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `manufacturer_lot_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `bundle_type` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `quantity` decimal(15,3) DEFAULT NULL,
  `unit` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'BUNDLED',
  `current_custodian_uuid` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `current_custodian_role` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `qr_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `blockchain_ref` varchar(128) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `data_hash` varchar(128) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `recalled` tinyint(1) NOT NULL DEFAULT '0',
  `quarantined` tinyint(1) NOT NULL DEFAULT '0',
  `retailer_received` tinyint(1) NOT NULL DEFAULT '0',
  `retailer_received_at` datetime(6) DEFAULT NULL,
  `retailer_uuid` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `distributor_verified` tinyint(1) NOT NULL DEFAULT '0',
  `notes` varchar(2000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `created_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `item_qr_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `next_destination_uuid` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `next_destination_role` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uuid` (`uuid`),
  UNIQUE KEY `bundle_id` (`bundle_id`),
  KEY `idx_bnd_bundle_id` (`bundle_id`),
  KEY `idx_bnd_mlot` (`manufacturer_lot_id`),
  KEY `idx_bnd_status` (`status`),
  KEY `idx_bnd_custodian` (`current_custodian_uuid`),
  KEY `idx_bnd_retailer` (`retailer_uuid`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `complaints`
--

DROP TABLE IF EXISTS `complaints`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `complaints` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `complaint_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `complainant_uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `complainant_role` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `category` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` varchar(2000) COLLATE utf8mb4_unicode_ci NOT NULL,
  `evidence_json` text COLLATE utf8mb4_unicode_ci,
  `related_lot_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `related_organization_id` bigint DEFAULT NULL,
  `status` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING',
  `assigned_officer_uuid` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `resolved_at` datetime(6) DEFAULT NULL,
  `resolution` varchar(2000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `created_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uuid` (`uuid`),
  UNIQUE KEY `complaint_id` (`complaint_id`),
  KEY `idx_cmp_complainant` (`complainant_uuid`),
  KEY `idx_cmp_status` (`status`),
  KEY `idx_cmp_lot` (`related_lot_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `custody_transfers`
--

DROP TABLE IF EXISTS `custody_transfers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `custody_transfers` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `transfer_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `object_type` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `object_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `from_custodian_uuid` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `to_custodian_uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `from_role` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `to_role` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `transfer_type` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `latitude` decimal(10,7) DEFAULT NULL,
  `longitude` decimal(10,7) DEFAULT NULL,
  `gps_accuracy` double DEFAULT NULL,
  `qr_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'COMPLETED',
  `transferred_at` datetime(6) NOT NULL,
  `blockchain_ref` varchar(128) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `created_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uuid` (`uuid`),
  UNIQUE KEY `transfer_id` (`transfer_id`),
  KEY `idx_ct_object` (`object_type`,`object_id`),
  KEY `idx_ct_to` (`to_custodian_uuid`),
  KEY `idx_ct_transfer_id` (`transfer_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `email_otps`
--

DROP TABLE IF EXISTS `email_otps`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `email_otps` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `email` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `otp_code` varchar(10) COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` timestamp(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `expires_at` timestamp(6) NOT NULL,
  `verified` tinyint(1) NOT NULL DEFAULT '0',
  `attempt_count` int NOT NULL DEFAULT '0',
  `purpose` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_email_otp_email` (`email`),
  KEY `idx_email_otp_purpose` (`purpose`)
) ENGINE=InnoDB AUTO_INCREMENT=9 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `flags`
--

DROP TABLE IF EXISTS `flags`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `flags` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `flag_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `flag_type` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `severity` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'MEDIUM',
  `entity_type` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `entity_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `actor_uuid` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `description` varchar(2000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `evidence_json` text COLLATE utf8mb4_unicode_ci,
  `status` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'OPEN',
  `assigned_investigator_uuid` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `resolution` varchar(2000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `resolved_at` datetime(6) DEFAULT NULL,
  `resolved_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `blockchain_ref` varchar(128) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `created_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uuid` (`uuid`),
  UNIQUE KEY `flag_id` (`flag_id`),
  KEY `idx_flg_flag_id` (`flag_id`),
  KEY `idx_flg_type` (`flag_type`),
  KEY `idx_flg_severity` (`severity`),
  KEY `idx_flg_status` (`status`),
  KEY `idx_flg_entity` (`entity_type`,`entity_id`),
  KEY `idx_flg_investigator` (`assigned_investigator_uuid`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `flyway_schema_history`
--

DROP TABLE IF EXISTS `flyway_schema_history`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `flyway_schema_history` (
  `installed_rank` int NOT NULL,
  `version` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `description` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `type` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `script` varchar(1000) COLLATE utf8mb4_unicode_ci NOT NULL,
  `checksum` int DEFAULT NULL,
  `installed_by` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `installed_on` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `execution_time` int NOT NULL,
  `success` tinyint(1) NOT NULL,
  PRIMARY KEY (`installed_rank`),
  KEY `flyway_schema_history_s_idx` (`success`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `food_standards`
--

DROP TABLE IF EXISTS `food_standards`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `food_standards` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `standard_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `regulation_name` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `chapter` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `section_reference` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `source_url` varchar(1000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `source_document` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `standard_version` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `effective_from` date NOT NULL,
  `effective_to` date DEFAULT NULL,
  `amendment_reference` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `retrieved_at` date DEFAULT NULL,
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `created_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uuid` (`uuid`),
  KEY `idx_fs_standard` (`standard_name`),
  KEY `idx_fs_version` (`standard_version`),
  KEY `idx_fs_effective` (`effective_from`)
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `idempotency_keys`
--

DROP TABLE IF EXISTS `idempotency_keys`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `idempotency_keys` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `idempotency_key` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `request_method` varchar(10) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `request_path` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `response_status` int DEFAULT NULL,
  `response_body` text COLLATE utf8mb4_unicode_ci,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `expires_at` datetime(6) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `idempotency_key` (`idempotency_key`),
  KEY `idx_ik_key` (`idempotency_key`),
  KEY `idx_ik_expires` (`expires_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `lots`
--

DROP TABLE IF EXISTS `lots`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `lots` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `lot_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `farmer_uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `product_id` bigint NOT NULL,
  `variety_id` bigint DEFAULT NULL,
  `quantity` decimal(15,3) NOT NULL,
  `unit` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'CREATED',
  `origin_latitude` decimal(10,7) DEFAULT NULL,
  `origin_longitude` decimal(10,7) DEFAULT NULL,
  `origin_address` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `estimated_value` decimal(15,2) DEFAULT NULL,
  `pricing_reference` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `current_custodian_uuid` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `current_custodian_role` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `qr_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `accepted_at` datetime(6) DEFAULT NULL,
  `accepted_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `nodal_center_id` bigint DEFAULT NULL,
  `blockchain_ref` varchar(128) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `data_hash` varchar(128) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `recalled` tinyint(1) NOT NULL DEFAULT '0',
  `recalled_at` datetime(6) DEFAULT NULL,
  `recall_reason` varchar(1000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `notes` varchar(2000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `created_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `assigned_center_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `assigned_agent_uuid` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `trip_id` bigint DEFAULT NULL,
  `rejected_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `rejected_at` datetime(6) DEFAULT NULL,
  `rejected_reason` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `destination_manufacturer_uuid` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `destination_city` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uuid` (`uuid`),
  UNIQUE KEY `lot_id` (`lot_id`),
  KEY `idx_lot_lot_id` (`lot_id`),
  KEY `idx_lot_farmer` (`farmer_uuid`),
  KEY `idx_lot_status` (`status`),
  KEY `idx_lot_custodian` (`current_custodian_uuid`),
  KEY `idx_lot_product` (`product_id`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `manufacturer_lot_inputs`
--

DROP TABLE IF EXISTS `manufacturer_lot_inputs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `manufacturer_lot_inputs` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `manufacturer_lot_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `input_lot_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `input_type` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `quantity` decimal(15,3) DEFAULT NULL,
  `unit` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `created_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uuid` (`uuid`),
  KEY `idx_mli_mlot` (`manufacturer_lot_id`),
  KEY `idx_mli_input` (`input_lot_id`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `manufacturer_lots`
--

DROP TABLE IF EXISTS `manufacturer_lots`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `manufacturer_lots` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `manufacturer_lot_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `product_id` bigint NOT NULL,
  `manufacturer_org_id` bigint DEFAULT NULL,
  `manufacturer_employee_uuid` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `production_quantity` decimal(15,3) DEFAULT NULL,
  `unit` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `processing_date` datetime(6) DEFAULT NULL,
  `facility_name` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PROCESSED',
  `testing_status` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT 'NOT_TESTED',
  `qr_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `blockchain_ref` varchar(128) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `data_hash` varchar(128) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `recalled` tinyint(1) NOT NULL DEFAULT '0',
  `recalled_at` datetime(6) DEFAULT NULL,
  `recall_reason` varchar(1000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `created_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uuid` (`uuid`),
  UNIQUE KEY `manufacturer_lot_id` (`manufacturer_lot_id`),
  KEY `idx_ml_mlot_id` (`manufacturer_lot_id`),
  KEY `idx_ml_product` (`product_id`),
  KEY `idx_ml_status` (`status`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `mock_aadhaar_registry`
--

DROP TABLE IF EXISTS `mock_aadhaar_registry`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `mock_aadhaar_registry` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `aadhaar_reference` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `masked_aadhaar` varchar(16) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `registered_mobile` varchar(16) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `person_name` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `date_of_birth` date DEFAULT NULL,
  `address` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT 'ACTIVE',
  `verification_status` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT 'VERIFIED',
  `created_at` datetime(6) DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  UNIQUE KEY `aadhaar_reference` (`aadhaar_reference`)
) ENGINE=InnoDB AUTO_INCREMENT=21 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `mock_government_employees`
--

DROP TABLE IF EXISTS `mock_government_employees`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `mock_government_employees` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `employee_reference` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `pf_reference` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `identity_reference` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `department` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `designation` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `jurisdiction` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime(6) DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  UNIQUE KEY `employee_reference` (`employee_reference`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `mock_pf_registry`
--

DROP TABLE IF EXISTS `mock_pf_registry`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `mock_pf_registry` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `pf_reference` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `identity_reference` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `employee_name` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `organization_reference` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `designation` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `employment_status` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT 'ACTIVE',
  `registered_mobile` varchar(16) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime(6) DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  UNIQUE KEY `pf_reference` (`pf_reference`)
) ENGINE=InnoDB AUTO_INCREMENT=12 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `notifications`
--

DROP TABLE IF EXISTS `notifications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `notifications` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `recipient_uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `notification_type` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `title` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `body` text COLLATE utf8mb4_unicode_ci,
  `reference_type` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `reference_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING',
  `sent_at` datetime(6) DEFAULT NULL,
  `read_at` datetime(6) DEFAULT NULL,
  `provider` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT 'MOCK',
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uuid` (`uuid`),
  KEY `idx_notif_recipient` (`recipient_uuid`),
  KEY `idx_notif_status` (`status`),
  KEY `idx_notif_type` (`notification_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `organization_documents`
--

DROP TABLE IF EXISTS `organization_documents`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `organization_documents` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `organization_id` bigint NOT NULL,
  `document_type` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `document_reference` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `document_url` varchar(1000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `verified` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uuid` (`uuid`),
  KEY `organization_id` (`organization_id`),
  CONSTRAINT `organization_documents_ibfk_1` FOREIGN KEY (`organization_id`) REFERENCES `organizations` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `organizations`
--

DROP TABLE IF EXISTS `organizations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `organizations` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `organization_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `legal_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `trade_name` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `gst_number` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `pan_number` varchar(16) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING',
  `registration_reference` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `org_type` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `address_line1` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `address_line2` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `city` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `state` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `pincode` varchar(10) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `country` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT 'India',
  `contact_phone` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `contact_email` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `approved_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `approved_at` datetime(6) DEFAULT NULL,
  `rejection_reason` varchar(1000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `created_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uuid` (`uuid`),
  UNIQUE KEY `organization_id` (`organization_id`),
  UNIQUE KEY `gst_number` (`gst_number`),
  UNIQUE KEY `pan_number` (`pan_number`),
  UNIQUE KEY `registration_reference` (`registration_reference`),
  KEY `idx_org_org_id` (`organization_id`),
  KEY `idx_org_status` (`status`),
  KEY `idx_org_type` (`org_type`)
) ENGINE=InnoDB AUTO_INCREMENT=9004 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `packages`
--

DROP TABLE IF EXISTS `packages`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `packages` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `package_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `lot_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `quantity` decimal(15,3) NOT NULL,
  `unit` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `package_type` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'AT_NODAL_CENTER',
  `current_custodian_uuid` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `current_custodian_role` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `qr_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `parent_package_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `testing_status` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT 'NOT_TESTED',
  `blockchain_ref` varchar(128) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `data_hash` varchar(128) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `recalled` tinyint(1) NOT NULL DEFAULT '0',
  `quarantined` tinyint(1) NOT NULL DEFAULT '0',
  `notes` varchar(2000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `created_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `nodal_center_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `relay_destination_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `destination_manufacturer_uuid` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `destination_city` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `assigned_supplier_uuid` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uuid` (`uuid`),
  UNIQUE KEY `package_id` (`package_id`),
  KEY `idx_pkg_package_id` (`package_id`),
  KEY `idx_pkg_lot` (`lot_id`),
  KEY `idx_pkg_status` (`status`),
  KEY `idx_pkg_custodian` (`current_custodian_uuid`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `payments`
--

DROP TABLE IF EXISTS `payments`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `payments` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `payment_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `lot_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `payer_uuid` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `payee_uuid` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `amount` decimal(15,2) NOT NULL,
  `currency` varchar(3) COLLATE utf8mb4_unicode_ci DEFAULT 'INR',
  `payment_type` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING',
  `idempotency_key` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `provider_reference` varchar(128) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `provider` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT 'MOCK',
  `completed_at` datetime(6) DEFAULT NULL,
  `failure_reason` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `created_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uuid` (`uuid`),
  UNIQUE KEY `payment_id` (`payment_id`),
  UNIQUE KEY `idempotency_key` (`idempotency_key`),
  KEY `idx_pay_lot` (`lot_id`),
  KEY `idx_pay_idem` (`idempotency_key`),
  KEY `idx_pay_status` (`status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `pricing_records`
--

DROP TABLE IF EXISTS `pricing_records`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `pricing_records` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `product_id` bigint NOT NULL,
  `variety_id` bigint DEFAULT NULL,
  `price` decimal(15,2) NOT NULL,
  `unit` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `currency` varchar(3) COLLATE utf8mb4_unicode_ci DEFAULT 'INR',
  `source` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'MOCK',
  `source_reference` varchar(128) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `recorded_at` datetime(6) NOT NULL,
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uuid` (`uuid`),
  KEY `idx_pricing_product` (`product_id`),
  KEY `idx_pricing_time` (`recorded_at`),
  CONSTRAINT `pricing_records_ibfk_1` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `product_units`
--

DROP TABLE IF EXISTS `product_units`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `product_units` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `unit_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `bundle_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `manufacturer_lot_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `product_id` bigint NOT NULL,
  `qr_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `public_qr_token` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `consumer_verified` tinyint(1) NOT NULL DEFAULT '0',
  `recalled` tinyint(1) NOT NULL DEFAULT '0',
  `blocked` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `created_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uuid` (`uuid`),
  UNIQUE KEY `unit_id` (`unit_id`),
  UNIQUE KEY `public_qr_token` (`public_qr_token`),
  KEY `idx_pu_unit_id` (`unit_id`),
  KEY `idx_pu_bundle` (`bundle_id`),
  KEY `idx_pu_token` (`public_qr_token`),
  KEY `idx_pu_verified` (`consumer_verified`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `product_varieties`
--

DROP TABLE IF EXISTS `product_varieties`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `product_varieties` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `product_id` bigint NOT NULL,
  `variety_code` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `variety_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` varchar(1000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `created_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uuid` (`uuid`),
  KEY `idx_variety_product` (`product_id`),
  CONSTRAINT `product_varieties_ibfk_1` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=69 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `products`
--

DROP TABLE IF EXISTS `products`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `products` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `product_code` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `product_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `category` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `sub_category` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `default_unit` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `requires_packaging` tinyint(1) NOT NULL DEFAULT '1',
  `requires_manufacturing` tinyint(1) NOT NULL DEFAULT '0',
  `fssai_applicable` tinyint(1) NOT NULL DEFAULT '1',
  `regulatory_standard_type` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT 'FSSAI',
  `description` varchar(2000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `icon_url` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `created_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uuid` (`uuid`),
  UNIQUE KEY `product_code` (`product_code`),
  KEY `idx_product_code` (`product_code`),
  KEY `idx_product_category` (`category`)
) ENGINE=InnoDB AUTO_INCREMENT=25 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `profile_test_mapping`
--

DROP TABLE IF EXISTS `profile_test_mapping`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `profile_test_mapping` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `profile_id` bigint NOT NULL,
  `test_definition_id` bigint NOT NULL,
  `mandatory` tinyint(1) NOT NULL DEFAULT '1',
  `sort_order` int DEFAULT '0',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_profile_test` (`profile_id`,`test_definition_id`),
  KEY `test_definition_id` (`test_definition_id`),
  CONSTRAINT `profile_test_mapping_ibfk_1` FOREIGN KEY (`profile_id`) REFERENCES `test_profiles` (`id`),
  CONSTRAINT `profile_test_mapping_ibfk_2` FOREIGN KEY (`test_definition_id`) REFERENCES `test_definitions` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=37 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `qr_credentials`
--

DROP TABLE IF EXISTS `qr_credentials`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `qr_credentials` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `qr_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `object_type` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `object_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `stage` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `dynamic_secret` varchar(512) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `secret_rotated_at` datetime(6) DEFAULT NULL,
  `status` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ACTIVE',
  `issued_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `expires_at` datetime(6) DEFAULT NULL,
  `consumed_at` datetime(6) DEFAULT NULL,
  `consumed_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `consumed_latitude` decimal(10,7) DEFAULT NULL,
  `consumed_longitude` decimal(10,7) DEFAULT NULL,
  `previous_qr_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `next_qr_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `blockchain_ref` varchar(128) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `created_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `sibling_group_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `locked_rotating_code_hash` varchar(128) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `scan_life` int DEFAULT NULL,
  `scan_count` int NOT NULL DEFAULT '0',
  `allowed_scanner_roles` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `free_scanner_roles` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uuid` (`uuid`),
  UNIQUE KEY `qr_id` (`qr_id`),
  KEY `idx_qr_qr_id` (`qr_id`),
  KEY `idx_qr_status` (`status`),
  KEY `idx_qr_object` (`object_type`,`object_id`),
  KEY `idx_qr_consumed` (`consumed_by`),
  KEY `idx_qr_sibling_group` (`sibling_group_id`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `qr_scan_history`
--

DROP TABLE IF EXISTS `qr_scan_history`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `qr_scan_history` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `qr_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `rotating_code_hash` varchar(128) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `scan_timestamp` timestamp(6) NOT NULL,
  `scanned_by_uuid` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `scanned_by_role` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `latitude` decimal(10,7) DEFAULT NULL,
  `longitude` decimal(10,7) DEFAULT NULL,
  `stage` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `object_type` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `object_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `result` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `created_at` timestamp(6) NOT NULL,
  `updated_at` timestamp(6) NOT NULL,
  `created_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `version` bigint DEFAULT NULL,
  `active` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uuid` (`uuid`),
  KEY `idx_qr_scan_qr` (`qr_id`),
  KEY `idx_qr_scan_time` (`scan_timestamp`),
  KEY `idx_qr_scan_actor` (`scanned_by_uuid`),
  CONSTRAINT `fk_qr_scan_history_qr` FOREIGN KEY (`qr_id`) REFERENCES `qr_credentials` (`qr_id`)
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `refresh_tokens`
--

DROP TABLE IF EXISTS `refresh_tokens`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `refresh_tokens` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `token` varchar(512) COLLATE utf8mb4_unicode_ci NOT NULL,
  `user_uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `expires_at` datetime(6) NOT NULL,
  `revoked` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  PRIMARY KEY (`id`),
  KEY `idx_rt_token` (`token`(255)),
  KEY `idx_rt_user` (`user_uuid`)
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `roles`
--

DROP TABLE IF EXISTS `roles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `roles` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `name` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=12 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `standard_requirements`
--

DROP TABLE IF EXISTS `standard_requirements`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `standard_requirements` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `standard_id` bigint NOT NULL,
  `product_id` bigint NOT NULL,
  `test_code` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `test_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `parameter` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `unit` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `minimum_value` decimal(15,6) DEFAULT NULL,
  `maximum_value` decimal(15,6) DEFAULT NULL,
  `allowed_values` varchar(1000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `mandatory` tinyint(1) NOT NULL DEFAULT '1',
  `test_method_reference` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `notes` varchar(2000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `created_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uuid` (`uuid`),
  KEY `idx_sr_standard` (`standard_id`),
  KEY `idx_sr_product` (`product_id`),
  KEY `idx_sr_test` (`test_code`),
  CONSTRAINT `standard_requirements_ibfk_1` FOREIGN KEY (`standard_id`) REFERENCES `food_standards` (`id`),
  CONSTRAINT `standard_requirements_ibfk_2` FOREIGN KEY (`product_id`) REFERENCES `products` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=36 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `supplier_transfer_otps`
--

DROP TABLE IF EXISTS `supplier_transfer_otps`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `supplier_transfer_otps` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `carrier_uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `receiver_uuid` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `object_type` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `object_ids` varchar(2000) COLLATE utf8mb4_unicode_ci NOT NULL,
  `otp_hash` varchar(128) COLLATE utf8mb4_unicode_ci NOT NULL,
  `expires_at` datetime(6) NOT NULL,
  `verified_at` datetime(6) DEFAULT NULL,
  `consumed_at` datetime(6) DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `created_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_transfer_otps_uuid` (`uuid`),
  KEY `idx_transfer_otps_pair` (`receiver_uuid`,`carrier_uuid`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `system_settings`
--

DROP TABLE IF EXISTS `system_settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `system_settings` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `setting_key` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `setting_value` varchar(500) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `created_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_system_settings_uuid` (`uuid`),
  UNIQUE KEY `uk_system_settings_key` (`setting_key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `test_definitions`
--

DROP TABLE IF EXISTS `test_definitions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `test_definitions` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `test_code` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `test_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `test_category` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `unit` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `description` varchar(2000) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `created_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uuid` (`uuid`),
  KEY `idx_td_code` (`test_code`)
) ENGINE=InnoDB AUTO_INCREMENT=22 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `test_profiles`
--

DROP TABLE IF EXISTS `test_profiles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `test_profiles` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `profile_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `product_id` bigint DEFAULT NULL,
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `created_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uuid` (`uuid`),
  KEY `idx_tp_product` (`product_id`)
) ENGINE=InnoDB AUTO_INCREMENT=14 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `test_records`
--

DROP TABLE IF EXISTS `test_records`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `test_records` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `test_record_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `object_type` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `object_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `test_profile_id` bigint NOT NULL,
  `test_definition_id` bigint DEFAULT NULL,
  `tester_uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `measurement_source` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT 'SIMULATED',
  `device_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `measured_value` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `unit` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `result` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `standard_version_id` bigint DEFAULT NULL,
  `standard_name` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `min_threshold` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `max_threshold` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `mandatory` tinyint(1) NOT NULL DEFAULT '0',
  `tested_at` datetime(6) NOT NULL,
  `finalized` tinyint(1) NOT NULL DEFAULT '1',
  `notes` text COLLATE utf8mb4_unicode_ci,
  `anomaly_flag` tinyint(1) NOT NULL DEFAULT '0',
  `qr_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `blockchain_ref` varchar(128) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `created_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uuid` (`uuid`),
  UNIQUE KEY `test_record_id` (`test_record_id`),
  KEY `idx_tr_object` (`object_type`,`object_id`),
  KEY `idx_tr_tester` (`tester_uuid`),
  KEY `idx_tr_result` (`result`),
  KEY `idx_tr_record_id` (`test_record_id`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `test_requests`
--

DROP TABLE IF EXISTS `test_requests`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `test_requests` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `package_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `nodal_center_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING',
  `requested_at` datetime(6) NOT NULL,
  `completed_at` datetime(6) DEFAULT NULL,
  `requested_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `completed_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `created_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_test_requests_uuid` (`uuid`),
  KEY `idx_test_requests_package` (`package_id`),
  KEY `idx_test_requests_status` (`status`),
  KEY `idx_test_requests_center` (`nodal_center_id`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `trace_events`
--

DROP TABLE IF EXISTS `trace_events`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `trace_events` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `event_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `object_type` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `object_id` varchar(64) COLLATE utf8mb4_unicode_ci NOT NULL,
  `actor_uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `actor_role` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `action` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `previous_state` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `new_state` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `event_timestamp` datetime(6) NOT NULL,
  `latitude` decimal(10,7) DEFAULT NULL,
  `longitude` decimal(10,7) DEFAULT NULL,
  `gps_accuracy` double DEFAULT NULL,
  `qr_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `device_info` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `test_reference` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `blockchain_ref` varchar(128) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `metadata_json` text COLLATE utf8mb4_unicode_ci,
  `event_hash` varchar(128) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `trace_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `created_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `location_name` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uuid` (`uuid`),
  UNIQUE KEY `event_id` (`event_id`),
  KEY `idx_te_object` (`object_type`,`object_id`),
  KEY `idx_te_actor` (`actor_uuid`),
  KEY `idx_te_timestamp` (`event_timestamp`),
  KEY `idx_te_action` (`action`),
  KEY `idx_te_event_id` (`event_id`)
) ENGINE=InnoDB AUTO_INCREMENT=18 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `user_roles`
--

DROP TABLE IF EXISTS `user_roles`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `user_roles` (
  `user_id` bigint NOT NULL,
  `role_id` bigint NOT NULL,
  PRIMARY KEY (`user_id`,`role_id`),
  KEY `role_id` (`role_id`),
  CONSTRAINT `user_roles_ibfk_1` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE,
  CONSTRAINT `user_roles_ibfk_2` FOREIGN KEY (`role_id`) REFERENCES `roles` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `uuid` varchar(36) COLLATE utf8mb4_unicode_ci NOT NULL,
  `aadhaar_reference` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `masked_aadhaar` varchar(16) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `pf_reference` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `employee_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `gst_number` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `pan_number` varchar(16) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `mobile_number` varchar(16) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `name` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `email` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `pin_hash` varchar(512) COLLATE utf8mb4_unicode_ci NOT NULL,
  `pin_attempts` int NOT NULL DEFAULT '0',
  `pin_locked_until` datetime(6) DEFAULT NULL,
  `otp_hash` varchar(512) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `otp_expires_at` datetime(6) DEFAULT NULL,
  `otp_sent_count` int NOT NULL DEFAULT '0',
  `otp_sent_window_start` datetime(6) DEFAULT NULL,
  `identity_reference` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `user_type` varchar(32) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email_verified` tinyint(1) NOT NULL DEFAULT '0',
  `mobile_verified` tinyint(1) NOT NULL DEFAULT '0',
  `registration_complete` tinyint(1) NOT NULL DEFAULT '0',
  `last_login_at` datetime(6) DEFAULT NULL,
  `last_login_ip` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `organization_id` bigint DEFAULT NULL,
  `functional_type` varchar(32) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
  `updated_at` datetime(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
  `created_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `updated_by` varchar(36) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `version` bigint NOT NULL DEFAULT '0',
  `active` tinyint(1) NOT NULL DEFAULT '1',
  `wallet_address` varchar(42) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `age` int DEFAULT NULL,
  `vehicle_capacity_kg` decimal(12,3) DEFAULT NULL,
  `base_center_id` varchar(64) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `territory` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uuid` (`uuid`),
  UNIQUE KEY `aadhaar_reference` (`aadhaar_reference`),
  UNIQUE KEY `pf_reference` (`pf_reference`),
  KEY `idx_users_uuid` (`uuid`),
  KEY `idx_users_mobile` (`mobile_number`),
  KEY `idx_users_type` (`user_type`),
  KEY `idx_users_org` (`organization_id`)
) ENGINE=InnoDB AUTO_INCREMENT=44 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping events for database 'agrisafe'
--

--
-- Dumping routines for database 'agrisafe'
--
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed
-- MySQL dump 10.13  Distrib 8.0.46, for Win64 (x86_64)
--
-- Host: localhost    Database: agrisafe
-- ------------------------------------------------------
-- Server version	8.0.46

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Dumping data for table `flyway_schema_history`
--

LOCK TABLES `flyway_schema_history` WRITE;
/*!40000 ALTER TABLE `flyway_schema_history` DISABLE KEYS */;
INSERT INTO `flyway_schema_history` (`installed_rank`, `version`, `description`, `type`, `script`, `checksum`, `installed_by`, `installed_on`, `execution_time`, `success`) VALUES (1,'1','initial schema','SQL','V1__initial_schema.sql',-1732250802,'agro_trace_user','2026-08-16 15:02:50',1082,1),(2,'2','seed roles and mock data','SQL','V2__seed_roles_and_mock_data.sql',-5516297,'agro_trace_user','2026-08-16 15:02:50',8,1),(3,'3','seed products and profiles','SQL','V3__seed_products_and_profiles.sql',-2077401079,'agro_trace_user','2026-08-16 15:02:50',58,1),(4,'4','seed fssai standards','SQL','V4__seed_fssai_standards.sql',997776982,'agro_trace_user','2026-08-16 15:02:50',20,1),(5,'5','qr scan history','SQL','V5__qr_scan_history.sql',-1732030406,'agro_trace_user','2026-08-16 20:39:55',44,1),(6,'6','email otp table','SQL','V6__email_otp_table.sql',-2003439848,'agro_trace_user','2026-08-28 10:57:55',10,1),(7,'7','add wallet address to users','SQL','V7__add_wallet_address_to_users.sql',-908460799,'root','2026-08-28 12:56:10',0,1),(8,'8','add sibling group to qr','SQL','V8__add_sibling_group_to_qr.sql',208302189,'agro_trace_user','2026-08-29 08:23:00',102,1),(9,'9','indian crop catalogue','SQL','V9__indian_crop_catalogue.sql',-707840037,'agro_trace_user','2026-12-11 16:09:38',65,1),(10,'10','trace event location name','SQL','V10__trace_event_location_name.sql',-505474070,'agro_trace_user','2026-12-15 15:02:35',51,1),(11,'11','bundle items and user age','SQL','V11__bundle_items_and_user_age.sql',-1992901521,'agro_trace_user','2026-12-15 16:31:23',82,1),(12,'12','nodal routing transfer otps','SQL','V12__nodal_routing_transfer_otps.sql',-1111776170,'agro_trace_user','2026-12-15 17:54:11',167,1),(13,'13','agent load trips and relay orgs','SQL','V13__agent_load_trips_and_relay_orgs.sql',1880527349,'agro_trace_user','2026-12-16 08:28:05',223,1),(14,'14','destination and supplier assignment','SQL','V14__destination_and_supplier_assignment.sql',146060747,'agro_trace_user','2026-12-16 09:38:16',176,1),(15,'15','bundle carrier hop','SQL','V15__bundle_carrier_hop.sql',-1248500511,'agro_trace_user','2026-12-16 11:14:30',38,1),(16,'16','supplier territory','SQL','V16__supplier_territory.sql',1270993143,'agro_trace_user','2026-12-16 11:34:30',82,1),(17,'17','bundle loads','SQL','V17__bundle_loads.sql',800857986,'agro_trace_user','2026-12-16 21:00:21',81,1),(18,'18','admin settings and test requests','SQL','V18__admin_settings_and_test_requests.sql',-2007658062,'agro_trace_user','2026-12-17 13:35:20',97,1),(19,'19','unify transfer otps','SQL','V19__unify_transfer_otps.sql',1020228312,'agro_trace_user','2026-12-17 16:39:54',99,1),(20,'20','qr scan life','SQL','V20__qr_scan_life.sql',-978926563,'agro_trace_user','2026-12-17 18:01:46',108,1);
/*!40000 ALTER TABLE `flyway_schema_history` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `roles`
--

LOCK TABLES `roles` WRITE;
/*!40000 ALTER TABLE `roles` DISABLE KEYS */;
INSERT INTO `roles` (`id`, `name`, `description`) VALUES (1,'ROLE_FARMER','Agricultural farmer/producer'),(2,'ROLE_COLLECTING_AGENT','Collection/receiving agent'),(3,'ROLE_TESTING_AGENT','Quality testing agent'),(4,'ROLE_NODAL_CENTER_AGENT','Nodal center operator'),(5,'ROLE_SUPPLIER','Supplier/middleman'),(6,'ROLE_MANUFACTURER_EMPLOYEE','Manufacturing company employee'),(7,'ROLE_DISTRIBUTOR_EMPLOYEE','Distribution company employee'),(8,'ROLE_RETAILER','Retail business'),(9,'ROLE_GOVERNMENT_EMPLOYEE','Government department employee'),(10,'ROLE_GOVERNMENT_INVESTIGATOR','Government investigator'),(11,'ROLE_SYSTEM_ADMIN','System administrator');
/*!40000 ALTER TABLE `roles` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `organizations`
--

LOCK TABLES `organizations` WRITE;
/*!40000 ALTER TABLE `organizations` DISABLE KEYS */;
INSERT INTO `organizations` (`id`, `uuid`, `organization_id`, `legal_name`, `trade_name`, `gst_number`, `pan_number`, `status`, `registration_reference`, `org_type`, `address_line1`, `address_line2`, `city`, `state`, `pincode`, `country`, `contact_phone`, `contact_email`, `approved_by`, `approved_at`, `rejection_reason`, `created_at`, `updated_at`, `created_by`, `updated_by`, `version`, `active`) VALUES (9001,'9df966bf-f92a-11f1-a022-f8edfcec9fc1','ORG-MFR-NAGPUR','Abhay Sharma Agro Processing','Abhay Sharma Agro',NULL,NULL,'APPROVED',NULL,'MANUFACTURER',NULL,NULL,'Vasai','Maharashtra',NULL,'India',NULL,NULL,NULL,NULL,NULL,'2026-12-16 13:58:05.932534','2026-12-16 16:01:19.180806',NULL,NULL,0,1),(9002,'9df9e01e-f92a-11f1-a022-f8edfcec9fc1','ORG-MFR-PUNE','Khalnayak Agro Mills','Khalnayak Agro',NULL,NULL,'APPROVED',NULL,'MANUFACTURER',NULL,NULL,'Thane','Maharashtra',NULL,'India',NULL,NULL,NULL,NULL,NULL,'2026-12-16 13:58:05.932534','2026-12-16 16:59:16.530184',NULL,NULL,0,1),(9003,'d4af442d-f93b-11f1-a022-f8edfcec9fc1','ORG-MFR-VAIJAPUR','Vaijapur Agro Works','Vaijapur Agro',NULL,NULL,'APPROVED',NULL,'MANUFACTURER',NULL,NULL,'Vaijapur','Maharashtra',NULL,'India',NULL,NULL,NULL,NULL,NULL,'2026-12-16 16:01:19.183781','2026-12-16 16:01:19.183781',NULL,NULL,0,1);
/*!40000 ALTER TABLE `organizations` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `products`
--

LOCK TABLES `products` WRITE;
/*!40000 ALTER TABLE `products` DISABLE KEYS */;
INSERT INTO `products` (`id`, `uuid`, `product_code`, `product_name`, `category`, `sub_category`, `default_unit`, `requires_packaging`, `requires_manufacturing`, `fssai_applicable`, `regulatory_standard_type`, `description`, `icon_url`, `active`, `created_at`, `updated_at`, `created_by`, `updated_by`, `version`) VALUES (1,'8c87fcff-9983-11f1-bf03-50bbb5977f39','MILK-001','Milk','Dairy','Liquid Milk','Litre',1,1,1,'FSSAI','Fresh milk from dairy farms',NULL,0,'2026-08-16 20:32:50.259527','2026-12-11 21:39:38.447948',NULL,NULL,0),(2,'8c88021c-9983-11f1-bf03-50bbb5977f39','OIL-001','Oil','Fats & Oils','Edible Oil','Litre',1,1,1,'FSSAI','Edible cooking oil',NULL,0,'2026-08-16 20:32:50.259527','2026-12-11 21:39:38.447948',NULL,NULL,0),(3,'8c8803a9-9983-11f1-bf03-50bbb5977f39','RICE-001','Rice','Cereals','Rice','Kg',1,0,1,'FSSAI','Rice / paddy produce',NULL,1,'2026-08-16 20:32:50.259527','2026-12-11 21:39:38.476095',NULL,NULL,0),(4,'8c8804f0-9983-11f1-bf03-50bbb5977f39','WHEAT-001','Wheat','Cereals','Wheat','Kg',1,0,1,'FSSAI','Wheat grain',NULL,1,'2026-08-16 20:32:50.259527','2026-12-11 21:39:38.476095',NULL,NULL,0),(5,'8c8805ce-9983-11f1-bf03-50bbb5977f39','COTTON-001','Cotton','Fibre Crop','Raw Cotton','Kg',1,0,0,'NON_FOOD','Raw cotton',NULL,1,'2026-08-16 20:32:50.259527','2026-12-11 21:39:38.476095',NULL,NULL,0),(6,'8c880724-9983-11f1-bf03-50bbb5977f39','DAL-001','Dal (Pulses)','Pulses','Legumes','Kg',1,0,1,'FSSAI','Pulses and legumes',NULL,1,'2026-08-16 20:32:50.259527','2026-12-11 21:39:38.476095',NULL,NULL,0),(7,'8c8808c7-9983-11f1-bf03-50bbb5977f39','TURMERIC-001','Turmeric','Spices','Turmeric','Kg',1,0,1,'FSSAI','Turmeric rhizome',NULL,1,'2026-08-16 20:32:50.259527','2026-12-11 21:39:38.476095',NULL,NULL,0),(8,'8c8809f2-9983-11f1-bf03-50bbb5977f39','CHILLI-001','Chilli','Spices','Chilli','Kg',1,0,1,'FSSAI','Chilli',NULL,1,'2026-08-16 20:32:50.259527','2026-12-11 21:39:38.476095',NULL,NULL,0),(9,'8c880ac5-9983-11f1-bf03-50bbb5977f39','TEA-001','Tea','Plantation','Tea Leaves','Kg',1,1,1,'FSSAI','Tea leaves',NULL,1,'2026-08-16 20:32:50.259527','2026-12-11 21:39:38.476095',NULL,NULL,0),(10,'8c880b8b-9983-11f1-bf03-50bbb5977f39','COFFEE-001','Coffee','Plantation','Coffee Beans','Kg',1,1,1,'FSSAI','Coffee beans',NULL,1,'2026-08-16 20:32:50.259527','2026-12-11 21:39:38.476095',NULL,NULL,0),(11,'8c880c4d-9983-11f1-bf03-50bbb5977f39','JOWAR-001','Jowar','Cereals','Sorghum','Kg',1,0,1,'FSSAI','Sorghum grain',NULL,1,'2026-08-16 20:32:50.259527','2026-12-11 21:39:38.476095',NULL,NULL,0),(12,'8c880d0f-9983-11f1-bf03-50bbb5977f39','BAJRA-001','Bajra','Cereals','Pearl Millet','Kg',1,0,1,'FSSAI','Pearl millet grain',NULL,1,'2026-08-16 20:32:50.259527','2026-12-11 21:39:38.476095',NULL,NULL,0),(13,'8c880dcc-9983-11f1-bf03-50bbb5977f39','RUBBER-001','Rubber','Plantation','Natural Rubber','Kg',1,1,0,'NON_FOOD','Natural rubber',NULL,1,'2026-08-16 20:32:50.259527','2026-12-11 21:39:38.476095',NULL,NULL,0),(14,'8c880e97-9983-11f1-bf03-50bbb5977f39','GROUNDNUT-001','Groundnut','Oilseeds','Groundnut','Kg',1,0,1,'FSSAI','Groundnut / peanut',NULL,1,'2026-08-16 20:32:50.259527','2026-12-11 21:39:38.476095',NULL,NULL,0),(15,'8c880f57-9983-11f1-bf03-50bbb5977f39','PEPPER-001','Black Pepper','Spices','Black Pepper','Kg',1,0,1,'FSSAI','Black pepper',NULL,1,'2026-08-16 20:32:50.259527','2026-12-11 21:39:38.476095',NULL,NULL,0),(16,'43f3ac91-f57d-11f1-864f-50bbb5977f39','MAIZE-001','Maize','Cereals','Maize','Kg',1,0,1,'FSSAI','Maize / corn',NULL,1,'2026-12-11 21:39:38.476095','2026-12-11 21:39:38.476095',NULL,NULL,0),(17,'43f3b6d9-f57d-11f1-864f-50bbb5977f39','RAGI-001','Ragi','Cereals','Finger Millet','Kg',1,0,1,'FSSAI','Finger millet grain',NULL,1,'2026-12-11 21:39:38.476095','2026-12-11 21:39:38.476095',NULL,NULL,0),(18,'43f3c790-f57d-11f1-864f-50bbb5977f39','SOYBEAN-001','Soybean','Oilseeds','Soybean','Kg',1,0,1,'FSSAI','Soybean seed',NULL,1,'2026-12-11 21:39:38.476095','2026-12-11 21:39:38.476095',NULL,NULL,0),(19,'43f3cbe7-f57d-11f1-864f-50bbb5977f39','MUSTARD-001','Mustard','Oilseeds','Mustard','Kg',1,0,1,'FSSAI','Mustard seed',NULL,1,'2026-12-11 21:39:38.476095','2026-12-11 21:39:38.476095',NULL,NULL,0),(20,'43f3ce0e-f57d-11f1-864f-50bbb5977f39','SUNFLOWER-001','Sunflower','Oilseeds','Sunflower','Kg',1,0,1,'FSSAI','Sunflower seed',NULL,1,'2026-12-11 21:39:38.476095','2026-12-11 21:39:38.476095',NULL,NULL,0),(21,'43f3e500-f57d-11f1-864f-50bbb5977f39','SUGARCANE-001','Sugarcane','Commercial Crop','Sugarcane','Kg',1,0,1,'FSSAI','Sugarcane',NULL,1,'2026-12-11 21:39:38.476095','2026-12-11 21:39:38.476095',NULL,NULL,0),(22,'43f4107d-f57d-11f1-864f-50bbb5977f39','COCONUT-001','Coconut','Plantation','Coconut','Kg',1,0,1,'FSSAI','Coconut',NULL,1,'2026-12-11 21:39:38.476095','2026-12-11 21:39:38.476095',NULL,NULL,0),(23,'43f41372-f57d-11f1-864f-50bbb5977f39','WOOL-001','Wool','Fibre Crop','Sheep Wool','Kg',1,0,0,'NON_FOOD','Raw wool',NULL,1,'2026-12-11 21:39:38.476095','2026-12-11 21:39:38.476095',NULL,NULL,0),(24,'43f41594-f57d-11f1-864f-50bbb5977f39','JUTE-001','Jute','Fibre Crop','Jute','Kg',1,0,0,'NON_FOOD','Jute fibre',NULL,1,'2026-12-11 21:39:38.476095','2026-12-11 21:39:38.476095',NULL,NULL,0);
/*!40000 ALTER TABLE `products` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `product_varieties`
--

LOCK TABLES `product_varieties` WRITE;
/*!40000 ALTER TABLE `product_varieties` DISABLE KEYS */;
INSERT INTO `product_varieties` (`id`, `uuid`, `product_id`, `variety_code`, `variety_name`, `description`, `active`, `created_at`, `updated_at`, `created_by`, `updated_by`, `version`) VALUES (1,'8c885b75-9983-11f1-bf03-50bbb5977f39',1,'MILK-COW','Cow Milk',NULL,1,'2026-08-16 20:32:50.269760','2026-08-16 20:32:50.269760',NULL,NULL,0),(2,'8c887c7b-9983-11f1-bf03-50bbb5977f39',1,'MILK-BUF','Buffalo Milk',NULL,1,'2026-08-16 20:32:50.271537','2026-08-16 20:32:50.271537',NULL,NULL,0),(3,'8c8899bb-9983-11f1-bf03-50bbb5977f39',1,'MILK-GOAT','Goat Milk',NULL,1,'2026-08-16 20:32:50.272289','2026-08-16 20:32:50.272289',NULL,NULL,0),(4,'8c88b061-9983-11f1-bf03-50bbb5977f39',2,'OIL-MUST','Mustard Oil',NULL,1,'2026-08-16 20:32:50.272917','2026-08-16 20:32:50.272917',NULL,NULL,0),(5,'8c88c4a7-9983-11f1-bf03-50bbb5977f39',2,'OIL-SUNF','Sunflower Oil',NULL,1,'2026-08-16 20:32:50.273444','2026-08-16 20:32:50.273444',NULL,NULL,0),(6,'8c88d3f3-9983-11f1-bf03-50bbb5977f39',2,'OIL-PALM','Palm Oil',NULL,1,'2026-08-16 20:32:50.273838','2026-08-16 20:32:50.273838',NULL,NULL,0),(7,'8c88e1ee-9983-11f1-bf03-50bbb5977f39',2,'OIL-GROUN','Groundnut Oil',NULL,1,'2026-08-16 20:32:50.274197','2026-08-16 20:32:50.274197',NULL,NULL,0),(8,'8c88eeda-9983-11f1-bf03-50bbb5977f39',2,'OIL-COCO','Coconut Oil',NULL,1,'2026-08-16 20:32:50.274527','2026-08-16 20:32:50.274527',NULL,NULL,0),(9,'8c88fcc3-9983-11f1-bf03-50bbb5977f39',3,'RICE-BASM','Basmati Rice',NULL,1,'2026-08-16 20:32:50.274883','2026-08-16 20:32:50.274883',NULL,NULL,0),(10,'8c89093a-9983-11f1-bf03-50bbb5977f39',3,'RICE-PONN','Ponni Rice',NULL,1,'2026-08-16 20:32:50.275204','2026-08-16 20:32:50.275204',NULL,NULL,0),(11,'8c89200c-9983-11f1-bf03-50bbb5977f39',3,'RICE-SONA','Sona Masoori',NULL,1,'2026-08-16 20:32:50.275759','2026-08-16 20:32:50.275759',NULL,NULL,0),(12,'8c8931d3-9983-11f1-bf03-50bbb5977f39',3,'RICE-IR20','IR-20 Rice',NULL,1,'2026-08-16 20:32:50.276239','2026-08-16 20:32:50.276239',NULL,NULL,0),(13,'8c893eea-9983-11f1-bf03-50bbb5977f39',4,'WHT-SHAR','Sharbati Wheat',NULL,1,'2026-08-16 20:32:50.276576','2026-08-16 20:32:50.276576',NULL,NULL,0),(14,'8c89539b-9983-11f1-bf03-50bbb5977f39',4,'WHT-LOKW','Lokwan Wheat',NULL,1,'2026-08-16 20:32:50.277095','2026-08-16 20:32:50.277095',NULL,NULL,0),(15,'8c896968-9983-11f1-bf03-50bbb5977f39',4,'WHT-DWR','DWR Wheat',NULL,1,'2026-08-16 20:32:50.277650','2026-08-16 20:32:50.277650',NULL,NULL,0),(16,'8c8979c3-9983-11f1-bf03-50bbb5977f39',6,'DAL-TOOR','Toor Dal / Pigeon Pea',NULL,1,'2026-08-16 20:32:50.278080','2026-08-16 20:32:50.278080',NULL,NULL,0),(17,'8c898ef3-9983-11f1-bf03-50bbb5977f39',6,'DAL-MOONG','Moong Dal / Green Gram',NULL,1,'2026-08-16 20:32:50.278586','2026-08-16 20:32:50.278586',NULL,NULL,0),(18,'8c89a646-9983-11f1-bf03-50bbb5977f39',6,'DAL-URAD','Urad Dal / Black Gram',NULL,1,'2026-08-16 20:32:50.279212','2026-08-16 20:32:50.279212',NULL,NULL,0),(19,'8c89b8f6-9983-11f1-bf03-50bbb5977f39',6,'DAL-CHANA','Chana Dal / Bengal Gram',NULL,1,'2026-08-16 20:32:50.279669','2026-08-16 20:32:50.279669',NULL,NULL,0),(20,'8c89d17a-9983-11f1-bf03-50bbb5977f39',6,'DAL-MASOOR','Masoor Dal / Red Lentil',NULL,1,'2026-08-16 20:32:50.280316','2026-08-16 20:32:50.280316',NULL,NULL,0),(21,'8c89ec82-9983-11f1-bf03-50bbb5977f39',7,'TUR-ALLE','Alleppey Turmeric',NULL,1,'2026-08-16 20:32:50.281011','2026-08-16 20:32:50.281011',NULL,NULL,0),(22,'8c89fd0b-9983-11f1-bf03-50bbb5977f39',7,'TUR-EROD','Erode Turmeric',NULL,1,'2026-08-16 20:32:50.281442','2026-08-16 20:32:50.281442',NULL,NULL,0),(23,'8c8a11a6-9983-11f1-bf03-50bbb5977f39',7,'TUR-SALEM','Salem Turmeric',NULL,1,'2026-08-16 20:32:50.281959','2026-08-16 20:32:50.281959',NULL,NULL,0),(24,'8c8a2440-9983-11f1-bf03-50bbb5977f39',14,'GN-BOLD','Bold Groundnut',NULL,1,'2026-08-16 20:32:50.282412','2026-08-16 20:32:50.282412',NULL,NULL,0),(25,'8c8a35bc-9983-11f1-bf03-50bbb5977f39',14,'GN-JAVA','Java Groundnut',NULL,1,'2026-08-16 20:32:50.282863','2026-08-16 20:32:50.282863',NULL,NULL,0),(26,'8c8a49f2-9983-11f1-bf03-50bbb5977f39',15,'PEP-MAL','Malabar Pepper',NULL,1,'2026-08-16 20:32:50.283377','2026-08-16 20:32:50.283377',NULL,NULL,0),(27,'8c8a5e1e-9983-11f1-bf03-50bbb5977f39',15,'PEP-TELL','Tellicherry Pepper',NULL,1,'2026-08-16 20:32:50.283921','2026-08-16 20:32:50.283921',NULL,NULL,0),(28,'8c8a7364-9983-11f1-bf03-50bbb5977f39',9,'TEA-ASM','Assam Tea',NULL,1,'2026-08-16 20:32:50.284428','2026-08-16 20:32:50.284428',NULL,NULL,0),(29,'8c8a869c-9983-11f1-bf03-50bbb5977f39',9,'TEA-DARJ','Darjeeling Tea',NULL,1,'2026-08-16 20:32:50.284928','2026-08-16 20:32:50.284928',NULL,NULL,0),(30,'8c8a9f32-9983-11f1-bf03-50bbb5977f39',9,'TEA-NILG','Nilgiri Tea',NULL,1,'2026-08-16 20:32:50.285576','2026-08-16 20:32:50.285576',NULL,NULL,0),(31,'8c8ab9f9-9983-11f1-bf03-50bbb5977f39',10,'COF-ARAB','Arabica Coffee',NULL,1,'2026-08-16 20:32:50.286219','2026-08-16 20:32:50.286219',NULL,NULL,0),(32,'8c8ad10e-9983-11f1-bf03-50bbb5977f39',10,'COF-ROBU','Robusta Coffee',NULL,1,'2026-08-16 20:32:50.286834','2026-08-16 20:32:50.286834',NULL,NULL,0),(33,'8c8ae4ab-9983-11f1-bf03-50bbb5977f39',5,'COT-BT','Bt Cotton',NULL,1,'2026-08-16 20:32:50.287342','2026-08-16 20:32:50.287342',NULL,NULL,0),(34,'8c8af708-9983-11f1-bf03-50bbb5977f39',5,'COT-ORG','Organic Cotton',NULL,1,'2026-08-16 20:32:50.287827','2026-08-16 20:32:50.287827',NULL,NULL,0),(35,'8c8b080d-9983-11f1-bf03-50bbb5977f39',11,'JWR-MLT','Maldandi Jowar',NULL,1,'2026-08-16 20:32:50.288269','2026-08-16 20:32:50.288269',NULL,NULL,0),(36,'8c8b15b1-9983-11f1-bf03-50bbb5977f39',11,'JWR-SHN','Shallu Jowar',NULL,1,'2026-08-16 20:32:50.288624','2026-08-16 20:32:50.288624',NULL,NULL,0),(37,'8c8b233b-9983-11f1-bf03-50bbb5977f39',12,'BJR-HYB','Hybrid Bajra',NULL,1,'2026-08-16 20:32:50.288975','2026-08-16 20:32:50.288975',NULL,NULL,0),(38,'8c8b2ed8-9983-11f1-bf03-50bbb5977f39',12,'BJR-LOC','Local Bajra',NULL,1,'2026-08-16 20:32:50.289273','2026-08-16 20:32:50.289273',NULL,NULL,0),(39,'43f51e0f-f57d-11f1-864f-50bbb5977f39',3,'RICE-KOLA','Kolam Rice',NULL,1,'2026-12-11 21:39:38.502661','2026-12-11 21:39:38.502661',NULL,NULL,0),(40,'43f51f87-f57d-11f1-864f-50bbb5977f39',4,'WHT-HD29','HD-2967 Wheat',NULL,1,'2026-12-11 21:39:38.502661','2026-12-11 21:39:38.502661',NULL,NULL,0),(41,'43f51fb5-f57d-11f1-864f-50bbb5977f39',16,'MAIZE-YEL','Yellow Maize',NULL,1,'2026-12-11 21:39:38.502661','2026-12-11 21:39:38.502661',NULL,NULL,0),(42,'43f51fd8-f57d-11f1-864f-50bbb5977f39',16,'MAIZE-WHT','White Maize',NULL,1,'2026-12-11 21:39:38.502661','2026-12-11 21:39:38.502661',NULL,NULL,0),(43,'43f51ff7-f57d-11f1-864f-50bbb5977f39',16,'MAIZE-SWT','Sweet Corn',NULL,1,'2026-12-11 21:39:38.502661','2026-12-11 21:39:38.502661',NULL,NULL,0),(44,'43f520ed-f57d-11f1-864f-50bbb5977f39',17,'RAGI-GPU','GPU-28 Ragi',NULL,1,'2026-12-11 21:39:38.502661','2026-12-11 21:39:38.502661',NULL,NULL,0),(45,'43f5210b-f57d-11f1-864f-50bbb5977f39',17,'RAGI-ML3','ML-365 Ragi',NULL,1,'2026-12-11 21:39:38.502661','2026-12-11 21:39:38.502661',NULL,NULL,0),(46,'43f52374-f57d-11f1-864f-50bbb5977f39',14,'GN-KADI','Kadiri Groundnut',NULL,1,'2026-12-11 21:39:38.502661','2026-12-11 21:39:38.502661',NULL,NULL,0),(47,'43f52397-f57d-11f1-864f-50bbb5977f39',18,'SOY-JS33','JS-335 Soybean',NULL,1,'2026-12-11 21:39:38.502661','2026-12-11 21:39:38.502661',NULL,NULL,0),(48,'43f523b5-f57d-11f1-864f-50bbb5977f39',18,'SOY-DSB','DSb-21 Soybean',NULL,1,'2026-12-11 21:39:38.502661','2026-12-11 21:39:38.502661',NULL,NULL,0),(49,'43f523d4-f57d-11f1-864f-50bbb5977f39',19,'MUS-PUSA','Pusa Bold Mustard',NULL,1,'2026-12-11 21:39:38.502661','2026-12-11 21:39:38.502661',NULL,NULL,0),(50,'43f523f1-f57d-11f1-864f-50bbb5977f39',19,'MUS-RH74','RH-749 Mustard',NULL,1,'2026-12-11 21:39:38.502661','2026-12-11 21:39:38.502661',NULL,NULL,0),(51,'43f5240e-f57d-11f1-864f-50bbb5977f39',20,'SUN-KBSH','KBSH-44 Sunflower',NULL,1,'2026-12-11 21:39:38.502661','2026-12-11 21:39:38.502661',NULL,NULL,0),(52,'43f5242b-f57d-11f1-864f-50bbb5977f39',20,'SUN-DRSH','DRSH-1 Sunflower',NULL,1,'2026-12-11 21:39:38.502661','2026-12-11 21:39:38.502661',NULL,NULL,0),(53,'43f524fd-f57d-11f1-864f-50bbb5977f39',5,'COT-DESI','Desi Cotton',NULL,1,'2026-12-11 21:39:38.502661','2026-12-11 21:39:38.502661',NULL,NULL,0),(54,'43f5251a-f57d-11f1-864f-50bbb5977f39',21,'SUG-86032','Co-86032 Sugarcane',NULL,1,'2026-12-11 21:39:38.502661','2026-12-11 21:39:38.502661',NULL,NULL,0),(55,'43f52537-f57d-11f1-864f-50bbb5977f39',21,'SUG-0238','Co-0238 Sugarcane',NULL,1,'2026-12-11 21:39:38.502661','2026-12-11 21:39:38.502661',NULL,NULL,0),(56,'43f52659-f57d-11f1-864f-50bbb5977f39',7,'TUR-LAKA','Lakadong Turmeric',NULL,1,'2026-12-11 21:39:38.502661','2026-12-11 21:39:38.502661',NULL,NULL,0),(57,'43f52677-f57d-11f1-864f-50bbb5977f39',8,'CHI-GUNT','Guntur Sannam Chilli',NULL,1,'2026-12-11 21:39:38.502661','2026-12-11 21:39:38.502661',NULL,NULL,0),(58,'43f52693-f57d-11f1-864f-50bbb5977f39',8,'CHI-BYAD','Byadgi Chilli',NULL,1,'2026-12-11 21:39:38.502661','2026-12-11 21:39:38.502661',NULL,NULL,0),(59,'43f526af-f57d-11f1-864f-50bbb5977f39',8,'CHI-TEJA','Teja Chilli',NULL,1,'2026-12-11 21:39:38.502661','2026-12-11 21:39:38.502661',NULL,NULL,0),(60,'43f52962-f57d-11f1-864f-50bbb5977f39',13,'RUB-RRII','RRII-105 Rubber',NULL,1,'2026-12-11 21:39:38.502661','2026-12-11 21:39:38.502661',NULL,NULL,0),(61,'43f52987-f57d-11f1-864f-50bbb5977f39',13,'RUB-GT1','GT-1 Rubber',NULL,1,'2026-12-11 21:39:38.502661','2026-12-11 21:39:38.502661',NULL,NULL,0),(62,'43f529a6-f57d-11f1-864f-50bbb5977f39',22,'COC-WCT','West Coast Tall Coconut',NULL,1,'2026-12-11 21:39:38.502661','2026-12-11 21:39:38.502661',NULL,NULL,0),(63,'43f529c4-f57d-11f1-864f-50bbb5977f39',22,'COC-KERA','Kera Coconut',NULL,1,'2026-12-11 21:39:38.502661','2026-12-11 21:39:38.502661',NULL,NULL,0),(64,'43f529e1-f57d-11f1-864f-50bbb5977f39',23,'WOL-MERI','Merino Wool',NULL,1,'2026-12-11 21:39:38.502661','2026-12-11 21:39:38.502661',NULL,NULL,0),(65,'43f529fe-f57d-11f1-864f-50bbb5977f39',23,'WOL-BIKA','Bikaneri Wool',NULL,1,'2026-12-11 21:39:38.502661','2026-12-11 21:39:38.502661',NULL,NULL,0),(66,'43f52a1a-f57d-11f1-864f-50bbb5977f39',23,'WOL-DECC','Deccani Wool',NULL,1,'2026-12-11 21:39:38.502661','2026-12-11 21:39:38.502661',NULL,NULL,0),(67,'43f52a36-f57d-11f1-864f-50bbb5977f39',24,'JUT-TOSSA','Tossa Jute',NULL,1,'2026-12-11 21:39:38.502661','2026-12-11 21:39:38.502661',NULL,NULL,0),(68,'43f52a51-f57d-11f1-864f-50bbb5977f39',24,'JUT-WHITE','White Jute',NULL,1,'2026-12-11 21:39:38.502661','2026-12-11 21:39:38.502661',NULL,NULL,0);
/*!40000 ALTER TABLE `product_varieties` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `product_units`
--

LOCK TABLES `product_units` WRITE;
/*!40000 ALTER TABLE `product_units` DISABLE KEYS */;
/*!40000 ALTER TABLE `product_units` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `test_definitions`
--

LOCK TABLES `test_definitions` WRITE;
/*!40000 ALTER TABLE `test_definitions` DISABLE KEYS */;
INSERT INTO `test_definitions` (`id`, `uuid`, `test_code`, `test_name`, `test_category`, `unit`, `description`, `active`, `created_at`, `updated_at`, `created_by`, `updated_by`, `version`) VALUES (1,'8c8b5928-9983-11f1-bf03-50bbb5977f39','MOISTURE','Moisture Content','General Quality','%','Moisture percentage in agricultural produce',1,'2026-08-16 20:32:50.289618','2026-08-16 20:32:50.289618',NULL,NULL,0),(2,'8c8b5b23-9983-11f1-bf03-50bbb5977f39','FOREIGN-MATTER','Foreign Matter','Purity','%','Percentage of foreign matter/impurities',1,'2026-08-16 20:32:50.289618','2026-08-16 20:32:50.289618',NULL,NULL,0),(3,'8c8b5bf4-9983-11f1-bf03-50bbb5977f39','DAMAGED-GRAIN','Damaged Grain','Quality','%','Percentage of damaged/discoloured grains',1,'2026-08-16 20:32:50.289618','2026-08-16 20:32:50.289618',NULL,NULL,0),(4,'8c8b5c64-9983-11f1-bf03-50bbb5977f39','MILK-FAT','Milk Fat Content','Dairy','%','Percentage milk fat content',1,'2026-08-16 20:32:50.289618','2026-08-16 20:32:50.289618',NULL,NULL,0),(5,'8c8b5ccc-9983-11f1-bf03-50bbb5977f39','MILK-SNF','Milk Solids-Not-Fat','Dairy','%','Solids not fat content in milk',1,'2026-08-16 20:32:50.289618','2026-08-16 20:32:50.289618',NULL,NULL,0),(6,'8c8b5d31-9983-11f1-bf03-50bbb5977f39','MILK-DENSITY','Milk Density','Dairy','g/mL','Density of milk at standard temperature',1,'2026-08-16 20:32:50.289618','2026-08-16 20:32:50.289618',NULL,NULL,0),(7,'8c8b5d99-9983-11f1-bf03-50bbb5977f39','OIL-DENSITY','Oil Density/Specific Gravity','Oils & Fats','g/mL','Density of oil at reference temperature',1,'2026-08-16 20:32:50.289618','2026-08-16 20:32:50.289618',NULL,NULL,0),(8,'8c8b5dfd-9983-11f1-bf03-50bbb5977f39','OIL-FREE-FA','Free Fatty Acids','Oils & Fats','%','Free fatty acid content as oleic acid',1,'2026-08-16 20:32:50.289618','2026-08-16 20:32:50.289618',NULL,NULL,0),(9,'8c8b5e64-9983-11f1-bf03-50bbb5977f39','OIL-MOISTURE','Oil Moisture Content','Oils & Fats','%','Moisture and volatile matter in oil',1,'2026-08-16 20:32:50.289618','2026-08-16 20:32:50.289618',NULL,NULL,0),(10,'8c8b5ec4-9983-11f1-bf03-50bbb5977f39','SPICE-MOISTURE','Spice Moisture Content','Spices','%','Moisture content in spices',1,'2026-08-16 20:32:50.289618','2026-08-16 20:32:50.289618',NULL,NULL,0),(11,'8c8b5f22-9983-11f1-bf03-50bbb5977f39','SPICE-ASH','Total Ash Content','Spices','%','Total ash content',1,'2026-08-16 20:32:50.289618','2026-08-16 20:32:50.289618',NULL,NULL,0),(12,'8c8b5f81-9983-11f1-bf03-50bbb5977f39','SPICE-ACID-INSOL-ASH','Acid Insoluble Ash','Spices','%','Acid insoluble ash content',1,'2026-08-16 20:32:50.289618','2026-08-16 20:32:50.289618',NULL,NULL,0),(13,'8c8b5fe0-9983-11f1-bf03-50bbb5977f39','SPICE-CURCUMIN','Curcumin Content','Spices','%','Curcumin percentage in turmeric',1,'2026-08-16 20:32:50.289618','2026-08-16 20:32:50.289618',NULL,NULL,0),(14,'8c8b6060-9983-11f1-bf03-50bbb5977f39','SPICE-VOLATILE-OIL','Volatile Oil Content','Spices','%','Volatile oil content in spices',1,'2026-08-16 20:32:50.289618','2026-08-16 20:32:50.289618',NULL,NULL,0),(15,'8c8b60c5-9983-11f1-bf03-50bbb5977f39','BEV-MOISTURE','Beverage Moisture','Beverages','%','Moisture in processed tea/coffee',1,'2026-08-16 20:32:50.289618','2026-08-16 20:32:50.289618',NULL,NULL,0),(16,'8c8b6141-9983-11f1-bf03-50bbb5977f39','BEV-CAFFEINE','Caffeine Content','Beverages','%','Caffeine percentage',1,'2026-08-16 20:32:50.289618','2026-08-16 20:32:50.289618',NULL,NULL,0),(17,'8c8b61a1-9983-11f1-bf03-50bbb5977f39','BEV-TOTAL-ASH','Total Ash (Beverages)','Beverages','%','Total ash content in beverages',1,'2026-08-16 20:32:50.289618','2026-08-16 20:32:50.289618',NULL,NULL,0),(18,'8c8b6201-9983-11f1-bf03-50bbb5977f39','CEREAL-MOISTURE','Cereal Moisture','Cereals','%','Moisture in cereal grains',1,'2026-08-16 20:32:50.289618','2026-08-16 20:32:50.289618',NULL,NULL,0),(19,'8c8b625d-9983-11f1-bf03-50bbb5977f39','CEREAL-FOREIGN','Cereal Foreign Matter','Cereals','%','Foreign matter in cereal grains',1,'2026-08-16 20:32:50.289618','2026-08-16 20:32:50.289618',NULL,NULL,0),(20,'8c8b62bd-9983-11f1-bf03-50bbb5977f39','CEREAL-DAMAGED','Damaged Grains','Cereals','%','Damaged/discoloured grain percentage',1,'2026-08-16 20:32:50.289618','2026-08-16 20:32:50.289618',NULL,NULL,0),(21,'8c8b631d-9983-11f1-bf03-50bbb5977f39','VISUAL-QUALITY','Visual Quality Inspection','Quality','Grade','Subjective visual quality assessment',1,'2026-08-16 20:32:50.289618','2026-08-16 20:32:50.289618',NULL,NULL,0);
/*!40000 ALTER TABLE `test_definitions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `test_profiles`
--

LOCK TABLES `test_profiles` WRITE;
/*!40000 ALTER TABLE `test_profiles` DISABLE KEYS */;
INSERT INTO `test_profiles` (`id`, `uuid`, `profile_name`, `product_id`, `active`, `created_at`, `updated_at`, `created_by`, `updated_by`, `version`) VALUES (1,'8c8b8afa-9983-11f1-bf03-50bbb5977f39','Milk Standard Quality',1,1,'2026-08-16 20:32:50.291043','2026-08-16 20:32:50.291043',NULL,NULL,0),(2,'8c8ba453-9983-11f1-bf03-50bbb5977f39','Oil Standard Quality',2,1,'2026-08-16 20:32:50.292263','2026-08-16 20:32:50.292263',NULL,NULL,0),(3,'8c8bb6de-9983-11f1-bf03-50bbb5977f39','Rice Standard Quality',3,1,'2026-08-16 20:32:50.292716','2026-08-16 20:32:50.292716',NULL,NULL,0),(4,'8c8bc92b-9983-11f1-bf03-50bbb5977f39','Wheat Standard Quality',4,1,'2026-08-16 20:32:50.293217','2026-08-16 20:32:50.293217',NULL,NULL,0),(5,'8c8bdcd7-9983-11f1-bf03-50bbb5977f39','Dal Standard Quality',6,1,'2026-08-16 20:32:50.293634','2026-08-16 20:32:50.293634',NULL,NULL,0),(6,'8c8beca5-9983-11f1-bf03-50bbb5977f39','Turmeric Standard Quality',7,1,'2026-08-16 20:32:50.294124','2026-08-16 20:32:50.294124',NULL,NULL,0),(7,'8c8bf89d-9983-11f1-bf03-50bbb5977f39','Chilli Powder Quality',8,1,'2026-08-16 20:32:50.294436','2026-08-16 20:32:50.294436',NULL,NULL,0),(8,'8c8c0837-9983-11f1-bf03-50bbb5977f39','Tea Standard Quality',9,1,'2026-08-16 20:32:50.294792','2026-08-16 20:32:50.294792',NULL,NULL,0),(9,'8c8c227e-9983-11f1-bf03-50bbb5977f39','Coffee Standard Quality',10,1,'2026-08-16 20:32:50.295441','2026-08-16 20:32:50.295441',NULL,NULL,0),(10,'8c8c3da1-9983-11f1-bf03-50bbb5977f39','Jowar Standard Quality',11,1,'2026-08-16 20:32:50.296146','2026-08-16 20:32:50.296146',NULL,NULL,0),(11,'8c8c548c-9983-11f1-bf03-50bbb5977f39','Bajra Standard Quality',12,1,'2026-08-16 20:32:50.296771','2026-08-16 20:32:50.296771',NULL,NULL,0),(12,'8c8c6cf4-9983-11f1-bf03-50bbb5977f39','Groundnut Standard Quality',14,1,'2026-08-16 20:32:50.297400','2026-08-16 20:32:50.297400',NULL,NULL,0),(13,'8c8c7db4-9983-11f1-bf03-50bbb5977f39','Black Pepper Quality',15,1,'2026-08-16 20:32:50.297814','2026-08-16 20:32:50.297814',NULL,NULL,0);
/*!40000 ALTER TABLE `test_profiles` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `profile_test_mapping`
--

LOCK TABLES `profile_test_mapping` WRITE;
/*!40000 ALTER TABLE `profile_test_mapping` DISABLE KEYS */;
INSERT INTO `profile_test_mapping` (`id`, `profile_id`, `test_definition_id`, `mandatory`, `sort_order`) VALUES (1,1,4,1,1),(2,1,5,1,2),(3,1,6,1,3),(4,2,7,1,1),(5,2,8,1,2),(6,2,9,1,3),(7,3,18,1,1),(8,3,19,1,2),(9,3,20,1,3),(10,4,18,1,1),(11,4,19,1,2),(12,4,20,1,3),(13,6,10,1,1),(14,6,13,1,2),(15,6,11,1,3),(16,7,10,1,1),(17,7,11,1,2),(18,7,12,1,3),(19,8,15,1,1),(20,8,17,1,2),(21,8,16,0,3),(22,9,15,1,1),(23,9,17,1,2),(24,9,16,0,3),(25,10,18,1,1),(26,10,19,1,2),(27,11,18,1,1),(28,11,19,1,2),(29,12,18,1,1),(30,12,2,1,2),(31,13,10,1,1),(32,13,14,1,2),(33,13,2,1,3),(34,5,18,1,1),(35,5,19,1,2),(36,5,20,1,3);
/*!40000 ALTER TABLE `profile_test_mapping` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `food_standards`
--

LOCK TABLES `food_standards` WRITE;
/*!40000 ALTER TABLE `food_standards` DISABLE KEYS */;
INSERT INTO `food_standards` (`id`, `uuid`, `standard_name`, `regulation_name`, `chapter`, `section_reference`, `source_url`, `source_document`, `standard_version`, `effective_from`, `effective_to`, `amendment_reference`, `retrieved_at`, `active`, `created_at`, `updated_at`, `created_by`, `updated_by`, `version`) VALUES (1,'8c936b02-9983-11f1-bf03-50bbb5977f39','FSSAI Milk Standards 2011','FSS (Food Products Standards and Food Additives) Regulations, 2011','2.1','2.1.1 - Milk','https://www.fssai.gov.in/upload/uploadfiles/files/Compendium_Regulation_English_1_09_2020.pdf','FSSAI Compendium of Regulations 2011','v1.0','2011-08-05',NULL,NULL,'2026-01-15',1,'2026-08-16 20:32:50.342343','2026-08-16 20:32:50.342343',NULL,NULL,0),(2,'8c93bfcc-9983-11f1-bf03-50bbb5977f39','FSSAI Oils Standards 2011','FSS (Food Products Standards and Food Additives) Regulations, 2011','2.2','2.2.1 - Oils/Fats','https://www.fssai.gov.in/upload/uploadfiles/files/Compendium_Regulation_English_1_09_2020.pdf','FSSAI Compendium of Regulations 2011','v1.0','2011-08-05',NULL,NULL,'2026-01-15',1,'2026-08-16 20:32:50.345436','2026-08-16 20:32:50.345436',NULL,NULL,0),(3,'8c940b5a-9983-11f1-bf03-50bbb5977f39','FSSAI Cereals Standards 2011','FSS (Food Products Standards and Food Additives) Regulations, 2011','2.3','2.3.1 - Cereals','https://www.fssai.gov.in/upload/uploadfiles/files/Compendium_Regulation_English_1_09_2020.pdf','FSSAI Compendium of Regulations 2011','v1.0','2011-08-05',NULL,NULL,'2026-01-15',1,'2026-08-16 20:32:50.347360','2026-08-16 20:32:50.347360',NULL,NULL,0),(4,'8c94c980-9983-11f1-bf03-50bbb5977f39','FSSAI Spices Standards 2011','FSS (Food Products Standards and Food Additives) Regulations, 2011','2.4','2.4.1 - Spices','https://www.fssai.gov.in/upload/uploadfiles/files/Compendium_Regulation_English_1_09_2020.pdf','FSSAI Compendium of Regulations 2011','v1.0','2011-08-05',NULL,NULL,'2026-01-15',1,'2026-08-16 20:32:50.352233','2026-08-16 20:32:50.352233',NULL,NULL,0),(5,'8c956b41-9983-11f1-bf03-50bbb5977f39','FSSAI Tea Standards 2011','FSS (Food Products Standards and Food Additives) Regulations, 2011','2.7','2.7.1 - Tea','https://www.fssai.gov.in/upload/uploadfiles/files/Compendium_Regulation_English_1_09_2020.pdf','FSSAI Compendium of Regulations 2011','v1.0','2011-08-05',NULL,NULL,'2026-01-15',1,'2026-08-16 20:32:50.356373','2026-08-16 20:32:50.356373',NULL,NULL,0),(6,'8c95a082-9983-11f1-bf03-50bbb5977f39','FSSAI Coffee Standards 2011','FSS (Food Products Standards and Food Additives) Regulations, 2011','2.7','2.7.2 - Coffee','https://www.fssai.gov.in/upload/uploadfiles/files/Compendium_Regulation_English_1_09_2020.pdf','FSSAI Compendium of Regulations 2011','v1.0','2011-08-05',NULL,NULL,'2026-01-15',1,'2026-08-16 20:32:50.357726','2026-08-16 20:32:50.357726',NULL,NULL,0);
/*!40000 ALTER TABLE `food_standards` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `standard_requirements`
--

LOCK TABLES `standard_requirements` WRITE;
/*!40000 ALTER TABLE `standard_requirements` DISABLE KEYS */;
INSERT INTO `standard_requirements` (`id`, `uuid`, `standard_id`, `product_id`, `test_code`, `test_name`, `parameter`, `unit`, `minimum_value`, `maximum_value`, `allowed_values`, `mandatory`, `test_method_reference`, `notes`, `active`, `created_at`, `updated_at`, `created_by`, `updated_by`, `version`) VALUES (1,'8c939842-9983-11f1-bf03-50bbb5977f39',1,1,'MILK-FAT','Milk Fat Content','Fat','%',3.000000,6.000000,NULL,1,'IS 1479 (Part I) - Methods of test for dairy industry','Cow milk minimum 3.0% fat per FSSAI Reg 2.1.1',1,'2026-08-16 20:32:50.343694','2026-08-16 20:32:50.343694',NULL,NULL,0),(2,'8c93a681-9983-11f1-bf03-50bbb5977f39',1,1,'MILK-SNF','Milk Solids-Not-Fat','SNF','%',8.500000,NULL,NULL,1,'IS 1479 (Part I) - Methods of test for dairy industry','Cow milk minimum 8.5% SNF per FSSAI Reg 2.1.1',1,'2026-08-16 20:32:50.344739','2026-08-16 20:32:50.344739',NULL,NULL,0),(3,'8c93b497-9983-11f1-bf03-50bbb5977f39',1,1,'MILK-DENSITY','Milk Density','Density','g/mL',1.026000,1.035000,NULL,1,'IS 1479 (Part I) - Methods of test for dairy industry','Cow milk density range per FSSAI standards',1,'2026-08-16 20:32:50.345097','2026-08-16 20:32:50.345097',NULL,NULL,0),(4,'8c93d011-9983-11f1-bf03-50bbb5977f39',2,2,'OIL-DENSITY','Oil Density','Specific Gravity','g/mL',0.900000,0.930000,NULL,1,'IS 548 - Methods of test for oils and fats','Refined vegetable oil density range per FSSAI',1,'2026-08-16 20:32:50.345747','2026-08-16 20:32:50.345747',NULL,NULL,0),(5,'8c93e2e1-9983-11f1-bf03-50bbb5977f39',2,2,'OIL-FREE-FA','Free Fatty Acids','FFA as Oleic Acid','%',NULL,0.250000,NULL,1,'IS 548 - Methods of test for oils and fats','Max 0.25% FFA for refined oils per FSSAI',1,'2026-08-16 20:32:50.346250','2026-08-16 20:32:50.346250',NULL,NULL,0),(6,'8c93f878-9983-11f1-bf03-50bbb5977f39',2,2,'OIL-MOISTURE','Oil Moisture Content','Moisture & Volatile Matter','%',NULL,0.100000,NULL,1,'IS 548 - Methods of test for oils and fats','Max 0.10% moisture for refined oils per FSSAI',1,'2026-08-16 20:32:50.346821','2026-08-16 20:32:50.346821',NULL,NULL,0),(7,'8c941c24-9983-11f1-bf03-50bbb5977f39',3,3,'CEREAL-MOISTURE','Moisture in Rice','Moisture','%',NULL,14.000000,NULL,1,'IS 4333 - Methods of test for cereals','Max 14% moisture for rice per FSSAI Reg 2.3.1',1,'2026-08-16 20:32:50.347709','2026-08-16 20:32:50.347709',NULL,NULL,0),(8,'8c9436b8-9983-11f1-bf03-50bbb5977f39',3,3,'CEREAL-FOREIGN','Foreign Matter in Rice','Foreign Matter','%',NULL,1.000000,NULL,1,'IS 4333 - Methods of test for cereals','Max 1% foreign matter per FSSAI',1,'2026-08-16 20:32:50.348345','2026-08-16 20:32:50.348345',NULL,NULL,0),(9,'8c945314-9983-11f1-bf03-50bbb5977f39',3,3,'CEREAL-DAMAGED','Damaged Grains in Rice','Damaged/Discoloured','%',NULL,5.000000,NULL,1,'IS 4333 - Methods of test for cereals','Max 5% damaged grains per FSSAI',1,'2026-08-16 20:32:50.349118','2026-08-16 20:32:50.349118',NULL,NULL,0),(10,'8c9468a4-9983-11f1-bf03-50bbb5977f39',3,4,'CEREAL-MOISTURE','Moisture in Wheat','Moisture','%',NULL,14.000000,NULL,1,'IS 4333 - Methods of test for cereals','Max 14% moisture for wheat per FSSAI Reg 2.3.1',1,'2026-08-16 20:32:50.349683','2026-08-16 20:32:50.349683',NULL,NULL,0),(11,'8c947a0f-9983-11f1-bf03-50bbb5977f39',3,4,'CEREAL-FOREIGN','Foreign Matter in Wheat','Foreign Matter','%',NULL,1.000000,NULL,1,'IS 4333 - Methods of test for cereals','Max 1% foreign matter per FSSAI',1,'2026-08-16 20:32:50.350145','2026-08-16 20:32:50.350145',NULL,NULL,0),(12,'8c948908-9983-11f1-bf03-50bbb5977f39',3,4,'CEREAL-DAMAGED','Damaged Grains in Wheat','Damaged/Discoloured','%',NULL,5.000000,NULL,1,'IS 4333 - Methods of test for cereals','Max 5% damaged grains per FSSAI',1,'2026-08-16 20:32:50.350524','2026-08-16 20:32:50.350524',NULL,NULL,0),(13,'8c94973f-9983-11f1-bf03-50bbb5977f39',3,11,'CEREAL-MOISTURE','Moisture in Jowar','Moisture','%',NULL,14.000000,NULL,1,'IS 4333 - Methods of test for cereals','Max 14% moisture per FSSAI standards',1,'2026-08-16 20:32:50.350901','2026-08-16 20:32:50.350901',NULL,NULL,0),(14,'8c94a4db-9983-11f1-bf03-50bbb5977f39',3,11,'CEREAL-FOREIGN','Foreign Matter in Jowar','Foreign Matter','%',NULL,1.000000,NULL,1,'IS 4333 - Methods of test for cereals','Max 1% foreign matter per FSSAI',1,'2026-08-16 20:32:50.351252','2026-08-16 20:32:50.351252',NULL,NULL,0),(15,'8c94b1a3-9983-11f1-bf03-50bbb5977f39',3,12,'CEREAL-MOISTURE','Moisture in Bajra','Moisture','%',NULL,14.000000,NULL,1,'IS 4333 - Methods of test for cereals','Max 14% moisture per FSSAI standards',1,'2026-08-16 20:32:50.351577','2026-08-16 20:32:50.351577',NULL,NULL,0),(16,'8c94be62-9983-11f1-bf03-50bbb5977f39',3,12,'CEREAL-FOREIGN','Foreign Matter in Bajra','Foreign Matter','%',NULL,1.000000,NULL,1,'IS 4333 - Methods of test for cereals','Max 1% foreign matter per FSSAI',1,'2026-08-16 20:32:50.351907','2026-08-16 20:32:50.351907',NULL,NULL,0),(17,'8c94d619-9983-11f1-bf03-50bbb5977f39',4,7,'SPICE-MOISTURE','Moisture in Turmeric','Moisture','%',NULL,10.000000,NULL,1,'IS 1797 - Methods of test for spices','Max 10% moisture for turmeric per FSSAI',1,'2026-08-16 20:32:50.352508','2026-08-16 20:32:50.352508',NULL,NULL,0),(18,'8c94e427-9983-11f1-bf03-50bbb5977f39',4,7,'SPICE-CURCUMIN','Curcumin Content','Curcumin','%',2.000000,NULL,NULL,1,'IS 1797 - Methods of test for spices','Min 2% curcumin for turmeric per FSSAI',1,'2026-08-16 20:32:50.352870','2026-08-16 20:32:50.352870',NULL,NULL,0),(19,'8c94f0c2-9983-11f1-bf03-50bbb5977f39',4,7,'SPICE-ASH','Total Ash in Turmeric','Total Ash','%',NULL,8.000000,NULL,1,'IS 1797 - Methods of test for spices','Max 8% total ash for turmeric per FSSAI',1,'2026-08-16 20:32:50.353196','2026-08-16 20:32:50.353196',NULL,NULL,0),(20,'8c94fd90-9983-11f1-bf03-50bbb5977f39',4,8,'SPICE-MOISTURE','Moisture in Chilli','Moisture','%',NULL,10.000000,NULL,1,'IS 1797 - Methods of test for spices','Max 10% moisture for chilli per FSSAI',1,'2026-08-16 20:32:50.353519','2026-08-16 20:32:50.353519',NULL,NULL,0),(21,'8c95129c-9983-11f1-bf03-50bbb5977f39',4,8,'SPICE-ASH','Total Ash in Chilli','Total Ash','%',NULL,8.000000,NULL,1,'IS 1797 - Methods of test for spices','Max 8% total ash for chilli per FSSAI',1,'2026-08-16 20:32:50.354039','2026-08-16 20:32:50.354039',NULL,NULL,0),(22,'8c95264f-9983-11f1-bf03-50bbb5977f39',4,8,'SPICE-ACID-INSOL-ASH','Acid Insoluble Ash in Chilli','Acid Insoluble Ash','%',NULL,1.500000,NULL,1,'IS 1797 - Methods of test for spices','Max 1.5% acid insoluble ash for chilli per FSSAI',1,'2026-08-16 20:32:50.354545','2026-08-16 20:32:50.354545',NULL,NULL,0),(23,'8c9538bc-9983-11f1-bf03-50bbb5977f39',4,15,'SPICE-MOISTURE','Moisture in Black Pepper','Moisture','%',NULL,12.000000,NULL,1,'IS 1797 - Methods of test for spices','Max 12% moisture for black pepper per FSSAI',1,'2026-08-16 20:32:50.355032','2026-08-16 20:32:50.355032',NULL,NULL,0),(24,'8c954a21-9983-11f1-bf03-50bbb5977f39',4,15,'SPICE-VOLATILE-OIL','Volatile Oil in Black Pepper','Volatile Oil','%',1.000000,NULL,NULL,1,'IS 1797 - Methods of test for spices','Min 1% volatile oil for black pepper per FSSAI',1,'2026-08-16 20:32:50.355440','2026-08-16 20:32:50.355440',NULL,NULL,0),(25,'8c955d17-9983-11f1-bf03-50bbb5977f39',4,15,'FOREIGN-MATTER','Foreign Matter in Black Pepper','Foreign Matter','%',NULL,1.000000,NULL,1,'IS 1797 - Methods of test for spices','Max 1% foreign matter for black pepper per FSSAI',1,'2026-08-16 20:32:50.355956','2026-08-16 20:32:50.355956',NULL,NULL,0),(26,'8c9577e7-9983-11f1-bf03-50bbb5977f39',5,9,'BEV-MOISTURE','Moisture in Tea','Moisture','%',NULL,7.000000,NULL,1,'IS 13854 - Methods of test for tea','Max 7% moisture in tea per FSSAI Reg 2.7.1',1,'2026-08-16 20:32:50.356646','2026-08-16 20:32:50.356646',NULL,NULL,0),(27,'8c9584de-9983-11f1-bf03-50bbb5977f39',5,9,'BEV-TOTAL-ASH','Total Ash in Tea','Total Ash','%',3.000000,8.000000,NULL,1,'IS 13854 - Methods of test for tea','Total ash 3-8% for tea per FSSAI Reg 2.7.1',1,'2026-08-16 20:32:50.356984','2026-08-16 20:32:50.356984',NULL,NULL,0),(28,'8c95914d-9983-11f1-bf03-50bbb5977f39',5,9,'BEV-CAFFEINE','Caffeine in Tea','Caffeine','%',1.000000,NULL,NULL,0,'IS 13854 - Methods of test for tea','Min 1% caffeine in tea per FSSAI (non-mandatory threshold)',1,'2026-08-16 20:32:50.357306','2026-08-16 20:32:50.357306',NULL,NULL,0),(29,'8c95b02a-9983-11f1-bf03-50bbb5977f39',6,10,'BEV-MOISTURE','Moisture in Coffee','Moisture','%',NULL,5.000000,NULL,1,'IS 13854 - Methods of test for coffee','Max 5% moisture in coffee per FSSAI Reg 2.7.2',1,'2026-08-16 20:32:50.358054','2026-08-16 20:32:50.358054',NULL,NULL,0),(30,'8c95c104-9983-11f1-bf03-50bbb5977f39',6,10,'BEV-TOTAL-ASH','Total Ash in Coffee','Total Ash','%',2.000000,5.000000,NULL,1,'IS 13854 - Methods of test for coffee','Total ash 2-5% for coffee per FSSAI Reg 2.7.2',1,'2026-08-16 20:32:50.358490','2026-08-16 20:32:50.358490',NULL,NULL,0),(31,'8c95d0bf-9983-11f1-bf03-50bbb5977f39',3,6,'CEREAL-MOISTURE','Moisture in Dal/Pulses','Moisture','%',NULL,14.000000,NULL,1,'IS 4333 - Methods of test for cereals','Max 14% moisture for pulses per FSSAI standards',1,'2026-08-16 20:32:50.358924','2026-08-16 20:32:50.358924',NULL,NULL,0),(32,'8c95dd92-9983-11f1-bf03-50bbb5977f39',3,6,'CEREAL-FOREIGN','Foreign Matter in Dal/Pulses','Foreign Matter','%',NULL,2.000000,NULL,1,'IS 4333 - Methods of test for cereals','Max 2% foreign matter for pulses per FSSAI',1,'2026-08-16 20:32:50.359258','2026-08-16 20:32:50.359258',NULL,NULL,0),(33,'8c95eb29-9983-11f1-bf03-50bbb5977f39',3,6,'CEREAL-DAMAGED','Damaged Grains in Dal','Damaged/Discoloured','%',NULL,5.000000,NULL,1,'IS 4333 - Methods of test for cereals','Max 5% damaged grains for pulses per FSSAI',1,'2026-08-16 20:32:50.359598','2026-08-16 20:32:50.359598',NULL,NULL,0),(34,'8c95ff3a-9983-11f1-bf03-50bbb5977f39',2,14,'CEREAL-MOISTURE','Moisture in Groundnut','Moisture','%',NULL,8.000000,NULL,1,'IS 548 - Methods for oilseeds testing','Max 8% moisture for groundnut per FSSAI standards',1,'2026-08-16 20:32:50.360063','2026-08-16 20:32:50.360063',NULL,NULL,0),(35,'8c962154-9983-11f1-bf03-50bbb5977f39',2,14,'FOREIGN-MATTER','Foreign Matter in Groundnut','Foreign Matter','%',NULL,2.000000,NULL,1,'IS 548 - Methods for oilseeds testing','Max 2% foreign matter for groundnut',1,'2026-08-16 20:32:50.360927','2026-08-16 20:32:50.360927',NULL,NULL,0);
/*!40000 ALTER TABLE `standard_requirements` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `mock_aadhaar_registry`
--

LOCK TABLES `mock_aadhaar_registry` WRITE;
/*!40000 ALTER TABLE `mock_aadhaar_registry` DISABLE KEYS */;
INSERT INTO `mock_aadhaar_registry` (`id`, `aadhaar_reference`, `masked_aadhaar`, `registered_mobile`, `person_name`, `date_of_birth`, `address`, `status`, `verification_status`, `created_at`, `updated_at`) VALUES (1,'AADHAR-REF-001','XXXX-XXXX-0001','9876543210','Rajesh Kumar Patel','1985-03-15','Village Bhopalpur, District Indore, Madhya Pradesh','ACTIVE','VERIFIED','2026-08-16 20:32:50.235982','2026-08-16 20:32:50.235982'),(2,'AADHAR-REF-002','XXXX-XXXX-0002','9876543211','Sunita Devi Yadav','1990-07-22','Village Rampur, District Lucknow, Uttar Pradesh','ACTIVE','VERIFIED','2026-08-16 20:32:50.235982','2026-08-16 20:32:50.235982'),(3,'AADHAR-REF-003','XXXX-XXXX-0003','9876543212','Amar Singh Rathore','1978-11-08','Village Kishangarh, District Ajmer, Rajasthan','ACTIVE','VERIFIED','2026-08-16 20:32:50.235982','2026-08-16 20:32:50.235982'),(4,'AADHAR-REF-004','XXXX-XXXX-0004','9876543213','Priya Sharma','1992-05-30','Village Mohali, District SAS Nagar, Punjab','ACTIVE','VERIFIED','2026-08-16 20:32:50.235982','2026-08-16 20:32:50.235982'),(5,'AADHAR-REF-005','XXXX-XXXX-0005','9876543214','Mohan Lal Verma','1982-09-12','Village Chhindwara, District Nagpur, Maharashtra','ACTIVE','VERIFIED','2026-08-16 20:32:50.235982','2026-08-16 20:32:50.235982'),(6,'AADHAR-REF-010','XXXX-XXXX-0010','9876543220','Vikram Singh Chauhan','1988-01-25','123 Collector Colony, Bhopal, Madhya Pradesh','ACTIVE','VERIFIED','2026-08-16 20:32:50.235982','2026-08-16 20:32:50.235982'),(7,'AADHAR-REF-011','XXXX-XXXX-0011','9876543221','Anita Deshmukh','1991-08-14','456 Officer Enclave, Nagpur, Maharashtra','ACTIVE','VERIFIED','2026-08-16 20:32:50.235982','2026-08-16 20:32:50.235982'),(8,'AADHAR-REF-012','XXXX-XXXX-0012','9876543222','Suresh Reddy','1985-04-19','789 Staff Quarters, Hyderabad, Telangana','ACTIVE','VERIFIED','2026-08-16 20:32:50.235982','2026-08-16 20:32:50.235982'),(9,'AADHAR-REF-020','XXXX-XXXX-0020','9876543230','Arvind Gupta','1980-06-15','Milk Colony, Anand, Gujarat','ACTIVE','VERIFIED','2026-08-16 20:32:50.235982','2026-08-16 20:32:50.235982'),(10,'AADHAR-REF-021','XXXX-XXXX-0021','9876543231','Deepak Joshi','1987-12-03','Oil Mill Road, Solapur, Maharashtra','ACTIVE','VERIFIED','2026-08-16 20:32:50.235982','2026-08-16 20:32:50.235982'),(11,'AADHAR-REF-030','XXXX-XXXX-0030','9876543240','Kavita Nair','1993-09-20','Rice Mill Area, Thanjavur, Tamil Nadu','ACTIVE','VERIFIED','2026-08-16 20:32:50.235982','2026-08-16 20:32:50.235982'),(12,'AADHAR-REF-031','XXXX-XXXX-0031','9876543241','Ramesh Bhatia','1986-02-28','Spice Market, Kochi, Kerala','ACTIVE','VERIFIED','2026-08-16 20:32:50.235982','2026-08-16 20:32:50.235982'),(13,'AADHAR-REF-040','XXXX-XXXX-0040','9876543250','Prakash Rao','1984-07-10','Tea Garden Road, Munnar, Kerala','ACTIVE','VERIFIED','2026-08-16 20:32:50.235982','2026-08-16 20:32:50.235982'),(14,'AADHAR-REF-041','XXXX-XXXX-0041','9876543251','Lakshmi Narayanan','1990-11-05','Coffee Estate, Chikmagalur, Karnataka','ACTIVE','VERIFIED','2026-08-16 20:32:50.235982','2026-08-16 20:32:50.235982'),(15,'AADHAR-REF-050','XXXX-XXXX-0050','9876543260','Manjit Kaur','1983-04-17','Wheat Farm, Ludhiana, Punjab','ACTIVE','VERIFIED','2026-08-16 20:32:50.235982','2026-08-16 20:32:50.235982'),(16,'AADHAR-REF-051','XXXX-XXXX-0051','9876543261','Gurpreet Singh','1979-08-29','Cotton Field, Bhatinda, Punjab','ACTIVE','VERIFIED','2026-08-16 20:32:50.235982','2026-08-16 20:32:50.235982'),(17,'AADHAR-REF-100','XXXX-XXXX-0100','9988776655','Amit Verma','1995-05-20','Retail Market, Connaught Place, New Delhi','ACTIVE','VERIFIED','2026-08-16 20:32:50.235982','2026-08-16 20:32:50.235982'),(18,'AADHAR-REF-101','XXXX-XXXX-0101','9988776656','Neha Gupta','1992-12-10','Shop No 5, Local Market, Mumbai, Maharashtra','ACTIVE','VERIFIED','2026-08-16 20:32:50.235982','2026-08-16 20:32:50.235982'),(19,'AADHAR-REF-200','XXXX-XXXX-0200','9977665544','Rohit Malhotra','1988-03-25','Factory Area, MIDC, Aurangabad, Maharashtra','ACTIVE','VERIFIED','2026-08-16 20:32:50.235982','2026-08-16 20:32:50.235982'),(20,'AADHAR-REF-201','XXXX-XXXX-0201','9977665545','Sneha Kapoor','1991-07-14','Industrial Zone, Peenya, Bangalore, Karnataka','ACTIVE','VERIFIED','2026-08-16 20:32:50.235982','2026-08-16 20:32:50.235982');
/*!40000 ALTER TABLE `mock_aadhaar_registry` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `mock_pf_registry`
--

LOCK TABLES `mock_pf_registry` WRITE;
/*!40000 ALTER TABLE `mock_pf_registry` DISABLE KEYS */;
INSERT INTO `mock_pf_registry` (`id`, `pf_reference`, `identity_reference`, `employee_name`, `organization_reference`, `designation`, `employment_status`, `registered_mobile`, `created_at`, `updated_at`) VALUES (1,'PF-AG-001','AADHAR-REF-010','Vikram Singh Chauhan','GOV-MP-001','Agriculture Officer','ACTIVE','9876543220','2026-08-16 20:32:50.237551','2026-08-16 20:32:50.237551'),(2,'PF-AG-002','AADHAR-REF-011','Anita Deshmukh','GOV-MH-001','Food Safety Officer','ACTIVE','9876543221','2026-08-16 20:32:50.237551','2026-08-16 20:32:50.237551'),(3,'PF-AG-003','AADHAR-REF-012','Suresh Reddy','GOV-TS-001','Quality Inspector','ACTIVE','9876543222','2026-08-16 20:32:50.237551','2026-08-16 20:32:50.237551'),(4,'PF-COL-001','AADHAR-REF-020','Arvind Gupta','ORG-COL-001','Collection Agent','ACTIVE','9876543230','2026-08-16 20:32:50.237551','2026-08-16 20:32:50.237551'),(5,'PF-COL-002','AADHAR-REF-021','Deepak Joshi','ORG-COL-002','Collection Agent','ACTIVE','9876543231','2026-08-16 20:32:50.237551','2026-08-16 20:32:50.237551'),(6,'PF-SUP-001','AADHAR-REF-030','Kavita Nair','ORG-SUP-001','Supplier Manager','ACTIVE','9876543240','2026-08-16 20:32:50.237551','2026-08-16 20:32:50.237551'),(7,'PF-SUP-002','AADHAR-REF-031','Ramesh Bhatia','ORG-SUP-002','Supplier Coordinator','ACTIVE','9876543241','2026-08-16 20:32:50.237551','2026-08-16 20:32:50.237551'),(8,'PF-MFG-001','AADHAR-REF-200','Rohit Malhotra','ORG-MFG-001','Production Manager','ACTIVE','9977665544','2026-08-16 20:32:50.237551','2026-08-16 20:32:50.237551'),(9,'PF-MFG-002','AADHAR-REF-201','Sneha Kapoor','ORG-MFG-002','Quality Lead','ACTIVE','9977665545','2026-08-16 20:32:50.237551','2026-08-16 20:32:50.237551'),(10,'PF-DIST-001','AADHAR-REF-040','Prakash Rao','ORG-DIST-001','Distribution Manager','ACTIVE','9876543250','2026-08-16 20:32:50.237551','2026-08-16 20:32:50.237551'),(11,'PF-DIST-002','AADHAR-REF-041','Lakshmi Narayanan','ORG-DIST-002','Logistics Coordinator','ACTIVE','9876543251','2026-08-16 20:32:50.237551','2026-08-16 20:32:50.237551');
/*!40000 ALTER TABLE `mock_pf_registry` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping data for table `mock_government_employees`
--

LOCK TABLES `mock_government_employees` WRITE;
/*!40000 ALTER TABLE `mock_government_employees` DISABLE KEYS */;
INSERT INTO `mock_government_employees` (`id`, `employee_reference`, `pf_reference`, `identity_reference`, `department`, `designation`, `jurisdiction`, `active`, `created_at`, `updated_at`) VALUES (1,'GOV-EMP-001','PF-AG-001','AADHAR-REF-010','Department of Agriculture','Agriculture Officer','Madhya Pradesh',1,'2026-08-16 20:32:50.238801','2026-08-16 20:32:50.238801'),(2,'GOV-EMP-002','PF-AG-002','AADHAR-REF-011','Food Safety Department','Food Safety Officer','Maharashtra',1,'2026-08-16 20:32:50.238801','2026-08-16 20:32:50.238801'),(3,'GOV-EMP-003','PF-AG-003','AADHAR-REF-012','Quality Control','Quality Inspector','Telangana',1,'2026-08-16 20:32:50.238801','2026-08-16 20:32:50.238801');
/*!40000 ALTER TABLE `mock_government_employees` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed
