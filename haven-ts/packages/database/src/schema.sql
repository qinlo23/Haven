-- SQLite baseline from haven-python/src/haven/storage/models.py
CREATE TABLE IF NOT EXISTS audit_logs (
	audit_id CHAR(32) NOT NULL,
	subject_key VARCHAR(64),
	event_type VARCHAR(50) NOT NULL,
	event_summary VARCHAR(500) NOT NULL,
	rule_version VARCHAR(20),
	created_at DATETIME NOT NULL,
	PRIMARY KEY (audit_id)
);

CREATE INDEX IF NOT EXISTS ix_audit_logs_subject_key ON audit_logs (subject_key);

CREATE TABLE IF NOT EXISTS blood_pressure_records (
	record_id CHAR(32) NOT NULL,
	user_id VARCHAR(64) NOT NULL,
	systolic INTEGER NOT NULL,
	diastolic INTEGER NOT NULL,
	measured_at DATETIME NOT NULL,
	source VARCHAR(20) NOT NULL,
	is_abnormal BOOLEAN,
	notes TEXT,
	created_at DATETIME NOT NULL,
	PRIMARY KEY (record_id)
);

CREATE INDEX IF NOT EXISTS ix_blood_pressure_records_measured_at ON blood_pressure_records (measured_at);

CREATE INDEX IF NOT EXISTS ix_blood_pressure_records_user_id ON blood_pressure_records (user_id);

CREATE TABLE IF NOT EXISTS bp_pending_confirmations (
	user_id VARCHAR(64) NOT NULL,
	systolic INTEGER NOT NULL,
	diastolic INTEGER NOT NULL,
	measured_at DATETIME NOT NULL,
	prompt_text VARCHAR(500) NOT NULL,
	expires_at DATETIME NOT NULL,
	created_at DATETIME NOT NULL,
	PRIMARY KEY (user_id)
);

CREATE TABLE IF NOT EXISTS consent_records (
	consent_id CHAR(32) NOT NULL,
	user_id VARCHAR(64) NOT NULL,
	policy_version VARCHAR(20) NOT NULL,
	scope VARCHAR(200) NOT NULL,
	consented_at DATETIME NOT NULL,
	PRIMARY KEY (consent_id)
);

CREATE INDEX IF NOT EXISTS ix_consent_records_user_id ON consent_records (user_id);

CREATE TABLE IF NOT EXISTS disease_records (
	disease_id CHAR(32) NOT NULL,
	user_id VARCHAR(64) NOT NULL,
	disease_name VARCHAR(100) NOT NULL,
	diagnosed_date DATE NOT NULL,
	severity VARCHAR(20),
	status VARCHAR(20) NOT NULL,
	notes TEXT,
	created_at DATETIME NOT NULL,
	PRIMARY KEY (disease_id)
);

CREATE INDEX IF NOT EXISTS ix_disease_records_user_id ON disease_records (user_id);

CREATE TABLE IF NOT EXISTS health_profiles (
	profile_id CHAR(32) NOT NULL,
	user_id VARCHAR(64) NOT NULL,
	nickname VARCHAR(20),
	gender VARCHAR(10) NOT NULL,
	birth_date DATE NOT NULL,
	height_cm FLOAT,
	weight_kg FLOAT,
	created_at DATETIME NOT NULL,
	updated_at DATETIME NOT NULL,
	PRIMARY KEY (profile_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS ix_health_profiles_user_id ON health_profiles (user_id);

CREATE TABLE IF NOT EXISTS onboarding_drafts (
	user_id VARCHAR(64) NOT NULL,
	nickname VARCHAR(20),
	gender VARCHAR(10),
	birth_date DATE,
	height_cm FLOAT,
	weight_kg FLOAT,
	disease_name VARCHAR(100),
	diagnosed_date DATE,
	next_field VARCHAR(20),
	updated_at DATETIME NOT NULL,
	PRIMARY KEY (user_id)
);
