BEGIN;

UPDATE "Notice" AS notice
SET "description" = copy.description
FROM (VALUES
  ('manager', 'New Year celebration', $notice$Date and venue
28 December 2026, Tower S1, third floor

Join your colleagues for a New Year celebration as we close out the year and look ahead to 2027. Take the opportunity to catch up with your team and meet colleagues from across the office.$notice$),
  ('manager', 'Complete the React.js course', $notice$Completion deadline
26 December 2026

Please complete the React.js course by the deadline. Review your progress and set aside time for any outstanding modules, exercises, or assessments.

Once you finish, check your course dashboard to confirm that it shows the course as complete.$notice$),
  ('manager', 'Join the DX Town Hall', $notice$Date and venue
23 December 2026, Tower S1, ground floor

Please join colleagues at the DX Town Hall. It's an opportunity to hear updates and ask questions about work that affects your team.

If you have a question or topic you'd like to raise, make a note of it before the session.$notice$),
  ('general', 'Register for the DXpress 6.0 hackathon', $notice$Registration deadline
Register before 30 January 2027

DXpress 6.0 is a hackathon focused on building solutions with multiple AI agents. If you're interested in participating, look for the DXpress 6.0 registration announcement and submit your registration before the deadline.

As you prepare, pick a problem with a clear outcome and think about which tasks different agents could handle and how they would work together.$notice$),
  ('general', 'Earn 1,000 WPC coins with AWS Developer certification', $notice$Certification deadline
Complete the certification before 31 January 2027

Employees who complete the AWS Developer certification before the deadline can earn 1,000 WPC coins.

Review the exam objectives, plan time for practice, and allow enough time to schedule and complete the exam. Keep your certification confirmation for your records.$notice$),
  ('general', 'Complete mandatory PSH annual certification', $notice$Mandatory completion deadline
Complete the certification before 10 January 2027

Please complete your annual Prevention of Sexual Harassment (PSH) certification. The training covers workplace conduct and how to raise concerns.

Allow time for any required assessment and confirm that your completion is recorded in the learning portal.$notice$),
  ('general', 'Visit the food festival', $notice$Dates and venue
25 and 26 December 2026, Tower S1, fourth floor

The food festival runs over two days. Visit with colleagues on either date and take a break to explore what's available.

If you have a food allergy or dietary restriction, confirm the ingredients with the vendor before ordering.$notice$)
) AS copy(section, title, description)
WHERE notice."section" = copy.section AND notice."title" = copy.title;

COMMIT;
