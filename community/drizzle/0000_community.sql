CREATE TABLE members (
  uid TEXT PRIMARY KEY, email TEXT NOT NULL, blocked INTEGER NOT NULL DEFAULT 0 CHECK(blocked IN (0,1)),
  joined TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE TABLE records (
  id TEXT PRIMARY KEY, school TEXT NOT NULL, author TEXT NOT NULL REFERENCES members(uid),
  category TEXT NOT NULL, title TEXT NOT NULL, detail TEXT NOT NULL, file TEXT, mime TEXT,
  private INTEGER NOT NULL CHECK(private IN (0,1)), undertaking TEXT NOT NULL,
  created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  objection TEXT, representative TEXT, objected TEXT, response_file TEXT, response_mime TEXT,
  decision TEXT CHECK(decision IN ('accepted','rejected','hidden')), reason TEXT, decided TEXT
);
--> statement-breakpoint
CREATE INDEX school_records ON records(school, created);
--> statement-breakpoint
CREATE TABLE votes (
  record TEXT NOT NULL REFERENCES records(id), voter TEXT NOT NULL REFERENCES members(uid),
  support INTEGER NOT NULL CHECK(support IN (0,1)), updated TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(record, voter)
);
--> statement-breakpoint
CREATE TABLE claims (
  id TEXT PRIMARY KEY, school TEXT NOT NULL, applicant TEXT NOT NULL REFERENCES members(uid),
  role TEXT NOT NULL, proof TEXT NOT NULL, mime TEXT NOT NULL, undertaking TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected','revoked')),
  created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, UNIQUE(school,applicant)
);
--> statement-breakpoint
CREATE TABLE ratings (
  school TEXT NOT NULL, voter TEXT NOT NULL REFERENCES members(uid), stars INTEGER NOT NULL CHECK(stars BETWEEN 1 AND 5),
  PRIMARY KEY(school,voter)
);
--> statement-breakpoint
CREATE TABLE audit (
  id INTEGER PRIMARY KEY, actor TEXT NOT NULL, action TEXT NOT NULL, target TEXT NOT NULL,
  note TEXT NOT NULL, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
--> statement-breakpoint
CREATE INDEX audit_limits ON audit(actor,created);
--> statement-breakpoint
CREATE TABLE changes (
  school TEXT PRIMARY KEY, payload TEXT, trashed INTEGER NOT NULL DEFAULT 0
);
--> statement-breakpoint
CREATE TABLE flags (
  record TEXT NOT NULL REFERENCES records(id), reporter TEXT NOT NULL REFERENCES members(uid),
  note TEXT NOT NULL, created TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(record,reporter)
);
--> statement-breakpoint
CREATE VIEW tally AS
  SELECT v.record, count(*) AS total, sum(v.support) AS yes
  FROM votes v JOIN members m ON v.voter=m.uid JOIN records r ON r.id=v.record
  WHERE m.blocked=0 AND v.voter<>r.author AND NOT EXISTS (
    SELECT 1 FROM claims c WHERE c.school=r.school AND c.applicant=v.voter AND c.status='approved'
  ) GROUP BY v.record;
--> statement-breakpoint
CREATE VIEW review AS
  SELECT r.*, coalesce(t.total,0) AS total, coalesce(t.yes,0) AS yes,
    CASE WHEN r.decision IS NOT NULL THEN r.decision
      WHEN r.private=1 THEN 'confidential'
      WHEN r.objection IS NOT NULL THEN 'disputed'
      WHEN t.total>=3 AND t.yes*3>=t.total*2 THEN 'supported'
      ELSE 'open' END AS stage
  FROM records r LEFT JOIN tally t ON t.record=r.id;
