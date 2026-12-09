/** Advisory-only distribution recommendations. No account or subscriber access. */
export function suggestDistribution(
  audit: { passed: number; withheld: number },
  configuration: "configured_unverified" | "not_configured",
) {
  const next = [
    "Use AI Field Notes for the canonical article and beehiiv for the newsletter edition.",
    "Use Mailchimp only for separately consented product email journeys.",
    "Review SEO, readership and conversions only when authorized metrics are available.",
  ];
  if (audit.passed > 0)
    next.unshift("Review eligible recent editorial decisions for draft topics.");
  if (audit.withheld > 0) next.unshift("Resolve withheld editorial claims before repurposing.");
  if (configuration === "not_configured")
    next.unshift("Configure the authorized beehiiv publication and verify plan eligibility.");
  next.unshift(
    "Keep provider submission blocked until the new durable delivery ledger is verified.",
  );
  return {
    command: "/suggest" as const,
    audit,
    configuration,
    metrics: "unknown" as const,
    delivery: "blocked_pending_provider_receipt_store" as const,
    authorizesPublication: false as const,
    next,
  };
}
