-- Only the live snapshot is visible on reader routes.
CREATE TABLE school_posts (
  id TEXT PRIMARY KEY,
  draft TEXT NOT NULL,
  live TEXT,
  revision INTEGER NOT NULL DEFAULT 1,
  live_revision INTEGER,
  published TEXT,
  revised TEXT,
  updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX posts_by_publication ON school_posts(published DESC) WHERE live IS NOT NULL;
--> statement-breakpoint
CREATE INDEX posts_by_edit ON school_posts(updated DESC);
