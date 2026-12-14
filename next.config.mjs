const nextConfig = {
  output: "export",
  distDir: "dist",
  basePath: process.env.GITHUB_ACTIONS === "true" ? "/AlgoPace" : "",
  env: {
    VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL || "",
    VITE_SUPABASE_ANON_KEY: process.env.VITE_SUPABASE_ANON_KEY || "",
  },
};

export default nextConfig;
