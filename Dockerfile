FROM archlinux:latest

RUN pacman -Syu --noconfirm \
    base-devel \
    git \
    vim \
    htop \
    nano \
    less \
    man-db \
    bash-completion \
    zsh \
    zsh-autosuggestions \
    zsh-syntax-highlighting \
    zsh-completions \
    curl \
    wget \
    ca-certificates \
    openssh \
    bubblewrap \
    go \
    nodejs \
    npm \
    kitty-terminfo && \
    pacman -Scc --noconfirm

RUN sed -i 's/^#en_US.UTF-8 UTF-8/en_US.UTF-8 UTF-8/' /etc/locale.gen && locale-gen

ENV LANG=en_US.UTF-8
ENV EDITOR=vim
ENV HOME=/root
ENV CODEX_HOME=/root/.codex

RUN git clone --depth=1 https://github.com/ohmyzsh/ohmyzsh.git /root/.oh-my-zsh && \
    printf '%s\n' \
        'export ZSH="$HOME/.oh-my-zsh"' \
        'ZSH_THEME="robbyrussell"' \
        'plugins=(git)' \
        'source "$ZSH/oh-my-zsh.sh"' \
        'source /usr/share/zsh/plugins/zsh-autosuggestions/zsh-autosuggestions.zsh' \
        'source /usr/share/zsh/plugins/zsh-syntax-highlighting/zsh-syntax-highlighting.zsh' \
        > /root/.zshrc

RUN npm install -g @openai/codex @opencode/cli && \
    cd "$(npm root -g)/@opencode/cli" && \
    node postinstall.mjs && \
    mkdir -p /root/.codex /workspace

RUN curl -fsSL https://claude.ai/install.sh | bash
RUN cp -L ~/.local/bin/claude /usr/bin/claude

USER root
WORKDIR /workspace
ENTRYPOINT ["/bin/zsh"]
