CREATE TABLE "OnboardingCompletion" (
    "username" TEXT NOT NULL,
    "step" TEXT NOT NULL,

    PRIMARY KEY ("username", "step")
);
