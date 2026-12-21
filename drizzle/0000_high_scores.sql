CREATE TABLE high_scores (
  id INTEGER PRIMARY KEY,
  run TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 16),
  score INTEGER NOT NULL CHECK(score > 0 AND score % 10 = 0),
  posted TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ','now'))
);
--> statement-breakpoint
CREATE INDEX high_scores_order ON high_scores(score DESC, posted ASC, id ASC);
--> statement-breakpoint
CREATE INDEX high_scores_date ON high_scores(posted);
