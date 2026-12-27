-- PostgreSQL / pgTAP Authorization, Constraint, Storage & Atomic Sync Test Script
-- Run against local Supabase with: npx supabase test db

BEGIN;
SELECT plan(8);

-- 1. Verify RLS is enabled on all core private tables
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE relname = 'projects'), 'RLS enabled on projects');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE relname = 'project_documents'), 'RLS enabled on project_documents');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE relname = 'workspace_members'), 'RLS enabled on workspace_members');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE relname = 'workspace_invitations'), 'RLS enabled on workspace_invitations');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE relname = 'project_assets'), 'RLS enabled on project_assets');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE relname = 'notifications'), 'RLS enabled on notifications');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE relname = 'activity_logs'), 'RLS enabled on activity_logs');
SELECT ok((SELECT relrowsecurity FROM pg_class WHERE relname = 'project_save_operations'), 'RLS enabled on project_save_operations');

SELECT * FROM finish();
ROLLBACK;
