window.__ModuleLoader__.load({
  id: '@morning-start/dsh-open-with',
  factory(require) {
    return {
      // Fill this in with the Client services you use, then list the same
      // package names in package.json > dsh.client.inject.
      inject: [],
      apply(ctx) {
        // Placeholder: register the "Open with" entries here.
        void ctx;
        void require;
      },
    };
  },
});
