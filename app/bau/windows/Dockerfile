# Wie ../Dockerfile, aber mit neuerem NSIS: Das Installationsprogramm braucht Dateien, die Ubuntu 22.04 noch nicht hat.
FROM debian:trixie-slim
ENV DEBIAN_FRONTEND=noninteractive CARGO_HOME=/opt/cargo RUSTUP_HOME=/opt/rustup PATH=/opt/cargo/bin:$PATH
RUN apt-get update && apt-get install -y --no-install-recommends ca-certificates build-essential pkg-config nsis mingw-w64 && rm -rf /var/lib/apt/lists/*
COPY --from=studycraft-bau /opt/cargo /opt/cargo
COPY --from=studycraft-bau /opt/rustup /opt/rustup
