/* Supabase connection for Iskaparate.ph forms.
   Paste the two values from Supabase → Project Settings → API.
   - url:     the "Project URL", e.g. https://abcdefghijkl.supabase.co
   - anonKey: the "anon" / "publishable" key. It is safe to publish: the database's
              security rules only let visitors submit forms, not read them.
   NEVER put the service_role / secret key here.
   While these are empty, forms keep working and save only in the visitor's browser (prototype mode). */
window.ISK_SUPABASE = {
  url: '',
  anonKey: ''
};
