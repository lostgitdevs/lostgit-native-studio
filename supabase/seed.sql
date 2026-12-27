-- Development seed data for LostGit Native Studio (does not fabricate production users).
INSERT INTO public.project_templates (
  id,
  workspace_id,
  name,
  description,
  category,
  thumbnail_path,
  document,
  schema_version,
  visibility,
  created_by
)
VALUES (
  '00000000-0000-4000-8000-000000000101',
  NULL,
  'Atelier Store Starter',
  'Dual-platform native shopping app template with Shared / Android / iOS styles and bag checkout flow.',
  'Commerce',
  NULL,
  '{
    "schemaVersion": 1,
    "name": "Atelier Store",
    "theme": { "mode": "dark", "primary": "#8B5CF6", "font": "Geist" },
    "initialScreenId": "tpl_atelier_home",
    "screens": [
      {
        "id": "tpl_atelier_home",
        "name": "Home",
        "components": []
      }
    ],
    "navigation": { "type": "tabs", "routes": [{ "screenId": "tpl_atelier_home", "label": "Home", "icon": "home" }] },
    "variables": [{ "id": "v1", "name": "cartCount", "type": "number", "value": "0" }],
    "workflows": []
  }'::jsonb,
  1,
  'global',
  NULL
)
ON CONFLICT (id) DO NOTHING;
