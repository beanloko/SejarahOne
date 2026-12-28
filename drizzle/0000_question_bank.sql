CREATE TABLE teacher_roles (
  user_id TEXT PRIMARY KEY NOT NULL,
  role TEXT NOT NULL CHECK(role IN ('admin','teacher')),
  created_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE TABLE teacher_invites (
  code_hash TEXT PRIMARY KEY NOT NULL,
  created_at INTEGER NOT NULL,
  expires_at INTEGER NOT NULL,
  used_by TEXT
);
--> statement-breakpoint
CREATE TABLE questions (
  id TEXT PRIMARY KEY NOT NULL,
  created_by TEXT NOT NULL,
  chapter_id TEXT NOT NULL,
  level INTEGER NOT NULL CHECK(level BETWEEN 1 AND 5),
  curriculum TEXT NOT NULL CHECK(curriculum IN ('KSSM','KP2027')),
  subtopic TEXT NOT NULL,
  scope TEXT NOT NULL CHECK(scope IN ('practice','exam','both')),
  exam_set INTEGER,
  kind TEXT NOT NULL CHECK(kind IN ('mcq','structured')),
  prompt TEXT NOT NULL,
  options_json TEXT NOT NULL DEFAULT '[]',
  correct_index INTEGER,
  model_answer TEXT NOT NULL,
  explanation TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
--> statement-breakpoint
CREATE INDEX questions_lookup ON questions(status,level,curriculum,chapter_id,scope,exam_set);
--> statement-breakpoint
CREATE INDEX questions_teacher ON questions(created_by,created_at);
--> statement-breakpoint
CREATE TABLE app_settings (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL
);
