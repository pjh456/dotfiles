# API keys (skipped silently when pass is not installed or entries are missing)
if command -v pass >/dev/null 2>&1; then
  export SNYK_TOKEN="$(pass snyk/token 2>/dev/null)"
  export HF_TOKEN="$(pass huggingface/token 2>/dev/null)"
fi
