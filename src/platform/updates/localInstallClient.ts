export function localInstaller(env: NodeJS.ProcessEnv) {
  // Only the disposable Core exercise supplies this opt-in and its loopback token.
  if (env.UPDATE_LOCAL_INSTALL_EXERCISE !== "1") return null;
  const token = env.UPDATE_TEST_SERVICE_TOKEN;
  if (!token || token.length < 32 || env.UPDATE_TEST_SERVICE_URL !== "http://127.0.0.1:3411") return null;
  return { url: env.UPDATE_TEST_SERVICE_URL, token };
}
