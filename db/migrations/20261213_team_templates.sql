-- Private main-site style templates. No club names, players, roster data or free text.
CREATE TABLE IF NOT EXISTS commerce_team_templates (
 id TEXT PRIMARY KEY, owner_email TEXT NOT NULL CHECK(owner_email=lower(trim(owner_email))),
 sport TEXT NOT NULL CHECK(sport IN('football','cricket','rugby','basketball','volleyball')),
 primary_colour TEXT NOT NULL CHECK(primary_colour IN('navy','oxblood','cream','forest','black','gold','sky','white')),
 secondary_colour TEXT NOT NULL CHECK(secondary_colour IN('navy','oxblood','cream','forest','black','gold','sky','white')),
 pattern TEXT NOT NULL CHECK(pattern IN('plain','vertical','hoops','chevron')),
 quantity INTEGER NOT NULL CHECK(quantity BETWEEN 1 AND 10000), created_at TEXT NOT NULL,
 UNIQUE(owner_email,sport,primary_colour,secondary_colour,pattern,quantity)
);
CREATE INDEX IF NOT EXISTS commerce_team_templates_owner ON commerce_team_templates(owner_email,created_at,id);
