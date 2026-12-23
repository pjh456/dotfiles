# Key bindings — emacs mode plus bash/readline habits

bindkey -e

# ↑/↓ search history by the typed prefix (skipped if the plugin is missing)
if (( $+functions[history-substring-search-up] )); then
  bindkey '^[[A' history-substring-search-up
  bindkey '^[[B' history-substring-search-down
fi

bindkey '^[[H' beginning-of-line       # Home
bindkey '^[[F' end-of-line             # End
bindkey '^[[3~' delete-char            # Delete
bindkey '^[[1;5C' forward-word         # Ctrl+→ 按词右移
bindkey '^[[1;5D' backward-word        # Ctrl+← 按词左移
bindkey '^[[1;3C' forward-word         # Alt+→ 逐词接受灰色建议
bindkey '^[[1;3D' backward-word        # Alt+← 按词左移
bindkey '\ef' forward-word             # Alt+F
bindkey '\eb' backward-word            # Alt+B
bindkey '\ed' kill-word                # Alt+D 删词
bindkey '^H' backward-delete-word      # Ctrl+Backspace
bindkey '^[[3;5~' kill-word            # Ctrl+Delete
bindkey '^Q' push-line                 # park the current command, restore after next

# Edit the current command line in $EDITOR with Ctrl+X Ctrl+E
autoload -Uz edit-command-line
zle -N edit-command-line
bindkey '^X^E' edit-command-line
