import { Octokit } from "octokit";
import type { Gist } from "./soundtrack.js";
import { safeFilename } from "./text.js";

/**
 * Replaces the first file of a gist. The file name is the title that a
 * pinned gist shows on the profile, so it is renamed each time.
 */
export async function updateGist(token: string, gistId: string, gist: Gist) {
  const octokit = new Octokit({ auth: token });
  const { data } = await octokit.rest.gists.get({ gist_id: gistId });
  const current = Object.keys(data.files ?? {})[0];
  if (!current) throw new Error(`Gist ${gistId} has no files`);

  await octokit.rest.gists.update({
    gist_id: gistId,
    files: { [current]: { filename: safeFilename(gist.title), content: gist.content } },
  });
}
