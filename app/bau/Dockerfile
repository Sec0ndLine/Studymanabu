# Bauumgebung für Linux und Windows. Nichts davon muss auf dem Rechner installiert sein.
# Ubuntu 22.04, damit das Linux-Paket auch auf älteren Systemen läuft.
FROM ubuntu:22.04
ENV DEBIAN_FRONTEND=noninteractive CARGO_HOME=/opt/cargo RUSTUP_HOME=/opt/rustup PATH=/opt/cargo/bin:$PATH
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates curl wget file xdg-utils build-essential pkg-config \
    libwebkit2gtk-4.1-dev libxdo-dev libssl-dev librsvg2-dev patchelf nsis mingw-w64 && rm -rf /var/lib/apt/lists/*
# Feste Fassungen, damit jeder Bau dieselben Werkzeuge benutzt. Beim Erneuern alle drei zusammen prüfen.
ARG RUSTUP_VERSION=1.29.4 RUST_VERSION=1.100.1 TAURI_CLI_VERSION=2.13.1
RUN curl -fsSL https://sh.rustup.rs | RUSTUP_VERSION=$RUSTUP_VERSION sh -s -- -y --profile minimal --default-toolchain $RUST_VERSION --target x86_64-pc-windows-gnu
RUN cargo install --locked tauri-cli --version "=$TAURI_CLI_VERSION" && rm -rf /opt/cargo/registry && chmod -R a+rwX /opt/cargo /opt/rustup
