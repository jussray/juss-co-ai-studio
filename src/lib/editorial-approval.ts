type Draft = { title: string; text: string; html: string };

export async function draftApprovalDigest(deliveryId: string, draft: Draft) {
  const payload = JSON.stringify([
    "ghost-draft-only-v1",
    deliveryId,
    draft.title,
    draft.text,
    draft.html,
  ]);
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(payload));
  return Array.from(new Uint8Array(bytes), (b) => b.toString(16).padStart(2, "0")).join("");
}

export async function matchesDraftApproval(deliveryId: string, draft: Draft, approval?: string) {
  if (!approval || !/^[a-f0-9]{64}$/.test(approval)) return false;
  return (await draftApprovalDigest(deliveryId, draft)) === approval;
}
