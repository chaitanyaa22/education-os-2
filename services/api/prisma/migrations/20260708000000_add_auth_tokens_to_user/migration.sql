-- Add auth token columns to User table for email verification, password reset, and invite flows
ALTER TABLE "User" ADD COLUMN "emailVerified" TIMESTAMP,
ADD COLUMN "lastLoginAt" TIMESTAMP,
ADD COLUMN "inviteToken" VARCHAR(255) UNIQUE,
ADD COLUMN "inviteTokenExpiry" TIMESTAMP,
ADD COLUMN "resetToken" VARCHAR(255) UNIQUE,
ADD COLUMN "resetTokenExpiry" TIMESTAMP;
