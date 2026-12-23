# Prompt and interactive tool hooks

eval "$(starship init zsh)"

# Slow initializers run after the first prompt when zsh-defer is available
if (( $+functions[zsh-defer] )); then
  zsh-defer -c 'eval "$(fzf --zsh)"'
  zsh-defer -c 'eval "$(zoxide init zsh)"'
  zsh-defer -c 'eval "$(thefuck --alias)"'
else
  eval "$(fzf --zsh)"
  eval "$(zoxide init zsh)"
  eval "$(thefuck --alias)"
fi
