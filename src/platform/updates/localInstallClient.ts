export function localInstaller(env: NodeJS.ProcessEnv) {
  // Only the disposable Core exercise supplies this opt-in and its loopback token.
  if (env.UPDATE_LOCAL_INSTALL_EXERCISE !== "1") return null;
  const token = env.UPDATE_TEST_SERVICE_TOKEN;
  const url = env.UPDATE_TEST_SERVICE_URL;
  if (!token || token.length < 32 || (url !== "http://127.0.0.1:3411" && url !== "http://127.0.0.1:3421")) return null;
  return { url, token };
}
