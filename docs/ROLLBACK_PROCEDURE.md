# BuuPass — Rollback Procedure

This document describes how to roll back the BuuPass application to a previous
version in case of a production incident.

## 1. Rollback Triggers

Consider rolling back if any of the following occur after a deployment:

- Production build fails or deployment errors
- Critical errors in production (500 errors on key endpoints)
- Database migration failures
- Data corruption or inconsistency
- Security vulnerability discovered in deployed code

## 2. Application Rollback (Vercel)

If deploying via Vercel:

1. Go to the Vercel dashboard for your project.
2. Navigate to the **Deployments** tab.
3. Find the previous known-good deployment.
4. Click **"..."** (more options) → **Promote to Production**.
5. Verify the application is healthy via `/api/v1/health`.

Alternatively, revert the Git commit and redeploy:

```bash
# Revert the last commit (creates a new commit that undoes the changes)
git revert <commit-hash>
git push origin main
# Vercel will automatically redeploy
```

## 3. Database Rollback

Database migrations in BuuPass are designed to be additive and idempotent.
There is no automated "down" migration. To roll back database changes:

### Option A: Restore from Backup (Recommended)

1. Stop the application.
2. Restore the database file from the most recent backup.
3. Verify data integrity.
4. Start the application with the previous code version.

### Option B: Manual Data Correction

If only specific data is affected:

1. Identify the affected records.
2. Manually update or delete them using SQL.
3. Verify consistency of related records (bookings, payments, seats).

### Option C: Migration Rollback (Not Supported)

The migration system does not support automatic "down" migrations. To revert
a schema change, you would need to:

1. Write a SQL script that reverses the schema changes.
2. Execute it manually against the database.
3. Update `PRAGMA user_version` to the previous version.

**Warning:** Manual schema changes can cause data loss. Always back up first.

## 3. Environment Variable Rollback

If environment variables were changed incorrectly:

1. Revert environment variables to previous values in your hosting dashboard.
2. Redeploy the application.
3. Verify the application is healthy.

## 4. Rollback Verification

After rolling back, verify:

1. Application health:
   ```bash
   curl https://your-domain.com/api/v1/health
   ```
   Expected: `{"status":"ok",...}`

2. Core user flows work:
   - Bus search returns results
   - Booking creation works
   - Authentication (OTP request/verify) works
   - Admin login works

3. Database connectivity is intact.

## 5. Post-Rollback Actions

1. Investigate the root cause of the incident.
2. Create a fix and test it in a staging environment.
3. Deploy the fix after verification.
4. Update documentation if needed.
5. Conduct a post-incident review.

## 6. Emergency Contacts

- Platform administrator: [ADMIN_EMAIL]
- Database administrator: [Contact]
- Security contact: [Contact]
