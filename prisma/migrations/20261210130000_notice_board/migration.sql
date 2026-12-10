BEGIN;

CREATE TABLE "Notice" (
  "id" SERIAL PRIMARY KEY,
  "title" TEXT NOT NULL,
  "description" TEXT NOT NULL,
  "priority" TEXT NOT NULL DEFAULT 'medium' CHECK ("priority" IN ('low', 'medium', 'high')),
  "section" TEXT NOT NULL DEFAULT 'manager' CHECK ("section" IN ('manager', 'general'))
);

INSERT INTO "Notice" ("title", "description", "priority", "section") VALUES
  ('New Year celebration', 'Join your colleagues for the New Year celebration on 28 December 2026 at Tower S1, third floor.', 'low', 'manager'),
  ('Complete the React.js course', 'Finish the React.js course by 26 December 2026. Set aside time for any remaining modules and exercises before the deadline.', 'high', 'manager'),
  ('Join the DX Town Hall', 'Attend the DX Town Hall on 23 December 2026 at Tower S1, ground floor. Bring any questions you would like to raise during the session.', 'medium', 'manager'),
  ('Register for the DXpress 6.0 hackathon', 'Register before 30 January 2027 to take part in DXpress 6.0, a multi-agent hackathon. Start thinking about a problem you could solve with multiple agents working together.', 'medium', 'general'),
  ('Earn 1,000 WPC coins with AWS Developer certification', 'Complete the AWS Developer certification before 31 January 2027 to earn 1,000 WPC coins. Plan time to prepare for the exam ahead of the deadline.', 'medium', 'general'),
  ('Complete mandatory PSH annual certification', 'Complete your annual Prevention of Sexual Harassment (PSH) certification before 10 January 2027. This training is mandatory.', 'high', 'general'),
  ('Visit the food festival', 'Visit the food festival on 25 and 26 December 2026 at Tower S1, fourth floor.', 'low', 'general');

COMMIT;
