-- Mouvement des Libertariens — MySQL 8 / MariaDB schema
-- Import once with phpMyAdmin (Site Tools > MySQL > phpMyAdmin > Import)
-- or over SSH:  php api/cli/install.php

SET NAMES utf8mb4;

CREATE TABLE users (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(190) NOT NULL,
  username VARCHAR(40) NOT NULL,
  first_name VARCHAR(80) NOT NULL,
  last_name VARCHAR(80) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  intro TEXT NULL,
  certification CHAR(2) NOT NULL DEFAULT 'SM',
  is_admin TINYINT(1) NOT NULL DEFAULT 0,
  profile_public TINYINT(1) NOT NULL DEFAULT 1,
  wants_pp TINYINT(1) NOT NULL DEFAULT 0,
  reset_token_hash CHAR(64) NULL,
  reset_expires_at DATETIME NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY users_email (email),
  UNIQUE KEY users_username (username),
  KEY users_reset (reset_token_hash)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE sessions (
  id CHAR(64) PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  created_at DATETIME NOT NULL,
  expires_at DATETIME NOT NULL,
  KEY sessions_user (user_id),
  CONSTRAINT sessions_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE levels (
  user_id INT UNSIGNED NOT NULL,
  domain CHAR(2) NOT NULL,
  level VARCHAR(8) NOT NULL DEFAULT 'beginner',
  updated_at DATETIME NOT NULL,
  PRIMARY KEY (user_id, domain),
  CONSTRAINT levels_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE settings (
  id TINYINT UNSIGNED PRIMARY KEY,
  tries_permitted INT NOT NULL DEFAULT 2,
  try_length_days INT NOT NULL DEFAULT 7,
  cycle_length_days INT NOT NULL DEFAULT 30,
  questions_per_attempt INT NOT NULL DEFAULT 20,
  time_limit_minutes INT NOT NULL DEFAULT 30,
  low_threshold INT NOT NULL DEFAULT 90,
  mid_threshold INT NOT NULL DEFAULT 80,
  high_threshold INT NOT NULL DEFAULT 70,
  sa_open TINYINT(1) NOT NULL DEFAULT 0,
  wiki_open TINYINT(1) NOT NULL DEFAULT 0, -- the wiki is public (Gestion > Wiki)
  image_blur_top INT NOT NULL DEFAULT 55,
  image_blur_bottom INT NOT NULL DEFAULT 100,
  intro TEXT NULL,
  welcome_start VARCHAR(120) NULL,
  welcome_end VARCHAR(120) NULL,
  updated_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE questions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  domain CHAR(2) NOT NULL,
  level CHAR(2) NOT NULL,
  difficulty VARCHAR(4) NOT NULL,
  content TEXT NOT NULL,
  image_url VARCHAR(2048) NULL,
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  KEY questions_pool (domain, level, active)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE answers (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  question_id INT UNSIGNED NOT NULL,
  content TEXT NOT NULL,
  points INT NOT NULL DEFAULT 0,
  position INT NOT NULL DEFAULT 0,
  KEY answers_question (question_id),
  CONSTRAINT answers_question_fk FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE attempts (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  user_id INT UNSIGNED NOT NULL,
  domain CHAR(2) NOT NULL,
  level CHAR(2) NOT NULL,
  question_ids TEXT NOT NULL,
  started_at DATETIME NOT NULL,
  deadline_at DATETIME NOT NULL,
  finished_at DATETIME NULL,
  avg_low DECIMAL(6,2) NULL,
  avg_mid DECIMAL(6,2) NULL,
  avg_high DECIMAL(6,2) NULL,
  passed TINYINT(1) NULL,
  KEY attempts_user (user_id, domain, level, started_at),
  CONSTRAINT attempts_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE attempt_answers (
  attempt_id INT UNSIGNED NOT NULL,
  question_id INT UNSIGNED NOT NULL,
  answer_id INT UNSIGNED NOT NULL,
  revealed TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (attempt_id, question_id),
  CONSTRAINT attempt_answers_attempt_fk FOREIGN KEY (attempt_id) REFERENCES attempts(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE account_requests (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  email VARCHAR(190) NOT NULL,
  first_name VARCHAR(80) NOT NULL,
  last_name VARCHAR(80) NOT NULL,
  motivations TEXT NOT NULL,
  referrer_id INT UNSIGNED NULL,
  status VARCHAR(12) NOT NULL DEFAULT 'unverified',
  email_token_hash CHAR(64) NULL,
  email_token_expires_at DATETIME NULL,
  signup_token_hash CHAR(64) NULL,
  signup_token_expires_at DATETIME NULL,
  user_id INT UNSIGNED NULL,
  submitted_at DATETIME NULL,
  decided_at DATETIME NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY requests_email (email),
  KEY requests_status (status),
  KEY requests_email_token (email_token_hash),
  KEY requests_signup_token (signup_token_hash),
  CONSTRAINT requests_referrer_fk FOREIGN KEY (referrer_id) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT requests_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE request_events (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  request_id INT UNSIGNED NOT NULL,
  user_id INT UNSIGNED NULL,
  action VARCHAR(12) NOT NULL,
  created_at DATETIME NOT NULL,
  KEY events_request (request_id),
  CONSTRAINT events_request_fk FOREIGN KEY (request_id) REFERENCES account_requests(id) ON DELETE CASCADE,
  CONSTRAINT events_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- The question sent to an applicant (out) and their answers by email (in). body: the whole text received.
-- message_hash: SHA-256 of the Message-ID, to match an answer with its question and to add it only once.
CREATE TABLE request_messages (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  request_id INT UNSIGNED NOT NULL,
  direction VARCHAR(3) NOT NULL,
  user_id INT UNSIGNED NULL,
  email VARCHAR(190) NOT NULL,
  message_hash CHAR(64) NOT NULL,
  body MEDIUMTEXT NOT NULL,
  created_at DATETIME NOT NULL,
  UNIQUE KEY messages_hash (message_hash),
  KEY messages_request (request_id),
  CONSTRAINT messages_request_fk FOREIGN KEY (request_id) REFERENCES account_requests(id) ON DELETE CASCADE,
  CONSTRAINT messages_user_fk FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE posts (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  author_id INT UNSIGNED NULL,
  title VARCHAR(200) NOT NULL,
  slug VARCHAR(220) NOT NULL,
  body MEDIUMTEXT NOT NULL,
  title_en VARCHAR(200) NULL, -- the English version, at /en/blog/{slug}: none until both are written
  body_en MEDIUMTEXT NULL,
  cover_url VARCHAR(500) NULL,
  published TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY posts_slug (slug),
  CONSTRAINT posts_author_fk FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- The links of two pages, by `section`: « Liens » (liens) and « Boutique » (boutique), each with its own order.
CREATE TABLE resources (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  section VARCHAR(20) NOT NULL DEFAULT 'liens',
  created_by INT UNSIGNED NULL,
  title VARCHAR(200) NOT NULL,
  url VARCHAR(500) NOT NULL,
  description TEXT NULL,
  title_en VARCHAR(200) NULL, -- without a translation, the French text shows on the English page
  description_en TEXT NULL,
  image_url VARCHAR(255) NULL,
  position INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  CONSTRAINT resources_user_fk FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE throttle (
  k CHAR(64) PRIMARY KEY,
  hits INT NOT NULL,
  window_start DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO settings (id, intro, welcome_start, welcome_end, updated_at)
VALUES (1, 'Validez les questionnaires « Droit Naturel » et « École Autrichienne » pour devenir membre certifié du mouvement.', 'Bienvenue', ' !', NOW());

-- Wiki: pages, their images (in display order) and their handles (links to other pages, drawn around the page).
CREATE TABLE wiki_pages (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  author_id INT UNSIGNED NULL,
  title VARCHAR(200) NOT NULL,
  keyword VARCHAR(80) NULL,
  slug VARCHAR(220) NOT NULL,
  body MEDIUMTEXT NOT NULL,
  published TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY wiki_pages_slug (slug),
  CONSTRAINT wiki_pages_author_fk FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE wiki_images (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  page_id INT UNSIGNED NOT NULL,
  url VARCHAR(500) NOT NULL,
  caption VARCHAR(200) NULL,
  position INT NOT NULL DEFAULT 0,
  KEY wiki_images_page (page_id),
  CONSTRAINT wiki_images_page_fk FOREIGN KEY (page_id) REFERENCES wiki_pages(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE wiki_handles (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  page_id INT UNSIGNED NOT NULL,
  target_id INT UNSIGNED NOT NULL,
  side VARCHAR(6) NOT NULL,
  position INT NOT NULL DEFAULT 0,
  KEY wiki_handles_page (page_id),
  KEY wiki_handles_target (target_id),
  CONSTRAINT wiki_handles_page_fk FOREIGN KEY (page_id) REFERENCES wiki_pages(id) ON DELETE CASCADE,
  CONSTRAINT wiki_handles_target_fk FOREIGN KEY (target_id) REFERENCES wiki_pages(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Conversation quizzes ("flows", e.g. « Taxer, c'est voler ? »): the whole script as one JSON document,
-- the address of the page that shows it, whether visitors see it, and every saved version (so an earlier one can be brought back).
CREATE TABLE flows (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  slug VARCHAR(64) NOT NULL,
  title VARCHAR(200) NOT NULL,
  url VARCHAR(300) NOT NULL,
  published TINYINT(1) NOT NULL DEFAULT 1,
  published_at DATETIME NULL,
  config MEDIUMTEXT NOT NULL,
  updated_at DATETIME NOT NULL,
  UNIQUE KEY flows_slug (slug)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE flow_revisions (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  flow_id INT UNSIGNED NOT NULL,
  author_id INT UNSIGNED NULL,
  note VARCHAR(200) NULL,
  config MEDIUMTEXT NOT NULL,
  created_at DATETIME NOT NULL,
  KEY flow_revisions_flow (flow_id),
  CONSTRAINT flow_revisions_flow_fk FOREIGN KEY (flow_id) REFERENCES flows(id) ON DELETE CASCADE,
  CONSTRAINT flow_revisions_author_fk FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- « Mèmes Libres »: a public gallery of images, grouped in albums (usually one per uploaded folder).
-- `hash` identifies the file as it was sent, so that sending a folder again skips the images already there.
CREATE TABLE meme_albums (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(120) NOT NULL,
  name_en VARCHAR(120) NULL,
  created_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE memes (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  album_id INT UNSIGNED NULL,
  author_id INT UNSIGNED NULL,
  title VARCHAR(200) NOT NULL,
  description VARCHAR(2000) NOT NULL DEFAULT '',
  url VARCHAR(200) NOT NULL,
  thumb_url VARCHAR(200) NOT NULL,
  width INT NOT NULL,
  height INT NOT NULL,
  hash CHAR(40) NOT NULL,
  position INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL,
  UNIQUE KEY memes_hash (hash),
  KEY memes_album (album_id),
  CONSTRAINT memes_album_fk FOREIGN KEY (album_id) REFERENCES meme_albums(id) ON DELETE SET NULL,
  CONSTRAINT memes_author_fk FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- « Bibliothèque »: the public list of books.
CREATE TABLE books (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  created_by INT UNSIGNED NULL,
  title VARCHAR(300) NOT NULL,
  subtitle VARCHAR(300) NOT NULL DEFAULT '',
  author VARCHAR(300) NOT NULL DEFAULT '',
  tags VARCHAR(500) NOT NULL DEFAULT '', -- « Catégorie »: "_Hoppe, Économie" (category is the section of the page)
  lang CHAR(2) NOT NULL,
  category VARCHAR(20) NOT NULL,
  url VARCHAR(500) NULL,
  cover_url VARCHAR(255) NULL,
  position INT NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  CONSTRAINT books_user_fk FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Markdown texts shown on some pages (see Books::TEXTS).
CREATE TABLE page_texts (
  name VARCHAR(40) PRIMARY KEY,
  body MEDIUMTEXT NOT NULL,
  updated_at DATETIME NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
