#
# ~/.zshenv — read by every zsh instance (interactive, scripts, login).
# Keep this file light: environment only, no commands or plugin loading.
#

export PATH="$HOME/.local/bin:$HOME/.bun/bin:$HOME/.npm-global/bin:$PATH"

# Build helpers
export CARGO_BUILD_JOBS=8
export RUSTC_WRAPPER=sccache

# Terminal integration
export TERMINAL=foot
export PAGER=bat

# fzf defaults and Catppuccin Mocha colours (matches starship)
export FZF_DEFAULT_OPTS='--color=bg+:#313244,bg:#1e1e2e,spinner:#f5e0dc,hl:#f38ba8,fg:#cdd6f4,header:#f38ba8,info:#cba6f7,pointer:#f5e0dc,marker:#f5e0dc,fg+:#cdd6f4,prompt:#cba6f7,hl+:#f38ba8,selected-bg:#45475a,border:#6c7086'
export FZF_DEFAULT_COMMAND='rg --files --hidden --follow --glob "!.git"'
export FZF_CTRL_T_OPTS="--preview 'bat --style=numbers --color=always --line-range :200 {}'"
export FZF_ALT_C_OPTS="--preview 'eza --tree --level=2 --color=always {}'"

if [[ $TERM == linux ]] && [[ -z $FBTERM ]]; then
  export LANG=en_US.UTF-8
  export LC_ALL=en_US.UTF-8
fi
