# Aliases and small functions

alias ls='eza --icons=auto'
alias cat='bat --paging=never'
alias less='bat --paging=always'
alias pacman='pacman --color always'
alias df='duf'
alias grep='rg --color=auto'
alias nv='nvim'
alias zed='zeditor'

alias pon='export http_proxy="http://127.0.0.1:7890"; export https_proxy="http://127.0.0.1:7890"; export no_proxy="localhost,127.0.0.1,.edu.cn,.aliyun.com,.ustc.edu.cn,.hit.edu.cn,.bfsu.edu.cn"'
alias poff='unset http_proxy; unset https_proxy; unset no_proxy'
alias baidupcs='http_proxy="" https_proxy="" baidupcs'

pon

alias ssh='TERM=xterm-256color ssh'
alias qq='linuxqq'
alias rm='trash-put'

# Suffix aliases: typing a matching filename runs the handler
alias -s md='bat'
alias -s json='bat -l json'
alias -s rs='bat'

# see also ~/.config/zsh/abbreviations (zsh-abbr), e.g. senrenbanka
take() {
  mkdir -p -- "$1" && cd -- "$1"
}

tldr() {
  if [[ "$1" == "--update" || "$1" == "-u" ]]; then
    LANG=zh_CN.UTF-8 LC_ALL= command tldr --update
  else
    command tldr "$@"
  fi
}
