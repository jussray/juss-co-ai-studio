if .success != true or (.result | type) != "object" then
  error("Could not verify the account Workers subdomain")
elif (.result.subdomain | type) != "string" then
  error("The account has no Workers subdomain")
elif (.result.subdomain | test("\\A[a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\\z")) | not then
  error("The account Workers subdomain is not a single DNS label")
else
  ("https://jussray-juss-co-ai-studio." + .result.subdomain + ".workers.dev") as $url
  | if $configured == "" or $configured == $url then $url
    else error("STUDIO_WORKERS_DEV_URL does not match the Cloudflare account") end
end
