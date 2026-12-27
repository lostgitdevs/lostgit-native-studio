# Customer Application Authentication Isolation (Phase 08)

End-user authentication for generated apps is strictly isolated from Studio's developer session:
- `createIsolatedCustomerSupabaseClient` assigns an application-scoped `storageKey` (`lostgit_customer_app_${dataSourceId}_${environment}`) with `persistSession: false` in Studio preview sandboxes so customer sign-ins never overwrite LostGit Studio's `sb-*` auth storage.
- `ApplicationDataRuntime` tracks customer sessions independently (`signInCustomer`, `signOutCustomer`, `getAuthExpressionState`) and clears the per-app query cache on sign-out.
- Supports both Supabase Auth and Firebase Identity Toolkit authentication flows (`AuthFlowConfig`).
