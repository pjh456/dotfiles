# Shell options and history

# Arch's zsh leaves HISTFILE unset by default (empty = never persisted)
HISTFILE="$HOME/.zsh_history"
HISTSIZE=50000
SAVEHIST=50000

setopt SHARE_HISTORY HIST_IGNORE_DUPS HIST_IGNORE_ALL_DUPS AUTO_CD CORRECT
setopt EXTENDED_HISTORY        # timestamps for history -i / fc
setopt HIST_IGNORE_SPACE       # commands starting with a space stay out of history
setopt HIST_REDUCE_BLANKS
setopt HIST_VERIFY             # show !! / !$ expansion before running it
setopt AUTO_PUSHD PUSHD_IGNORE_DUPS PUSHD_TO_HOME
setopt EXTENDED_GLOB INTERACTIVE_COMMENTS COMBINING_CHARS NUMERIC_GLOB_SORT
unsetopt BEEP FLOW_CONTROL     # no terminal bell; free Ctrl+S / Ctrl+Q
