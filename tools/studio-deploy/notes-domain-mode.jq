if .success != true or (.result | type) != "array" then error("Notes domain readback unverified")
elif (.result | length) == 0 then "preview-only"
elif (.result | length) == 1 and .result[0].hostname == "notes.jussco.company"
     and .result[0].service == "jussray-juss-co-ai-studio" then "attached"
else error("Notes domain ownership is conflicting or ambiguous")
end
