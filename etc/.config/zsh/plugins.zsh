# zinit + plugins. Plugins come from GitHub and are pinned with ver'...'.

ZINIT_HOME="${XDG_DATA_HOME:-$HOME/.local/share}/zinit/zinit.git"
ZSH_CACHE_DIR="${XDG_CACHE_HOME:-$HOME/.cache}/zsh"
[[ -d $ZSH_CACHE_DIR ]] || mkdir -p "$ZSH_CACHE_DIR"

# Catppuccin Mocha colours for suggestions and history search
ZSH_AUTOSUGGEST_HIGHLIGHT_STYLE='fg=#6c7086'
HISTORY_SUBSTRING_SEARCH_HIGHLIGHT_FOUND='bg=#45475a,fg=#cdd6f4,bold'
HISTORY_SUBSTRING_SEARCH_HIGHLIGHT_NOT_FOUND='bg=#f38ba8,fg=#1e1e2e,bold'

if [[ -r $ZINIT_HOME/zinit.zsh ]]; then
  source "$ZINIT_HOME/zinit.zsh"
  fpath+=("$ZINIT_HOME")  # zinit 自带的 _zinit 补全

  zinit ice ver'53a26e287fbbe2dcebb3aa1801546c6de32416fa'
  zinit light romkatv/zsh-defer

  zinit ice ver'v0.7.1'
  zinit light zsh-users/zsh-autosuggestions

  zinit ice ver'v1.1.0'
  zinit light zsh-users/zsh-history-substring-search

  zinit ice ver'1.11.1'
  zinit light MichaelAquilina/zsh-you-should-use

  zinit ice ver'v1.0'
  zinit light hlissner/zsh-autopair

  zinit ice ver'e866ae557b71398ba61e19725220163eabba486f'
  zinit light diverdale/colored-man-pages-plus

  zinit ice ver'8052f273b09baf70d9049f829d93b646e31b3c40'
  zinit light zsh-users/zsh-completions
  # zsh-completions 的补全文件在 src/ 下，手动挂 fpath
  for d in "${ZINIT_HOME:h}/plugins"/*zsh-completions*/src(N); do
    fpath+=("$d")
  done

  zinit ice ver'v6.5.2'
  zinit light olets/zsh-abbr

  zinit snippet OMZP::sudo       # double Esc adds sudo to the current command
  zinit snippet OMZP::extract    # x <archive> extracts anything

  autoload -Uz compinit && compinit -d "$ZSH_CACHE_DIR/zcompdump"
  zinit ice ver'v1.3.0'
  zinit light Aloxaf/fzf-tab          # fzf-tab 要在 compinit 之后

  zinit ice ver'v1.56'
  zinit light zdharma-continuum/fast-syntax-highlighting  # 高亮器压轴

  # Catppuccin Mocha overlay (etc/.config/fsh/overlay.ini)
  if [[ -r ~/.config/fsh/overlay.ini ]]; then
    fast-theme -q XDG:overlay
  fi
else
  # 回退：发行版包（没跑过 install.sh 或 Debian 无 zinit 时）
  source /usr/share/zsh/plugins/zsh-autosuggestions/zsh-autosuggestions.zsh
  if [[ -r /usr/share/zsh/plugins/zsh-history-substring-search/zsh-history-substring-search.zsh ]]; then
    source /usr/share/zsh/plugins/zsh-history-substring-search/zsh-history-substring-search.zsh
  fi
  if [[ -r /usr/share/zsh/plugins/zsh-you-should-use/zsh-you-should-use.plugin.zsh ]]; then
    source /usr/share/zsh/plugins/zsh-you-should-use/zsh-you-should-use.plugin.zsh
  fi
  autoload -Uz compinit && compinit -d "$ZSH_CACHE_DIR/zcompdump"
  if [[ -r /usr/share/zsh/plugins/zsh-syntax-highlighting/zsh-syntax-highlighting.zsh ]]; then
    source /usr/share/zsh/plugins/zsh-syntax-highlighting/zsh-syntax-highlighting.zsh
  fi
fi
