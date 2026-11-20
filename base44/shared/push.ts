// BASE44-SEAM (push): SendPushNotification only works from the platform's native app build, so
// this stops working outside Base44. It returns false instead of throwing, so removing it degrades
// quietly — the emails the same workflows send still go out. See docs/FEATURES.md §7.
// Shared helper: send a push notification to a single app user via the service role.
export async function sendPushToUser(sr: any, userId: string, title: string, content: string, actionLabel?: string, actionUrl?: string): Promise<boolean> {
  if (!userId) return false;
  try {
    const payload: any = { user_id: userId, title, content };
    if (actionLabel) payload.action_label = actionLabel;
    if (actionUrl) payload.action_url = actionUrl;
    await sr.integrations.Core.SendPushNotification(payload);
    return true;
  } catch (e) {
    return false;
  }
}