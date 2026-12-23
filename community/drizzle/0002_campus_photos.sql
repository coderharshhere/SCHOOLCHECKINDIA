CREATE TABLE campus_photos (
  id TEXT PRIMARY KEY,
  school TEXT NOT NULL,
  author TEXT NOT NULL REFERENCES members(uid),
  object_key TEXT NOT NULL UNIQUE,
  caption TEXT NOT NULL,
  undertaking TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected','hidden')),
  created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed TEXT
);
--> statement-breakpoint
CREATE INDEX campus_gallery ON campus_photos(school,status,created DESC);
--> statement-breakpoint
CREATE INDEX campus_submissions ON campus_photos(author,created DESC);
--> statement-breakpoint
CREATE INDEX campus_queue ON campus_photos(status,created DESC);
