# Optional GitHub connection

Core works without GitHub. This first integration checks repository and branch access. It does not push, install updates, change the host’s deployment branch or trigger a build.

## Set up one site

1. Sign in as the repository owner. [Register a private GitHub App](https://github.com/settings/apps/new) under the account or organisation that owns the repository. Give it a unique name and enter the site URL as its homepage. Disable webhooks. Leave callback and setup URLs empty.
2. Under repository permissions, grant **Contents → Read-only**. Keep the required metadata permission. Choose **Only on this account**. Use a separate app per site.
3. Copy the App ID and generate a private key. In the hosting provider’s secret settings, add `CORE_GITHUB_APP_ID` and `CORE_GITHUB_PRIVATE_KEY`. Use the complete PEM including its header and footer. A single line with literal `\n` between lines also works. For local development use a private .env.local file. Never commit the key, share it across customers or use the ZIP signing key.
4. Restart Core. Under **Admin → Extensions → GitHub**, select **Connect to GitHub**. Follow **Install on GitHub** and choose **Only select repositories**. Select just this site's repository. Return to Core and refresh the list.
5. Select the repository and branch, then **Save connection**. Core verifies the branch before replacing a saved connection. The GitHub App installation determines which repositories are accessible.

## Check or remove access

Opening Extensions checks a saved connection again. If it needs attention, verify the key, installation permissions and branch. Temporary GitHub outages do not clear the selection. Use **Change connection** to choose a different branch.

**Disconnect** clears the local selection. To revoke access, uninstall the app in the owner’s GitHub settings and remove both host secrets. Delete unused private keys in GitHub. Site content and the repository stay unchanged.

Core stores installation and repository IDs, repository name and branch separately from exported content. GitHub access tokens are short-lived and kept in server memory only.
