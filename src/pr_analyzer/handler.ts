import { getPRDiff } from "../pr_analyzer/diff.js";
import { assessRisk } from "../pr_analyzer/risk.js";
import { generatePRStory } from "../pr_analyzer/pr_story.js";
import { commentOnPR } from "../pr_analyzer/comment.js";
import { truncate } from "../utils/ai_model.js";
import { storePR } from "../memory/store.js";

export async function handlePRWebhook(pr: any) {
  console.log(`Received PR #${pr.number}: ${pr.title}`);
  const diff = await getPRDiff(pr);
  const risk = assessRisk(diff);
  const story = await generatePRStory(diff, risk);
  await commentOnPR(pr, story);
  await storePR(truncate(diff), {
    repo: pr.base.repo.full_name,
    prNumber: pr.number,
    title: pr.title,
    author: pr.user.login,
    heuristic: risk,
  });
  console.log(`Processed PR #${pr.number} successfully.`);
}
