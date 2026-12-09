CREATE TABLE "EmployeeProfile" (
    "username" TEXT NOT NULL,
    "joinedOn" DATE NOT NULL,
    "jobTitle" TEXT NOT NULL,
    "department" TEXT NOT NULL,
    "location" TEXT NOT NULL,
    CONSTRAINT "EmployeeProfile_pkey" PRIMARY KEY ("username"),
    CONSTRAINT "EmployeeProfile_username_fkey" FOREIGN KEY ("username") REFERENCES "User"("username") ON DELETE CASCADE ON UPDATE CASCADE
);
