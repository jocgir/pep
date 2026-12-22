// Pep's reminders Worker: Pages Functions cannot run on a schedule, so this small Worker, bound to Pep's database, runs
// every quarter hour (its cron trigger, worker/wrangler.toml) and sends the reminders due (server/reminders.ts).
// Deploy: npm run deploy:reminders. It needs the secret VAPID_PRIVATE_KEY (npx wrangler secret put VAPID_PRIVATE_KEY -c worker/wrangler.toml).
import { runReminders } from '../server/reminders.ts';
import type { Env } from '../server/types.ts';

export default {
  async scheduled(controller: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(
      runReminders(env, new Date(controller.scheduledTime)).then(r => {
        if (r.sent || r.removed) console.log('Reminders:', JSON.stringify(r));
      }),
    );
  },
} satisfies ExportedHandler<Env>;
